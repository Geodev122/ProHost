package com.example.data.auth

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Every sentence the billing callables answer a person with has its Arabic in [ServerTexts], word for word as the server writes it. */
class ServerBillingTextsTest {
    private val dir = listOf("../functions/src/billing", "functions/src/billing").map(::File).first { it.isDirectory }

    private fun sentencesOf(file: String): List<String> {
        // "a " +\n "b" is one sentence.
        val source = File(dir, file).readText().replace(Regex("\"\\s*\\+\\s*\""), "")
        return Regex("\"([A-Z][^\"]{20,})\"").findAll(source).map { it.groupValues[1] }.toList()
    }

    @Test
    fun `the billing sentences are known`() {
        val sentences = sentencesOf("verifyAndRestorePurchase.ts") + sentencesOf("appleEndpoints.ts")
        assertTrue("found only $sentences", sentences.size >= 9)
        assertEquals(emptyList<String>(), sentences.filter { it !in ServerTexts.sentences })
    }
}
