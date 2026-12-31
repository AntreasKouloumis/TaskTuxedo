using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;

namespace TaskTuxedo;

static class Program
{
    /// <summary>Where the objectives, the settings and the browser profile live. "--data folder" moves it, for tests.</summary>
    public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TaskTuxedo");
    public static readonly string Home = Folder;

    /// <summary>Tells the copies apart that run on different folders.</summary>
    public static string Id(string folder) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(folder.ToLowerInvariant())))[..16];

    [STAThread]
    static void Main(string[] args)
    {
        int at = Array.IndexOf(args, "--data");
        if (at >= 0 && at + 1 < args.Length) Folder = Path.GetFullPath(args[at + 1]);
        string id = Id(Folder);

        // A second start opens the panel of the first one, and "--quit" closes it so a build can replace the exe
        using var show = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\TaskTuxedo.show." + id);
        using var quit = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\TaskTuxedo.quit." + id);
        using var one = new Mutex(true, @"Local\TaskTuxedo." + id, out bool first);
        if (args.Contains("--quit"))
        {
            if (first) return;
            quit.Set();
            try { one.WaitOne(8000); } catch (AbandonedMutexException) { }
            return;
        }
        if (!first) { show.Set(); return; }

        ApplicationConfiguration.Initialize();
        // Without the old objectives it does not start: an empty folder made now would hide them for good
        if (!Former.Bring()) { one.ReleaseMutex(); return; }
        Directory.CreateDirectory(Folder);
        using var shell = new Shell(quiet: args.Contains("--quiet"));
        var ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
        ThreadPool.RegisterWaitForSingleObject(show, (_, _) => ui.Post(_ => shell.Open(), null), null, -1, false);
        ThreadPool.RegisterWaitForSingleObject(quit, (_, _) => ui.Post(_ => shell.Quit(), null), null, -1, true);
        Application.Run(shell);
        one.ReleaseMutex();
    }
}

/// <summary>
/// The app was called SleeperState until 26 Dec 2026. The first start copies what that one kept, and leaves the old folder as a backup.
/// This class, Logic.adopt and the SleeperState line in build.bat can go once every PC has started the new one.
/// </summary>
static class Former
{
    const string Name = "SleeperState";
    // Beside the folder in use, so "--data" with a folder called TaskTuxedo can test it
    static string Old => Path.Combine(Path.GetDirectoryName(Program.Folder) ?? "", Name);
    static string Web => Path.Combine(Program.Folder, "WebView");

    /// <summary>False when there is something to bring and it did not work.</summary>
    public static bool Bring()
    {
        if (Path.GetFileName(Program.Folder) != "TaskTuxedo") return true;
        if (!Directory.Exists(Web) && Directory.Exists(Path.Combine(Old, "WebView")))
        {
            string why;
            while ((why = Try()) != "")
                if (MessageBox.Show($"The objectives of {Name} could not be copied yet. Quit {Name} and try again.\n\n{why}", "TaskTuxedo", MessageBoxButtons.RetryCancel, MessageBoxIcon.Warning) != DialogResult.Retry) return false;
        }
        Startup.TakeOver(Name);
        return true;
    }

    /// <summary>Copies into a folder with another name and renames it at the very end, so half a copy never counts.</summary>
    static string Try()
    {
        string part = Web + ".part";
        try
        {
            if (!Close()) return $"{Name} is still running.";
            // Its browser needs a moment to let go of the files
            for (int tries = 0; ; tries++)
            {
                try
                {
                    if (Directory.Exists(part)) Directory.Delete(part, true);
                    Copy(Path.Combine(Old, "WebView"), part);
                    break;
                }
                catch (IOException) when (tries < 20) { Thread.Sleep(500); }
            }
            // The place of the tab comes along. The pairing does not, because the new phone app needs a new one.
            string from = Path.Combine(Old, "settings.json"), to = Path.Combine(Program.Folder, "settings.json");
            if (File.Exists(from) && !File.Exists(to))
            {
                Settings? kept = null;
                try { kept = JsonSerializer.Deserialize<Settings>(File.ReadAllText(from)); } catch (JsonException) { }
                if (kept != null) { kept.Sealed = null; kept.Save(); }
            }
            Directory.Move(part, Web);
            return "";
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return e.Message; }
    }

    /// <summary>Asks a running old app to quit, the way its own "--quit" does, and waits until it is gone.</summary>
    static bool Close()
    {
        string id = Program.Id(Old);
        if (!Mutex.TryOpenExisting($@"Local\{Name}." + id, out var running)) return true;
        using (running)
        {
            if (EventWaitHandle.TryOpenExisting($@"Local\{Name}.quit." + id, out var quit)) using (quit) quit.Set();
            try { if (!running.WaitOne(10000)) return false; } catch (AbandonedMutexException) { }
            running.ReleaseMutex();
            return true;
        }
    }

    // A file the old browser still writes to throws here, so nothing is copied halfway through a change
    static void Copy(string from, string to)
    {
        Directory.CreateDirectory(to);
        foreach (string dir in Directory.GetDirectories(from)) Copy(dir, Path.Combine(to, Path.GetFileName(dir)));
        foreach (string file in Directory.GetFiles(from))
        {
            using var source = new FileStream(file, FileMode.Open, FileAccess.Read, FileShare.Read);
            using var copy = File.Create(Path.Combine(to, Path.GetFileName(file)));
            source.CopyTo(copy);
        }
    }
}

/// <summary>What the page leaves for the tab: when the open objectives are due, and whether today's Secret Objective is open.</summary>
record Brief(long[] Due, bool Secret)
{
    static long Now => DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    public int Open => Due.Length + (Secret ? 1 : 0);
    public int Late => Due.Count(due => due < Now);

