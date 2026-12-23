<p align="center"><img src=".github/icon.png" width="96" alt="SleeperState"></p>

# SleeperState

**You've been activated, snoozing is treason.**

A to-do list you talk to. Hold the bubble, say what has to be done and by when, let go. Your voice never leaves the device.

## Say it

- "Call the dentist this week, next, buy milk today" files two objectives. **Next** starts another one.
- The deadlines are the next hour, today, this week and this month. Tomorrow, next week and weekdays work too. Without one, it is due today.
- "No wait" corrects you while you talk: "call the dentist today, no wait, Thursday".
- "Secret objective, sing in public" adds to the pool of Secret Objectives.
- Dictation understands English only.
- In a place where you cannot talk, type it into **New objective** in the settings.

## Do it

- Objectives lie in four piles and move up by themselves as their time runs out. A late one turns red, and so does the number on top: compromised.
- Tap the check on the right, or the objective itself, to black it out. Hold it to say it again. Pull it to the right, or drag its dots, and the screen splits into four corners: drop it into immediate, tonight, this week or long game, or onto the talk key to burn it. Swiping it to the left burns it too, also a finished one and one in the log. A burned objective is gone for good and never shows in the log. **Undo** shows for six seconds.
- **Log** on the walkie-talkie lists what you finished on every day of the past year, with the time, on the PC and on the phone.
- Every day brings one sealed **Secret Objective** that pushes you out of your comfort zone. You may ask for new orders once, and they come in a new sealed envelope. **Undo** on a finished one seals it again. It burns at midnight. Edit the pool in the settings, under **Secret**.

## Android app

- Hold the bubble to dictate over any app, tap it for the list, or drag it onto the cross to turn it off.
- Reminders come at 8:00, at 20:00 and 15 minutes before an objective of the hour is due.
- It needs Android 12 or newer to dictate, with a speech recognizer that works offline. Android downloads English once.
- It uses the internet only to reach a connected PC.

To build it, install [Android Studio](https://developer.android.com/studio) and run `android\build.bat`. It leaves `SleeperState.apk` in this folder, signed with your PC's debug key.

## Windows app

- A small tab in a corner of the screen shows how many objectives are open. Click it to unfold the page. Drag it, or choose its place in the settings.
- Hold the talk key to speak. The recognizer that is part of Windows listens, without internet. It understands less than the one on the phone.
- **Big window** and **Start with Windows** are in the settings. The icon beside the clock can quit the app.

To build it, install the [.NET SDK](https://dotnet.microsoft.com/download) 9 or newer and run `windows\build.bat`. It leaves `SleeperState.exe` in this folder and starts it. The app needs the .NET 9 desktop runtime and Microsoft's WebView2, which is part of Windows 11.

## Connect the PC and the phone

Choose **Pair a phone** in the settings on the PC, under **Phone app**. Then choose **Pair with PC** in the settings on the phone, under **PC**, and point the phone at the code.

- Both then show the same objectives, the same Secret Objective and the same pool. Changes made offline are merged once both are online at the same time.
- Only text travels, encrypted with keys made from the code. The relay between them cannot read it and stores nothing.
- The relay is the one LaunchWick uses. Without LaunchWick, enter an address under **Relay**.

## Try it in a browser

Open `index.html`. There is no microphone there, so open **Test lab** in the settings and type what you would say. It also jumps ahead in time and never touches your real objectives.

| File | What it holds |
|---|---|
| `logic.js` | Deadlines, piles and the Secret Objective, without any screen code |
| `speech.js` | Turns what was said into objectives, with plain rules |
| `sync.js`, `sync.html` | The encrypted link between the PC and the phone |
| `qr.js` | Draws the code that the phone scans |
| `gl.js` | A small 3D renderer on WebGL: shapes, glass, foil, light and the slow paint behind them |
| `holo.js` | The scene: envelope, numbers, glass panes and walkie-talkie, and how they move |
| `fx.js` | The one frame loop, which stops when nothing moves, and the sparks, foil and fire |
| `audio.js` | All sound, generated with Web Audio |
| `app.js` | The screen, the radio and the settings |
| `windows/` | The Windows app: `Panel.cs` is the tab and the page, `Ear.cs` listens, `Pane.cs` shows the settings |
| `android/` | The Android app: `Ear.kt` listens, `BubbleService.kt` is the bubble, `Nags.kt` the reminders, `Link.kt` the connection |

`node --test` runs the tests. `Source/SleeperState.py` draws the icon in Blender.

## License

MIT. Made by [Antreas Kouloumis](https://www.antreaskouloumis.com).
