package com.example.data.auth

import java.io.File
import java.util.Locale
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.RuntimeEnvironment
import org.robolectric.annotation.Config
import com.example.ui.util.AppLanguage
import com.example.ui.util.UiText
import org.junit.After
import org.junit.Before

/** Why chosen times can't be booked, in the reader's language: every sentence the phone and the server can give (dateSlots.ts). */
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34], qualifiers = "ar")
class ServerReasonTextsTest {
    private val previous = Locale.getDefault()

    @Before fun arabic() {
        val res = RuntimeEnvironment.getApplication().resources
        UiText.init(res, res)
    }

    @After fun back() = Locale.setDefault(previous)

    private val sentences: List<String> = listOf("../functions/src/bookings", "functions/src/bookings").map(::File).first { it.isDirectory }.let { dir ->
        val source = File(dir, "dateSlots.ts").readText()
        Regex("return \"([A-Z][^\"]{12,}\\.)\"").findAll(source).map { it.groupValues[1] }.toList() +
            Regex("return `([^`]{12,}\\.)`").findAll(source)
                .map { m -> m.groupValues[1].replace("\${s.date}", "2027-01-05").replace(Regex("\\$\\{[A-Z_]+\\}"), "12") }.toList()
    }

    @Test fun `each reason is shown in Arabic`() {
        assertEquals("ar", AppLanguage.current())
        assertTrue("found only $sentences", sentences.size >= 12)
        for (s in sentences) {
            val shown = ServerTexts.shown(s)
            assertNotNull(s, shown)
            assertTrue("$s -> $shown", shown!!.any { it in '\u0600'..'\u06FF' })
            assertTrue("$s -> $shown", shown.none { it in 'a'..'z' })
        }
    }

    @Test fun `a removed place says so`() {
        val shown = ServerTexts.shown("The listing this request was for has been deleted.")
        assertTrue("$shown", shown!!.contains("المضيف"))
    }
}
