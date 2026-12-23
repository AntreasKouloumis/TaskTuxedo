using System.Globalization;
using System.Speech.Recognition;

namespace SleeperState;

/// <summary>
/// Listens while the button is held, with the recognizer that is part of Windows. It works without internet, and the voice
/// never leaves the PC.
/// </summary>
sealed class Ear(Control ui, Action<string, bool> heard, Action<string> failed) : IDisposable
{
    // The rules in speech.js know English only
    static readonly RecognizerInfo? voice = Find();
    public static bool Able => voice != null;

    readonly System.Windows.Forms.Timer enough = new() { Interval = 3000 };
    SpeechRecognitionEngine? engine;
    string said = "", part = "";
    bool busy, held;

    static RecognizerInfo? Find()
    {
        try
        {
            var all = SpeechRecognitionEngine.InstalledRecognizers().Where(r => r.Culture.TwoLetterISOLanguageName == "en").ToList();
            return all.FirstOrDefault(r => r.Culture.Equals(CultureInfo.CurrentUICulture)) ?? all.FirstOrDefault();
        }
        catch (Exception) { return null; } // Windows without its speech parts
    }

    public void Start()
    {
        if (busy) return;
        if (voice == null) { failed("No English speech on this PC. Talk to your phone."); return; }
        try
        {
            if (engine == null)
            {
                engine = new SpeechRecognitionEngine(voice);
                engine.LoadGrammar(new DictationGrammar());
                engine.SpeechHypothesized += (_, e) => Later(() => { part = e.Result.Text; heard(All, false); });
                engine.SpeechRecognized += (_, e) => Later(() => { said = $"{said} {e.Result.Text}".Trim(); part = ""; heard(All, false); });
                engine.RecognizeCompleted += (_, _) => Later(() => { if (!held) Finish(); });
                enough.Tick += (_, _) => { engine?.RecognizeAsyncCancel(); Finish(); };
            }
            engine.SetInputToDefaultAudioDevice();
            said = part = "";
            busy = held = true;
            engine.RecognizeAsync(RecognizeMode.Multiple);
        }
        catch (Exception e) when (e is InvalidOperationException or PlatformNotSupportedException or System.Runtime.InteropServices.COMException)
        {
            busy = held = false;
            engine?.Dispose();
            engine = null;
            failed("No microphone. Connect one, or allow it in Windows.");
        }
    }

    /// <summary>The button was let go. The words still being recognized follow within a moment.</summary>
    public void Stop()
    {
        if (!busy || !held) return;
        held = false;
        engine?.RecognizeAsyncStop();
        enough.Start();
    }

    string All => $"{said} {part}".Trim();

    void Finish()
    {
        if (!busy) return;
        enough.Stop();
        busy = false;
        heard(All, true);
    }

    // Its events may arrive on another thread
    void Later(Action act) { if (ui.IsHandleCreated && !ui.IsDisposed) ui.BeginInvoke(() => { if (busy) act(); }); }

    public void Dispose()
    {
        busy = false;
        enough.Dispose();
        engine?.Dispose();
        engine = null;
    }
}