    public static Brief? Read(string json)
    {
        try
        {
            var d = JsonDocument.Parse(json).RootElement;
            var secret = d.GetProperty("secret");
            return new Brief(d.GetProperty("open").EnumerateArray().Select(t => t.GetProperty("due").GetInt64()).ToArray(),
                secret.ValueKind == JsonValueKind.Object && !secret.GetProperty("done").GetBoolean());
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException) { return null; }
    }
}

/// <summary>The settings of this PC. The link's secret is encrypted for this Windows account.</summary>
class Settings
{
    /// <summary>The tab shows while the page is folded away. It kept the name of the bubble it once was.</summary>
    public bool Bubble { get; set; } = true;
    public string Corner { get; set; } = "BottomRight";
    public int PadX { get; set; } = 12;
    public int PadY { get; set; } = 12;
    public int FreeLeft { get; set; }
    public int FreeBottom { get; set; }

    public static readonly Dictionary<string, string> Corners = new()
    {
        ["BottomLeft"] = "Bottom left corner", ["BottomRight"] = "Bottom right corner", ["TopLeft"] = "Top left corner", ["TopRight"] = "Top right corner", ["Free"] = "Free",
    };
    public string? Screen { get; set; }
    public string? Sealed { get; set; }
    /// <summary>Only set when it is not the one LaunchWick uses.</summary>
    public string? RelayHost { get; set; }

    static string File_ => Path.Combine(Program.Folder, "settings.json");

    public static Settings Load()
    {
        try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(File_)) ?? new(); }
        catch (Exception e) when (e is IOException or JsonException) { return new(); }
    }

    public void Save()
    {
        try
        {
            File.WriteAllText(File_ + ".new", JsonSerializer.Serialize(this));
            File.Move(File_ + ".new", File_, true);
        }
        catch (IOException) { }
    }

    public string GetLink()
    {
        try { return Sealed == null ? "" : Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(Sealed), null, DataProtectionScope.CurrentUser)); }
        catch (CryptographicException) { return ""; }
    }

    public void SetLink(string link)
    {
        Sealed = link == "" ? null : Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(link), null, DataProtectionScope.CurrentUser));
        Save();
    }

    /// <summary>The relay LaunchWick set up on this PC. It only passes on messages it cannot read.</summary>
    public string Relay()
    {
        if (!string.IsNullOrEmpty(RelayHost)) return RelayHost;
        try
        {
            string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Launchwick", "state.json");
            return JsonDocument.Parse(File.ReadAllText(file)).RootElement.TryGetProperty("relayHost", out var host) ? host.GetString() ?? "" : "";
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { return ""; }
    }
}

static class Startup
{
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Run";

    public static bool On
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(Key); return k?.GetValue("TaskTuxedo") != null; }
        set
        {
            using var k = Registry.CurrentUser.CreateSubKey(Key);
            if (value) k.SetValue("TaskTuxedo", $"\"{Environment.ProcessPath}\" --quiet"); else k.DeleteValue("TaskTuxedo", false);
        }
    }

    /// <summary>The app under its old name started with Windows, so this one does, and the old entry goes. A test copy leaves both alone.</summary>
    public static void TakeOver(string old)
    {
        if (Program.Folder != Program.Home) return;
        using var k = Registry.CurrentUser.CreateSubKey(Key);
        if (k.GetValue(old) == null) return;
        On = true;
        k.DeleteValue(old, false);
    }
}

/// <summary>Holds the tray icon and the folding window together.</summary>
class Shell : ApplicationContext
{
    public readonly Settings Settings = Settings.Load();
    readonly NotifyIcon tray;
    readonly Panel panel;

    public Shell(bool quiet)
    {
        panel = new Panel(this);
        tray = new NotifyIcon { Icon = AppIcon(), Text = "TaskTuxedo", Visible = true, ContextMenuStrip = Menu() };
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) Toggle(); };
        panel.Start();
        if (Settings.Bubble && !Hub.Here) panel.Show();
        if (!quiet) Open();
    }

    public static Icon AppIcon() => new(typeof(Shell).Assembly.GetManifestResourceStream("app.ico")!);

    public ContextMenuStrip Menu()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("Open TaskTuxedo", null, (_, _) => Open());
        var show = menu.Items.Add("Tab", null, (_, _) => SetBubble(!Settings.Bubble));
        var place = new ToolStripMenuItem("Position");
        foreach (var (key, name) in Settings.Corners) place.DropDownItems.Add(name, null, (_, _) => panel.MoveTo(key, Settings.PadX, Settings.PadY)).Tag = key;
        menu.Items.Add(place);
        menu.Items.Add("Settings", null, (_, _) => panel.ShowSettings());
        menu.Items.Add("Quit", null, (_, _) => Quit());
        menu.Opening += (_, _) =>
        {
            ((ToolStripMenuItem)show).Checked = Settings.Bubble;
            foreach (ToolStripMenuItem item in place.DropDownItems) item.Checked = (string?)item.Tag == Settings.Corner;
        };
        return menu;
    }

    /// <summary>Inside the hub when it runs, otherwise in its own window.</summary>
    public void Open() { if (!Hub.Ask(panel)) panel.Unfold(); }

    public void Toggle() { if (panel.Unfolded) panel.Fold(); else Open(); }

    public void SetBubble(bool on)
    {
        Settings.Bubble = on;
        Settings.Save();
        if (!panel.Unfolded) panel.Fold();
        panel.Tell();
    }

    public void SetBrief(Brief? brief) => panel.Set(brief);

    public void Quit()
    {
        tray.Visible = false;
        panel.Dispose();
        ExitThread();
    }
}
