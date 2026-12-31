<p align="center"><img src=".github/icon.png" width="96" alt="TaskTuxedo"></p>

# TaskTuxedo

**You've been activated, snoozing is treason.**

SNOOZE is the Society for Normal, Ordinary, Obedient, Zero-change Existence. It wants nothing to ever change, and you are the one agent it could never put to sleep. TaskTuxedo is a to-do list you talk to, and everything you finish is an action against it. Hold the bubble, say what has to be done and by when, let go. Your voice never leaves the device.

## Say it

- "Call the dentist this week, next, buy milk today" files two objectives. **Next** starts another one.
- The deadlines are the next hour, today, this week and this month. Tomorrow, next week and weekdays work too. Without one, it is due today.
- "No wait" corrects you while you talk: "call the dentist today, no wait, Thursday".
- "Secret objective, swim in the sea" adds to the pool of Secret Objectives.
- Dictation understands English only.
- In a place where you cannot talk, type it under **Objectives** in the settings.

## Do it

- Objectives lie in four piles and move up by themselves as their time runs out. The radar on top counts the open ones, with a dot for each. A late one turns red, and so does the radar: compromised.
- Tap an objective twice to black it out. Two taps on a finished one open it again.
- Tap and hold it to pick it up. The screen splits into four corners, for immediate, tonight, this week and long game, each with its list. The bright line shows where it lands, so one drop sets both the pile and the order.
- Tap the round arrow and say the objective again. It stops listening when you are silent, or when you tap. You can also hold the arrow while you talk.
- Swipe an objective to the right, or drop it onto the talk key, to burn it. A swipe also burns a finished one, here and in the log. A burned objective is gone for good and never shows in the log. The **Undo** key beside **Log** works for six seconds.
- Every objective pays actions: 2 in the last hour, 4 tonight, 6 this week, 10 in the long game, and 1 when it is late. So finishing early pays more. The first three you file in a day pay 1 each, the Secret Objective pays 20, the golden one 50, and an empty list 10 once a day.
- Each one you finish within an hour of the last raises the multiplier, up to 5x. By luck an objective turns critical and pays 2, 5 or 20 times as much. An undo takes the actions back, and so does burning.
- The music gets tenser as a deadline comes closer, and stops while you dictate. **Sound** and **Music** have their own switches in the settings.
- **Objectives** in the settings lists the open and the finished ones. Change the words or the deadline, or remove one. A deadline chosen for a finished one opens it again. Nothing changes before you save.
- **Log** on the walkie-talkie lists what you finished on every day of the past year, with the time, on the PC and on the phone.
- Every day brings one sealed **Secret Objective** that pushes you out of your comfort zone, from push-ups and cold showers to a fast or a 5 km run. You do it alone, without talking to anyone. You may ask for new orders once, and they come in a new sealed envelope. **Undo** on a finished one seals it again. It burns at midnight. Edit the pool in the settings, under **Secret**. **Reset** there brings back the original pool and a new sealed envelope for today.
- Finish it, and a **Golden Objective** arrives: a harder one of the same kind, until the same midnight. One you wrote yourself comes back twice as hard.

## The Status Quo

- The meter starts every day at 100%. A finished objective takes off 15 points, the Secret Objective 30, and a late one adds 10.
- The day is yours when the meter is below 50% at midnight, or when everything due today is done and you took at least one action. At 0% SNOOZE goes off the air for the night.
- A midnight report tells you how the day ended. Lose it, and SNOOZE writes that you are no longer a threat.

## The Agent

Tap the Agent at the top for the streak, the year, the wardrobe and the achievements.

- **Daily goal:** win the day against the Status Quo. Every day you reach it, your streak grows by one.
- **Alibi:** a freeze for 60 actions. It covers a missed day by itself, or you set it ahead for a holiday. You start with one, every tenth streak day adds one, and you can hold three.
- **Streak rewards:** 10 days bring the Purple Bow Tie, 100 the Golden Walkie-Talkie, 365 the X-Ray Glasses and 1,000 the Invisible Suit. Nothing buys them.
- **Wardrobe:** hats, glasses, tuxedos and radios, with nobody visible inside.
- **Achievements:** five, each with actions and one thing to wear.

