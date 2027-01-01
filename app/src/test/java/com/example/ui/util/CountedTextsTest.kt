package com.example.ui.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

/** Counted texts in both languages, as written in the resource files. */
class CountedTextsTest {
    private fun items(folder: String) = Regex("<item quantity=\"(\\w+)\">(.*?)</item>").findAll(File("src/main/res/$folder/plurals.xml").readText())
        .map { it.groupValues[1] to it.groupValues[2] }.toList()

    /** The iPhone's resource library fills in `%1$d` only; a bare `%d` was shown as it is ("%d days"). */
    @Test fun `every placeholder is numbered`() {
        for (folder in listOf("values", "values-ar")) {
            val bare = items(folder).map { it.second }.filter { Regex("%[sd]").containsMatchIn(it) }
            assertTrue("$folder: $bare", bare.isEmpty())
        }
    }

    @Test fun `Arabic has its six forms everywhere`() {
        val forms = items("values-ar").groupingBy { it.first }.eachCount()
        assertEquals(setOf("zero", "one", "two", "few", "many", "other"), forms.keys)
        assertEquals(1, forms.values.toSet().size)
    }
}
