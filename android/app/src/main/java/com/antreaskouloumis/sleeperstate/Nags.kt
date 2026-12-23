package com.antreaskouloumis.sleeperstate

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import java.time.Instant
import java.time.LocalTime
import java.time.ZoneId
import java.time.ZonedDateTime

/** What the user switched on, and the last brief from the page. */
object Store {
    private fun prefs(c: Context) = c.getSharedPreferences("shell", Context.MODE_PRIVATE)
    fun brief(c: Context): Brief? = prefs(c).getString("brief", null)?.let { runCatching { Brief.read(it) }.getOrNull() }
    fun setBrief(c: Context, brief: String) = prefs(c).edit().putString("brief", brief).apply()
    fun has(c: Context, key: String, default: Boolean = false) = prefs(c).getBoolean(key, default)
    fun set(c: Context, key: String, on: Boolean) = prefs(c).edit().putBoolean(key, on).apply()
    fun time(c: Context, key: String) = prefs(c).getLong(key, 0)
    fun setTime(c: Context, key: String, at: Long) = prefs(c).edit().putLong(key, at).apply()

    /** How many of the app's own screens are in view. The bubble and the reminders stay away meanwhile. */
    var screens = 0
}

/** The reminders: new orders at 8:00, what is left at 20:00, and 15 minutes before an objective of the hour is due. */
object Nags {
    const val BUBBLE_ID = 1
    private const val NAG_ID = 2
    private const val NAGS = "nags"
    private const val BUBBLE = "bubble"
    private const val WARN = 15 * 60_000L
    private val MORNING = LocalTime.of(8, 0)
    private val EVENING = LocalTime.of(20, 0)

    // An objective due at the end of its day is covered by the evening
    private fun warnings(brief: Brief?) = brief?.open.orEmpty().filter { Instant.ofEpochMilli(it.due + 1).atZone(ZoneId.systemDefault()).toLocalTime() != LocalTime.MIDNIGHT }

    fun next(now: ZonedDateTime, brief: Brief?): Long {
        val times = listOf(now.toLocalDate(), now.toLocalDate().plusDays(1)).flatMap { day -> listOf(MORNING, EVENING).map { day.atTime(it).atZone(now.zone).toInstant().toEpochMilli() } }
        return (times + warnings(brief).map { it.due - WARN }).filter { it > now.toInstant().toEpochMilli() }.min()
    }

    /** Title and text for the alarm that was set for [at], or null when there is nothing to say. */
    fun words(at: ZonedDateTime, brief: Brief): Pair<String, String>? {
        val ms = at.toInstant().toEpochMilli()
        warnings(brief).firstOrNull { it.due - WARN == ms }?.let { return "15 minutes left." to it.text }
        val today = brief.today(ms)
        val secret = brief.secretOpen(at.toLocalDate())
        val list = today.joinToString("\n") { it.text }
        return when (at.toLocalTime()) {
            MORNING -> when {
                secret -> "Wake up, sleeper. New orders." to listOf("Your Secret Objective is sealed.", list).filter { it.isNotEmpty() }.joinToString("\n")
                today.isNotEmpty() -> "Wake up, sleeper." to list
                else -> null
            }
            EVENING -> when {
                today.isNotEmpty() -> "${today.size} open tonight." to list
                secret -> "Your Secret Objective burns at midnight." to "There is still time."
                else -> null
            }
            else -> null
        }
    }

    /** Sets the alarm for the next reminder, replacing the one before. Called after every change. */
    fun schedule(c: Context) {
        val alarms = c.getSystemService(AlarmManager::class.java)
        val intent = PendingIntent.getBroadcast(c, 0, Intent(c, NagReceiver::class.java), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        if (!Store.has(c, "nags", true)) return alarms.cancel(intent)
        val at = next(ZonedDateTime.now(), Store.brief(c))
        Store.setTime(c, "nagAt", at)
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, intent)
    }

    /** Android may deliver an alarm late. While the bubble is on, it looks every minute the screen is on. */
    fun catchUp(c: Context) {
        val at = Store.time(c, "nagAt")
        if (at != 0L && System.currentTimeMillis() >= at) tell(c, at)
    }

    /** Shows the reminder that was set for [at], once, and sets the next one. */
    fun tell(c: Context, at: Long) {
        if (!Store.has(c, "nags", true) || at == 0L || at == Store.time(c, "nagTold")) return
        Store.setTime(c, "nagTold", at)
        schedule(c)
        val brief = Store.brief(c) ?: return
        // On screen, the page shows it
        if (Store.screens > 0) return
        val (title, text) = words(Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()), brief) ?: return
        val open = PendingIntent.getActivity(c, 0, Intent(c, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val notice = base(c, NAGS).setContentTitle(title).setContentText(text)
            .setStyle(Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build()
        // Without the permission Android drops it
        c.getSystemService(NotificationManager::class.java).notify(NAG_ID, notice)
    }

    fun clear(c: Context) = c.getSystemService(NotificationManager::class.java).cancel(NAG_ID)

    /** The quiet notification Android requires while the bubble is on. */
    fun bubble(c: Context): Notification {
        val off = PendingIntent.getService(c, 0, Intent(c, BubbleService::class.java).setAction(BubbleService.OFF), PendingIntent.FLAG_IMMUTABLE)
        val open = PendingIntent.getActivity(c, 1, PanelActivity.intent(c), PendingIntent.FLAG_IMMUTABLE)
        return base(c, BUBBLE).setContentTitle(c.getString(R.string.bubble_on)).setContentIntent(open)
            .addAction(Notification.Action.Builder(null, c.getString(R.string.turn_off), off).build()).setOngoing(true).build()
    }

    private fun base(c: Context, channel: String): Notification.Builder {
        c.getSystemService(NotificationManager::class.java).createNotificationChannels(
            listOf(
                NotificationChannel(NAGS, c.getString(R.string.channel_nags), NotificationManager.IMPORTANCE_HIGH),
                NotificationChannel(BUBBLE, c.getString(R.string.channel_bubble), NotificationManager.IMPORTANCE_MIN),
            )
        )
        return Notification.Builder(c, channel).setSmallIcon(R.drawable.ic_notice).setColor(c.getColor(R.color.fire))
    }
}

class NagReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (Link.get(context) == "") return Nags.catchUp(context)
        // The PC may know better: a moment to fetch what was done there
        val due = Store.time(context, "nagAt")
        val pending = goAsync()
        val main = Handler(Looper.getMainLooper())
        val until = System.currentTimeMillis() + 7000
        Link.hold(context, this)
        main.post(object : Runnable {
            override fun run() {
                if (!Link.on && System.currentTimeMillis() < until) { main.postDelayed(this, 200); return }
                // What arrived may have set the next alarm already
                Nags.tell(context, due)
                Link.release(this@NagReceiver)
                pending.finish()
            }
        })
    }
}

/** Alarms are lost in a restart or an update, and wrong after a change of the clock. */
class RestartReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Nags.schedule(context)
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) BubbleService.start(context)
    }
}
