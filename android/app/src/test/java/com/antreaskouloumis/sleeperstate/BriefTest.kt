package com.antreaskouloumis.sleeperstate

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

class BriefTest {
    private val day = LocalDate.of(2026, 12, 23)
    private fun at(hour: Int, minute: Int = 0): ZonedDateTime = day.atTime(hour, minute).atZone(ZoneId.systemDefault())
    private fun ms(time: ZonedDateTime) = time.toInstant().toEpochMilli()
    private fun brief(due: Long, done: Boolean = false) = Brief.read("""{"open":[{"text":"Call","due":$due}],"secret":{"day":"2026-12-23","done":$done},"pool":3}""")

    @Test fun countsTheSecretObjectiveUntilItIsDone() {
        assertEquals(2, brief(ms(at(12))).count(ms(at(9))))
        assertEquals(1, brief(ms(at(12)), true).count(ms(at(9))))
        assertEquals(2, brief(ms(at(12)), true).count(ms(at(9).plusDays(1))))
        assertTrue(brief(ms(at(12))).late(ms(at(13))))
    }

    @Test fun warnsBeforeAnHourEnds() {
        val brief = brief(ms(at(12, 30)))
        assertEquals(ms(at(12, 15)), Nags.next(at(9), brief))
        assertEquals("15 minutes left.", Nags.words(at(12, 15), brief)?.first)
        assertEquals(ms(at(20)), Nags.next(at(12, 15), brief))
    }

    @Test fun theEveningCoversWhatEndsAtMidnight() {
        val brief = brief(ms(at(0).plusDays(1)) - 1, true)
        assertEquals(ms(at(20)), Nags.next(at(9), brief))
        assertEquals("1 open tonight.", Nags.words(at(20), brief)?.first)
        assertNull(Nags.words(at(20), brief(ms(at(0).plusDays(3)) - 1, true)))
    }
}
