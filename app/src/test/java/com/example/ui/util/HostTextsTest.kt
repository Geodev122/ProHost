package com.example.ui.util

import com.example.data.auth.ServerTexts
import com.example.data.model.FacilityCatalog
import com.example.data.model.Level2Type
import com.example.data.repository.createDefaultSchema
import com.example.util.ResolvedAddress
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import java.io.File

/** What a host reads in the Arabic app: catalogue names, months, slot names and the reasons a listing went back to Draft. */
class HostTextsTest {
    private val savedLanguage = AppLanguage.current
    private val savedLookup = SharedText.lookup

    @Before fun arabic() { AppLanguage.current = { "ar" } }

    @After fun restore() { AppLanguage.current = savedLanguage; SharedText.lookup = savedLookup }

    @Test
    fun everyBuiltInNameHasAnArabicLabel() {
        val schema = createDefaultSchema()
        val names = (schema.spaceTypes + schema.divisionTypes + schema.facilities + schema.amenities + schema.rentalStrategies).map { it.name } +
            FacilityCatalog.standard + Level2Type.entries.map { it.displayName }
        assertEquals(emptyList<String>(), names.distinct().filter { localizedLabel(it) == it })
    }

    @Test
    fun everyMonthHasAnArabicName() {
        assertEquals(12, (1..12).map { monthName(it) }.toSet().size)
        assertTrue((1..12).none { monthName(it).any { c -> c in 'A'..'z' } })
        assertEquals("يناير 2027", monthYear(1, 2027))
        assertEquals("", monthName(13))
        AppLanguage.current = { "en" }
        assertEquals("Dec 2026", monthYear(12, 2026))
    }

    @Test
    fun aStoredSlotNameIsShownInArabic() {
        assertEquals("الإيجار الشهري", priceSlotText("Monthly rent"))
        assertEquals("مناوبة منتصف اليوم", priceSlotText("Mid shift"))
        assertEquals("الإثنين " + timeRange("09:00", "10:00", "–"), priceSlotText("Monday 09:00–10:00"))
        assertEquals("Small group (للشخص)", priceSlotText("Small group (per person)"))
        assertEquals("Something new", priceSlotText("Something new"))
        AppLanguage.current = { "en" }
        assertEquals("Small group (per person)", priceSlotText("Small group (per person)"))
        assertEquals("Morning shift", priceSlotText("Morning shift"))
    }

    /** Every sentence publishValidation.ts can store has its own text, so a new one there fails here until it is added. */
    @Test
    fun everyReasonForADraftIsTranslated() {
        SharedText.lookup = { name, _ -> "text:$name" }
        val source = listOf("functions", "../functions").map { File(it, "src/listings/publishValidation.ts") }.first { it.exists() }.readText()
        val reasons = Regex("problems\\.push\\(\"([^\"]+)\"\\)").findAll(source).map { it.groupValues[1] }.toList() +
            Regex("PLAN_LIMIT_REASON = \"([^\"]+)\"").find(source)!!.groupValues[1]
        assertTrue(reasons.size >= 5)
        for (reason in reasons) assertNotEquals(reason, null, ServerTexts.shown(reason))
        assertNull(ServerTexts.shown("A sentence nobody translated."))
        AppLanguage.current = { "en" }
        assertEquals(reasons.first(), ServerTexts.shown(reasons.first()))
    }
}

/** The wizard's address after the pin moves (listing audit, 32). */
class PinAddressTest {
    private val typed = PinAddress(street = "Sursock Street", district = "Achrafieh", city = "Beirut", cityEn = "Beirut", country = "Lebanon")

    @Test
    fun anotherCityWithoutAStreetDropsTheOldStreet() {
        val moved = typed.movedTo(ResolvedAddress(33.84, 35.9, city = "Zahle", country = "Lebanon", countryCode = "LB", cityEn = "Zahle"))
        assertEquals(PinAddress("", "", "Zahle", "Zahle", "Lebanon"), moved)
    }

    @Test
    fun aNudgeInTheSameCityKeepsWhatTheHostTyped() {
        assertEquals(typed, typed.movedTo(ResolvedAddress(33.89, 35.51, city = "Beirut", country = "Lebanon", cityEn = "Beirut")))
        assertEquals(
            typed.copy(street = "Gemmayzeh Street, Gemmayzeh", district = "Gemmayzeh"),
            typed.movedTo(ResolvedAddress(33.89, 35.52, street = "Gemmayzeh Street", area = "Gemmayzeh", city = "Beirut", country = "Lebanon", cityEn = "Beirut"))
        )
    }

    @Test
    fun aFailedLookupChangesNothing() {
        assertEquals(typed, typed.movedTo(ResolvedAddress(10.0, 10.0)))
    }
}
