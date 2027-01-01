package com.example.util

import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Test

@OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
class ConnectivityTest {
    @After fun online() = Connectivity.report(offline = false)

    @Test fun `without a connection an upload stops at once`() {
        Connectivity.report(offline = true)
        var tried = false
        assertNull(runBlocking { uploadOrNull { tried = true; "https://x" } })
        assertFalse(tried)
    }

    @Test fun `an upload that never ends stops after a minute`() = runTest {
        assertNull(uploadOrNull { awaitCancellation() })
        assertEquals(60_000L, currentTime)
    }

    @Test fun `a finished upload gives its address`() = assertEquals("https://x", runBlocking { uploadOrNull { "https://x" } })
}