## Android app

- Hold the bubble to dictate over any app, tap it for the list, or drag it onto the cross to turn it off.
- Reminders come at 8:00, at 20:00 and 15 minutes before an objective of the hour is due.
- It needs Android 12 or newer to dictate, with a speech recognizer that works offline. Android downloads English once.
- It uses the internet only to reach a connected PC.

To build it, install [Android Studio](https://developer.android.com/studio) and run `android\build.bat`. It leaves `TaskTuxedo.apk` in this folder, signed with your PC's debug key.

## Windows app

- A small tab in a corner of the screen shows how many objectives are open. Click it to unfold the page. Drag it, or choose its place in the settings.
- Hold the talk key to speak. The recognizer that is part of Windows listens, without internet. It understands less than the one on the phone.
- **Big window** and **Start with Windows** are in the settings. The icon beside the clock can quit the app.

To build it, install the [.NET SDK](https://dotnet.microsoft.com/download) 9 or newer and run `windows\build.bat`. It leaves `TaskTuxedo.exe` in this folder and starts it. The app needs the .NET 9 desktop runtime and Microsoft's WebView2, which is part of Windows 11.

## Connect the PC and the phone

Choose **Pair a phone** in the settings on the PC, under **Phone app**. Then choose **Pair with PC** in the settings on the phone, under **PC**, and point the phone at the code.

- Both then show the same objectives, the same Secret Objective and the same pool. Changes made offline are merged once both are online at the same time.
- Only text travels, encrypted with keys made from the code. The relay between them cannot read it and stores nothing.
- The relay is the one LaunchWick uses. Without LaunchWick, enter an address under **Relay**.

## Try it in a browser

Open `index.html`. There is no microphone there, so open **Test lab** in the settings and type what you would say. It also jumps ahead in time and never touches your real objectives.

| File | What it holds |
|---|---|
| `logic.js` | Deadlines, piles, actions, the Status Quo and the Secret Objective, without any screen code |
| `game.js`, `play.js`, `doll.js` | What all VitaGrade apps share: streak, freezes, heat map, wallet and achievements, the window that shows them, and the 3D character |
| `hero.js` | The Agent, the wardrobe and the achievements |
| `speech.js` | Turns what was said into objectives, with plain rules |
| `sync.js`, `sync.html` | The encrypted link between the PC and the phone |
| `qr.js` | Draws the code that the phone scans |
| `gl.js` | A small 3D renderer on WebGL: shapes, glass, foil, light and the slow paint behind them |
| `holo.js` | The scene: envelope, readout, glass panes and walkie-talkie, and how they move |
| `fx.js` | The one frame loop, which stops when nothing moves, and the sparks, coins, glass, lightning and fire |
| `audio.js` | All sound and the music, generated with Web Audio |
| `app.js` | The screen, the radio and the settings |
| `windows/` | The Windows app: `Panel.cs` is the tab and the page, `Ear.cs` listens, `Pane.cs` shows the settings |
| `android/` | The Android app: `Ear.kt` listens, `BubbleService.kt` is the bubble, `Nags.kt` the reminders, `Link.kt` the connection |

`node --test` runs the tests. `Source/TaskTuxedo.py` draws the icon in Blender.

## In the hub

[VitaGrade](https://github.com/AntreasKouloumis/VitaGrade) puts the bubbles or tabs of all its apps into one. While it is on, TaskTuxedo's own bubble or tab stays away and opens from the hub instead. On Windows its page then opens inside the hub's window. Hold it there to talk, the same as on the bubble. Turn the hub off and it comes back.

## License

MIT. Made by [Antreas Kouloumis](https://www.antreaskouloumis.com).
