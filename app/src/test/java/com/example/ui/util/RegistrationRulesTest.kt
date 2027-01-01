package com.example.ui.util

import com.example.data.auth.RegistrationDetails
import com.example.data.model.UserRole
import com.example.hermeticRepository
import com.example.ui.screens.AuthStep
import com.example.ui.screens.authStepFromSaved
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Assert.assertNull
import org.junit.Test

/** Sign-up is one screen since 10 Dec 2026: full name (2..100, as the server) and WhatsApp; no place, photo or profession. */
class RegistrationRulesTest {
    @Test fun `the name rule matches the server, 2 to 100 characters after trimming`() {
        assertFalse(RegistrationRules.isValidFullName(""))
        assertFalse(RegistrationRules.isValidFullName(" R "))
        assertTrue(RegistrationRules.isValidFullName("Ra"))
        assertTrue(RegistrationRules.isValidFullName("  رنا حداد  "))
        assertTrue(RegistrationRules.isValidFullName("x".repeat(100)))
        assertFalse(RegistrationRules.isValidFullName("x".repeat(101)))
        // Audit R1.0.60 F10: the server's JS trim() also strips U+FEFF, so "\uFEFFR" is one letter there too.
        assertFalse(RegistrationRules.isValidFullName("\uFEFFR\uFEFF"))
        assertTrue(RegistrationRules.isValidFullName("\uFEFF" + "x".repeat(100)))
    }

    @Test fun `a sign-up saved on a removed step resumes on the one registration screen`() {
        assertEquals(AuthStep.REG_PROFILE, authStepFromSaved("REG_PLACE"))
        assertEquals(AuthStep.REG_PROFILE, authStepFromSaved("REG_WHATSAPP"))
        assertEquals(AuthStep.REG_PROFILE, authStepFromSaved("REG_PROFILE"))
        assertEquals(AuthStep.PASSWORD, authStepFromSaved("PASSWORD"))
        assertEquals(AuthStep.WELCOME, authStepFromSaved("SOMETHING_ELSE"))
    }

    @Test fun `a name + WhatsApp sign-up stores a blank place, so hosting asks for it`() = runBlocking {
        val repo = hermeticRepository()
        val user = repo.registerMember(
            uid = "u-compact", verifiedRole = UserRole.SPECIALIST,
            details = RegistrationDetails(
                fullName = " Rana Haddad ", email = "rana@example.com", phone = "+96170123456", specialty = "",
                profilePictureUrl = null, country = "", governorate = "", city = "", tosAccepted = true,
            ),
        )
        assertEquals("Rana Haddad", user.fullName)
        assertEquals("", user.country)
        assertEquals("", user.city)
        assertTrue(user.hasWhatsAppNumber())
        assertFalse("photo, country and city come later", user.canHost())
    }

    @Test fun `Profile details refuses an emptied name or an unusable number, and leaves untouched fields alone`() {
        fun error(name: String = "Rana Haddad", stored: String = "+96170123456", phone: String = stored) =
            RegistrationRules.profileFormError("Rana Haddad", name, stored, phone)
        assertNull(error())
        assertNull(error(name = "Rana H", phone = "+96171123456"))
        assertNull("no number yet and none typed", error(stored = "", phone = ""))
        assertEquals("name_length_error", error(name = "  "))
        assertEquals("please_enter_your_whatsapp_number_with_its", error(phone = "+961"))
    }

    @Test fun `days to a booking are calendar days, whatever the hour`() {
        val today = kotlinx.datetime.LocalDate(2027, 1, 30)
        assertEquals(0, IsoDate.daysFromToday("2027-01-30", today))
        assertEquals(1, IsoDate.daysFromToday("2027-01-31", today))
        assertEquals(3, IsoDate.daysFromToday("2027-02-02", today))
        assertEquals(-1, IsoDate.daysFromToday("2027-01-29", today))
        assertNull(IsoDate.daysFromToday("", today))
    }

    @Test fun `text size stops at the limit`() {
        assertEquals(1.15f, com.example.ui.theme.limitedFontScale(2f), 0f)
        assertEquals(0.9f, com.example.ui.theme.limitedFontScale(0.9f), 0f)
    }
}
