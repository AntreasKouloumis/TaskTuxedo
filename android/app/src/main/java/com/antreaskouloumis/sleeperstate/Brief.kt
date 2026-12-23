package com.antreaskouloumis.sleeperstate

import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** What the page left behind for the bubble and the reminders: the open objectives and today's Secret Objective. */
class Brief(val open: List<Task>, private val secretDay: String?, private val secretDone: Boolean, private val pool: Int) {
    class Task(val text: String, val due: Long)

    fun late(now: Long) = open.any { it.due < now }

    /** A new Secret Objective comes with every day, also before the page has run. */
    fun secretOpen(today: LocalDate) = if (secretDay == today.toString()) !secretDone else pool > 0

    fun count(now: Long) = open.size + if (secretOpen(day(now))) 1 else 0

    /** Due today or already late. */
    fun today(now: Long) = open.filter { day(it.due) <= day(now) }

    companion object {
        fun read(text: String): Brief {
            val json = JSONObject(text)
            val list = json.getJSONArray("open")
            val secret = json.optJSONObject("secret")
            return Brief(
                List(list.length()) { i -> list.getJSONObject(i).let { Task(it.getString("text"), it.getLong("due")) } },
                secret?.getString("day"), secret?.getBoolean("done") ?: false, json.optInt("pool")
            )
        }

        fun day(at: Long): LocalDate = Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate()
    }
}
