package admin

import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import com.example.data.gateway.BridgedStorageGateway
import com.example.data.model.AppUser
import com.example.data.model.ListingStatus
import com.example.data.model.SpaceArchitectureSchema
import com.example.data.model.SpaceListing
import com.example.data.model.UserRole
import com.example.data.repository.createDefaultSchema
import com.example.data.repository.keepingServerOwnedFields
import com.example.data.repository.RepositoryDefaults
import com.example.ui.components.CreateListingDialog
import com.example.web.WebSeams
import kotlinx.coroutines.launch

/**
 * ADMIN_PARITY item 37: Edit listing with the app's own wizard (`CreateListingDialog` in its admin-edit mode, as
 * `AdminConsoleScreen` opens it): the full listing document is read, the wizard saves through `onListingUpdated`, and the
 * write is the Android one (`ProHostRepository.updateSpaceListing`: server-owned fields kept from the stored listing, then
 * `toOwnerWriteMap()` merged into `workspace_listings/{id}`, so the server-owned flags are never sent, audit `LISTING_UPDATED`). Photos upload through the shared
 * `BridgedStorageGateway` to the app's paths. The wizard acts as the listing's owner, so the owner's name, email, phone and
 * photo stay the host's (the Android admin edit keeps them too since 1.0.60: ListingBuilder keeps another owner's details).
 */
@Composable
fun ListingEditDialog(gateway: AdminGateway, listingId: String, onDone: (String?) -> Unit) {
  var listing by remember { mutableStateOf<SpaceListing?>(null) }
  var schema by remember { mutableStateOf<SpaceArchitectureSchema?>(null) }
  var error by remember { mutableStateOf<String?>(null) }
  val scope = rememberCoroutineScope()

  LaunchedEffect(listingId) {
    try {
      WebSeams.install()
      RepositoryDefaults.storage = { BridgedStorageGateway(gateway.storageBridge()) }
      @Suppress("UNCHECKED_CAST")
      val doc = gateway.readDoc("workspace_listings/$listingId")?.let { Json.parse(it).toKotlin() as? Map<String, Any?> }
      if (doc == null) { error = "This listing no longer exists."; return@LaunchedEffect }
      @Suppress("UNCHECKED_CAST")
      schema = gateway.readDoc("schema_architecture/main")?.let { SpaceArchitectureSchema.fromFirestoreMap(Json.parse(it).toKotlin() as? Map<String, Any?> ?: emptyMap()) }
        ?: createDefaultSchema()
      listing = SpaceListing.fromFirestoreMap(listingId, doc)
    } catch (e: Throwable) {
      error = "Couldn't open the listing: ${friendlyError(e)}"
    }
  }

  error?.let { message ->
    AlertDialog(
      onDismissRequest = { onDone(null) },
      title = { Text("Edit listing") },
      text = { Text(message) },
      confirmButton = { TextButton(onClick = { onDone(null) }) { Text("Close") } },
    )
    return
  }
  val current = listing ?: return
  val s = schema ?: return
  val owner = AppUser(
    id = current.ownerId, email = current.ownerEmail, fullName = current.ownerName, role = UserRole.PRO_HOST, specialty = "",
    phone = current.ownerPhone, profilePictureUrl = current.ownerProfilePictureUrl,
  )
  CreateListingDialog(
    currentUser = owner,
    existingDraft = current,
    onDismiss = { onDone(null) },
    onListingCreated = {},
    onListingUpdated = { updated ->
      scope.launch {
        // The app's own rule: server-owned fields come from the stored listing.
        val safe = updated.keepingServerOwnedFields(current)
        val result = try {
          gateway.replaceFields("workspace_listings/${safe.id}", toJsonText(safe.toOwnerWriteMap()))
          audit(gateway, "LISTING_UPDATED", "Admin updated workspace listing #${safe.id} (${safe.title})", "INFO")
          "Listing updated successfully"
        } catch (e: Throwable) {
          "Failed to update listing: ${friendlyError(e)}"
        }
        onDone(result)
      }
    },
    spaceCategories = s.spaceTypes,
    availableAmenities = s.amenities.filter { it.isEnabled },
  )
}

