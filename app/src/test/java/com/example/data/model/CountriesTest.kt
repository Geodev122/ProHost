package com.example.data.model

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class CountriesTest {
    @Test
    fun `Syria is selectable with its dial code and nothing in the list blocks it`() {
        val syria = findCountryByIsoCode("SY")
        assertEquals("Syria", syria.name)
        assertEquals("+963", syria.dialCode)
        assertTrue(COUNTRIES.any { it.isoCode == "SY" })
    }

    @Test
    fun `Syrian numbers format to E164 however they are typed`() {
        val syria = findCountryByIsoCode("SY")
        assertEquals("+963933123456", formatToE164(syria, "0933 123 456"))
        assertEquals("+963933123456", formatToE164(syria, "933123456"))
        assertEquals("+963933123456", formatToE164(syria, "+963 933 123 456"))
        assertEquals("+963933123456", formatToE164(syria, "00963933123456"))
    }

    @Test
    fun `Lebanese numbers keep working`() {
        val lebanon = findCountryByIsoCode("LB")
        assertEquals("+96170123456", formatToE164(lebanon, "70 123 456"))
        assertEquals("+9613123456", formatToE164(lebanon, "03 123 456"))
        assertEquals("+96171123456", formatToE164(lebanon, "+961 71 123 456"))
    }

    @Test
    fun `local numbers that start like the country code keep their digits`() {
        fun e164(iso: String, typed: String) = formatToE164(findCountryByIsoCode(iso), typed)
        assertEquals("+919123456789", e164("IN", "9123456789"))
        assertEquals("+393912345678", e164("IT", "391 234 5678"))
        assertEquals("+963963123456", e164("SY", "963123456"))
        assertEquals("+96596512345", e164("KW", "9651 2345"))
    }

    @Test
    fun `a whole number typed with its country code and no plus is still understood`() {
        fun e164(iso: String, typed: String) = formatToE164(findCountryByIsoCode(iso), typed)
        assertEquals("+96171123456", e164("LB", "96171123456"))
        assertEquals("+9613123456", e164("LB", "9613123456"))
        assertEquals("+919123456789", e164("IN", "919123456789"))
        assertEquals("+4520123456", e164("DK", "4520123456"))
        assertEquals("+12025550123", e164("US", "1 202 555 0123"))
        assertEquals("+9651234567", e164("KW", "+965 1234567"))
    }
}
