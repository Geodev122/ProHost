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
}
