package com.example.sales

import com.example.data.model.AppUser
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.data.sales.PendingJoinLink
import com.example.ui.components.AgentDraftBannerState
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/** A sales agent's draft (docs/SALES_API.md B4) and WhatsApp join link (B3) on the app side. */
class AgentDraftTest {
    private fun listing(id: String, owner: String, status: String, prepared: Boolean, approvedAt: Long? = null) =
        SpaceListing.fromFirestoreMap(id, buildMap<String, Any?> {
            put("title", "Office"); put("ownerId", owner); put("status", status)
            if (prepared) put("preparedByAgent", mapOf("agentId" to "agent-1", "leadId" to "lead-1", "at" to 1L))
            if (approvedAt != null) put("approvedByHostAt", approvedAt)
        })

    private fun user(role: UserRole = UserRole.SPECIALIST, pkg: String? = null, expiry: Long? = null) =
        AppUser(id = "u1", email = "u1@example.com", fullName = "Host One", role = role, specialty = "", phone = "+96170000001",
            ownerPackageId = pkg, ownerPackageExpiryMillis = expiry)

    @Test fun `only an agent draft the host has not published awaits them, and saves never send it`() {
        assertTrue(listing("SPC-1", "u1", "DRAFT", prepared = true).awaitsHostApproval)
        assertFalse(listing("SPC-2", "u1", "ACTIVE", prepared = true, approvedAt = 5L).awaitsHostApproval)
        assertFalse(listing("SPC-3", "u1", "DRAFT", prepared = false).awaitsHostApproval)
        val sent = listing("SPC-1", "u1", "DRAFT", prepared = true).toOwnerWriteMap()
        assertFalse("preparedByAgent" in sent || "approvedByHostAt" in sent || "awaitsHostApproval" in sent)
    }

    @Test fun `the banner shows the person's own waiting draft, not someone else's, and not one they hid`() {
        val mine = listing("SPC-B", "u1", "DRAFT", prepared = true)
        val older = listing("SPC-A", "u1", "DRAFT", prepared = true)
        val theirs = listing("SPC-0", "u2", "DRAFT", prepared = true)
        val spaces = listOf(theirs, mine, older, listing("SPC-C", "u1", "DRAFT", prepared = false))
        assertEquals("SPC-A", AgentDraftBannerState.draftFor(user(), spaces, dismissedId = null)?.id)
        assertEquals("SPC-B", AgentDraftBannerState.draftFor(user(), spaces, dismissedId = "SPC-A")?.id)
        assertNull(AgentDraftBannerState.draftFor(null, spaces, dismissedId = null))
        assertNull(AgentDraftBannerState.draftFor(user(), listOf(theirs), dismissedId = null))
    }

    @Test fun `review opens the draft only for a Pro Host with a live plan, otherwise Premium first`() {
        assertFalse(AgentDraftBannerState.canPublish(user(), 1000L))
        assertFalse(AgentDraftBannerState.canPublish(user(UserRole.PRO_HOST), 1000L))
        assertTrue(AgentDraftBannerState.canPublish(user(UserRole.PRO_HOST, "package_single_mrr", 2000L), 1000L))
        assertFalse(AgentDraftBannerState.canPublish(user(UserRole.PRO_HOST, "package_single_mrr", 500L), 1000L))
        assertTrue(AgentDraftBannerState.canPublish(user(UserRole.PRO_HOST, "admin_forced", null), 1000L))
    }

    @Test fun `a join link waits on the device for a week, the newest wins, and clear forgets it`() {
        PendingJoinLink.clear()
        PendingJoinLink.offer(null, 0L)
        assertNull(PendingJoinLink.token.value)
        PendingJoinLink.offer("Ab3_x-Yz0123456789abcdef", 1_000L)
        PendingJoinLink.offer("Zz9_x-Yz0123456789abcdef", 2_000L)
        assertEquals("Zz9_x-Yz0123456789abcdef", PendingJoinLink.token.value)
        PendingJoinLink.restore(2_000L + 6L * 24 * 3600 * 1000)
        assertEquals("Zz9_x-Yz0123456789abcdef", PendingJoinLink.token.value)
        PendingJoinLink.restore(2_000L + 8L * 24 * 3600 * 1000)
        assertNull(PendingJoinLink.token.value)
        PendingJoinLink.offer("Ab3_x-Yz0123456789abcdef", 1_000L)
        PendingJoinLink.clear()
        PendingJoinLink.restore(1_000L)
        assertNull(PendingJoinLink.token.value)
    }
}