/**
 * ADMIN_PARITY item 65 (create listing): an admin lists a place of their own with the app's wizard, as the Android admin does
 * from the Pro Host hub. The signed-in admin is the owner (firestore.rules: a create needs `ownerId` = the caller), drafts save
 * and auto-save like the app, and every write is the app's (`ProHostRepository.addSpaceListing` / `saveListingDraft`): the
 * stored copy is read first so its server-owned fields are kept, then `toOwnerWriteMap()` is merged into
 * `workspace_listings/{id}`, audit `LISTING_CREATED` / `LISTING_DRAFT_SAVED`.
 */
@Composable
fun ListingCreateDialog(gateway: AdminGateway, onDone: (String?) -> Unit) {
  var me by remember { mutableStateOf<AppUser?>(null) }
  var schema by remember { mutableStateOf<SpaceArchitectureSchema?>(null) }
  var error by remember { mutableStateOf<String?>(null) }
  val scope = rememberCoroutineScope()

  LaunchedEffect(Unit) {
    try {
      WebSeams.install()
      RepositoryDefaults.storage = { BridgedStorageGateway(gateway.storageBridge()) }
      val uid = gateway.currentUid()
      if (uid == null) { error = "Sign in again to create a listing."; return@LaunchedEffect }
      @Suppress("UNCHECKED_CAST")
      val profile = gateway.readDoc("user_profiles/$uid")?.let { Json.parse(it).toKotlin() as? Map<String, Any?> } ?: emptyMap()
      @Suppress("UNCHECKED_CAST")
      schema = gateway.readDoc("schema_architecture/main")?.let { SpaceArchitectureSchema.fromFirestoreMap(Json.parse(it).toKotlin() as? Map<String, Any?> ?: emptyMap()) }
        ?: createDefaultSchema()
      me = AppUser.fromFirestoreMap(uid, profile)
    } catch (e: Throwable) {
      error = "Couldn't start a new listing: ${friendlyError(e)}"
    }
  }

  error?.let { message ->
    AlertDialog(
      onDismissRequest = { onDone(null) },
      title = { Text("New listing") },
      text = { Text(message) },
      confirmButton = { TextButton(onClick = { onDone(null) }) { Text("Close") } },
    )
    return
  }
  val owner = me ?: return
  val s = schema ?: return

  // The app's write: server-owned fields from the stored copy (a draft may already exist), then the owner's fields merged.
  suspend fun write(listing: SpaceListing) {
    @Suppress("UNCHECKED_CAST")
    val stored = gateway.readDoc("workspace_listings/${listing.id}")?.let { Json.parse(it).toKotlin() as? Map<String, Any?> }
      ?.let { SpaceListing.fromFirestoreMap(listing.id, it) }
    val safe = listing.keepingServerOwnedFields(stored)
    gateway.replaceFields("workspace_listings/${safe.id}", toJsonText(safe.toOwnerWriteMap()))
  }

  CreateListingDialog(
    currentUser = owner,
    onDismiss = { onDone(null) },
    onListingCreated = { listing ->
      scope.launch {
        val result = try {
          write(listing)
          audit(gateway, "LISTING_CREATED", "New space created: ${listing.title} (${listing.district}) by ${listing.ownerName}", "INFO")
          // Like the app's addSpaceListing: counted on publish (not on drafts), and a failed count never fails the publish.
          if (listing.complementarySpecialties.isNotEmpty()) {
            runCatching { gateway.recordHashtagUsage(listing.complementarySpecialties, listing.governorate.name) }
          }
          "Listing published"
        } catch (e: Throwable) {
          "Failed to publish the listing: ${friendlyError(e)}"
        }
        onDone(result)
      }
    },
    onSaveDraft = { draft ->
      scope.launch {
        val result = try {
          write(draft.copy(status = ListingStatus.DRAFT))
          audit(gateway, "LISTING_DRAFT_SAVED", "Draft saved: ${draft.title} (${draft.district}) by ${draft.ownerName}", "INFO")
          "Draft saved"
        } catch (e: Throwable) {
          "Couldn't save this draft: ${friendlyError(e)}"
        }
        onDone(result)
      }
    },
    // Silent, like the app: never closes the wizard or shows a message.
    onAutoSaveDraft = { draft -> scope.launch { try { write(draft.copy(status = ListingStatus.DRAFT)) } catch (_: Throwable) {} } },
    spaceCategories = s.spaceTypes,
    availableAmenities = s.amenities.filter { it.isEnabled },
    attendeeTemplates = s.attendeePackages.filter { it.isEnabled },
  )
}
