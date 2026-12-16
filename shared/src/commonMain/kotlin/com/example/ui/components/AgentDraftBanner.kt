package com.example.ui.components

import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Close
import androidx.compose.material.icons.filled.HomeWork
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.foundation.layout.Row
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import com.example.data.model.AppUser
import com.example.data.model.ListingStatus
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.shared.resources.Res
import com.example.shared.resources.agent_draft_banner_action
import com.example.shared.resources.agent_draft_banner_body
import com.example.shared.resources.agent_draft_banner_title
import com.example.shared.resources.close
import com.example.ui.theme.Spacing
import com.example.ui.util.appString
import com.example.util.KeyValueStores

/**
 * "Your ProHost agent prepared a listing for you" — one line under the top bar while a sales agent's draft
 * (docs/SALES_API.md B4) waits for its owner. Review opens the draft's Manage page when the person can publish (a Pro Host with
 * a live plan), otherwise Premium first: publishing is the host's approval. ✕ hides it for that draft on this device.
 */
@Composable
fun AgentDraftBanner(onReview: () -> Unit, onDismiss: () -> Unit, modifier: Modifier = Modifier) {
    ProHostAlertBanner(
        title = appString(Res.string.agent_draft_banner_title),
        message = appString(Res.string.agent_draft_banner_body),
        icon = Icons.Default.HomeWork,
        modifier = modifier.fillMaxWidth().padding(horizontal = Spacing.lg, vertical = Spacing.xs),
        action = {
            Row(verticalAlignment = Alignment.CenterVertically) {
                TextButton(onClick = onReview) { Text(appString(Res.string.agent_draft_banner_action), fontWeight = FontWeight.Bold) }
                IconButton(onClick = onDismiss) { Icon(Icons.Default.Close, contentDescription = appString(Res.string.close)) }
            }
        }
    )
}

/** Which agent draft the banner is about, and where Review goes (pure; AgentDraftBannerTest). */
object AgentDraftBannerState {
    private const val STORE = "sales"
    private const val KEY = "agent_draft_dismissed"

    /** The person's own oldest agent draft still waiting for them, unless they hid it on this device. */
    fun draftFor(user: AppUser?, spaces: List<SpaceListing>, dismissedId: String? = dismissedId()): SpaceListing? {
        if (user == null) return null
        return spaces.filter { it.ownerId == user.id && it.status == ListingStatus.DRAFT && it.awaitsHostApproval && it.id != dismissedId }
            .minByOrNull { it.id }
    }

    /** Publishing needs a Pro Host with a live plan (firestore.rules); anyone else gets Premium first. */
    fun canPublish(user: AppUser?, nowMillis: Long): Boolean {
        if (user?.role != UserRole.PRO_HOST || user.ownerPackageId == null) return false
        val expiry = user.ownerPackageExpiryMillis
        return expiry == null || expiry > nowMillis
    }

    fun dismissedId(): String? = KeyValueStores.open(STORE).getString(KEY)?.takeIf { it.isNotBlank() }
    fun dismiss(spaceId: String) = KeyValueStores.open(STORE).put(strings = mapOf(KEY to spaceId))
}
