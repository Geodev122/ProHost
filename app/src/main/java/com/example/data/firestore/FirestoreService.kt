package com.example.data.firestore

import android.util.Log
import com.example.data.model.*
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.SetOptions
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow
import kotlinx.coroutines.tasks.await

/**
 * [await] for a save. Without internet the SDK keeps it on the phone and its caller stops waiting after a while: the server's answer that
 * comes later is then recorded ([com.example.util.AppHealth.lateAnswer]).
 */
private suspend fun <T> com.google.android.gms.tasks.Task<T>.awaitWrite(): T = try {
    await()
} catch (e: kotlinx.coroutines.CancellationException) {
    addOnCompleteListener { if (!it.isCanceled) com.example.util.AppHealth.lateAnswer(it.exception?.let { failure -> failure.message ?: "" }) }
    throw e
}

/**
 * FirestoreService
 *
 * The single Firestore access layer for ProHost: collection/document CRUD, real-time
 * listeners, and initial-data seeding, all against the canonical collection names in
 * [FirestoreSchema]. This absorbs what used to be split across this class and the
 * now-removed `FirestoreDataConnectBridge` (which duplicated most of this against the
 * same collections via a parallel callback-style API).
 */
class FirestoreService(
    private val firestore: FirebaseFirestore? = try {
        FirebaseFirestore.getInstance()
    } catch (e: Exception) {
        Log.w("FirestoreService", "FirebaseFirestore instance unavailable: ${e.message}")
        null
    },
    // Tests only: no Firestore at all, and writes report success so repository flows run
    // against in-memory state instead of production (see localOnly()).
    override val localOnly: Boolean = false
) : com.example.data.gateway.FirestoreGateway {
    companion object {
        private const val TAG = "FirestoreService"

        /** Explore loads active listings a page at a time (see setPublicListingsLimit). */
        const val PUBLIC_LISTINGS_PAGE = com.example.data.gateway.FirestoreGateway.PUBLIC_LISTINGS_PAGE

        /** user_profiles/{uid}/notifications — the in-app notification centre. */
        const val NOTIFICATIONS = "notifications"

        /** Hermetic instance for unit tests: never touches Firebase; writes succeed locally. */
        fun localOnly(): FirestoreService = FirestoreService(firestore = null, localOnly = true)

        @Volatile
        private var INSTANCE: FirestoreService? = null

        fun getInstance(): FirestoreService {
            return INSTANCE ?: synchronized(this) {
                INSTANCE ?: FirestoreService().also { INSTANCE = it }
            }
        }
    }

    private val activeListeners = mutableListOf<ListenerRegistration>()

    // Paged live lists. Each is ONE snapshot listener whose limit grows by a page on
    // "load more" (documents come in document-id order, so a bigger limit only adds rows
    // and needs no composite index); only that listener is re-attached, never the rest.
    // Explore used to stop silently at 200 listings. Admins never load whole collections:
    // the console searches server-side (functions/src/admin/adminDirectory.ts).
    private var publicListingsRegistration: ListenerRegistration? = null
    private var reattachPublicListings: ((Int) -> Unit)? = null

    /** Grows Explore's live listing page to [limit]. */
    override fun setPublicListingsLimit(limit: Int) { reattachPublicListings?.invoke(limit) }

    /**
     * Live accepted-booking occupancy of one listing, from the server-maintained public projection
     * `booking_occupancy` (no names, ids of people or prices — only what locks a slot). Specialists
     * can read only their own booking_requests, so this is how they see slots other people hold.
     * Returns null in local-only mode; the caller removes the registration when it leaves.
     */
    override fun listenOccupancy(
        spaceId: String,
        onUpdate: (List<RentalBookingRequest>) -> Unit
    ): com.example.data.gateway.ListenerHandle? {
        val db = firestore ?: return null
        val registration = db.collection("booking_occupancy")
            .whereEqualTo("spaceId", spaceId)
            .addSnapshotListener { snapshot, error ->
                if (error != null) {
                    Log.w(TAG, "Occupancy sync note: ${error.message}")
                    return@addSnapshotListener
                }
                onUpdate(snapshot?.documents.orEmpty().mapNotNull { doc ->
                    doc.data?.let { BookingRequest.fromFirestoreMap(doc.id, it) }
                })
            }
        return com.example.data.gateway.ListenerHandle { registration.remove() }
    }

    /**
     * Attaches real-time snapshot listeners for the collections that need live cross-device
     * sync (workspaces, users, bookings, schema, plans, audit logs). Returns nothing; call
     * [clearListeners] to detach everything this has registered.
     *
     * INVARIANT this whole function depends on for its ADMIN branches: firestore.rules'
     * `isAdmin()`/`role()` must stay pure custom-claim checks with zero `resource.data`/
     * `get()` dependency (see the matching comment there). The moment that stops being true —
     * e.g. a future change makes an admin-revocation take effect instantly the way
     * `isSuspended()`/`liveRole()` already do there — the admin-only listeners below
     * (audit_security_logs, the listing review queue) will start failing PERMISSION_DENIED, and must be re-architected
     * into role-scoped queries in that same change, not discovered after the fact.
     *
     * [currentUid] scopes the three collections whose firestore.rules read rule is
     * content-conditional (workspace_listings, user_profiles, booking_requests): every caller,
     * admins included, gets rule-satisfying queries — the public Discovery set plus their own
     * docs for workspace_listings/booking_requests (merged client-side), and their own single
     * user_profiles document. [isAdminCaller] adds only the audit-log and review-queue
     * listeners; the Admin Console reads everything else through server search.
     * [currentUid] null (signed out) attaches none of these — nothing to show.
     *
     * The old `if (list.isNotEmpty()) callback(list)` gating on every one of these is also
     * gone: a genuinely empty result (no listings match, no bookings exist) now reaches the
     * caller like any other real snapshot, instead of being silently dropped.
     */
    override fun attachLiveListeners(
        currentUid: String?,
        isAdminCaller: Boolean,
        onWorkspacesUpdated: (List<SpaceListing>) -> Unit,
        onUsersUpdated: (List<AppUser>) -> Unit,
        onBookingsUpdated: (List<RentalBookingRequest>) -> Unit,
        onSchemaUpdated: (SpaceArchitectureSchema) -> Unit,
        onAuditLogsUpdated: (List<AuditSecurityLog>) -> Unit,
        onWorkspacesError: (Exception) -> Unit,
        publicListingsLimit: Int,
        // true when a paged list filled its limit, so another page may exist.
        onPublicListingsPage: (hasMore: Boolean) -> Unit,
        // Admin only: listings waiting for verification review (a small live queue; the
        // console finds everything else through server search — see adminDirectory.ts).
        onReviewQueueUpdated: (List<SpaceListing>) -> Unit,
        // The signed-in user's in-app notification centre (last 48 h, newest first).
        onNotificationsUpdated: (List<FCMAlert>) -> Unit
    ) {
        val db = firestore ?: return

        try {
            // --- workspace_listings ---
            if (currentUid != null) {
                val publicById = mutableMapOf<String, SpaceListing>()
                val ownById = mutableMapOf<String, SpaceListing>()
                // ownById is published last (see below) so a host's own copy always wins
                // over the public one for the same id — the only case they'd ever
                // disagree is a status/field the owner just changed, where the owner's
                // own read is the freshest.
                fun publishSpaces() {
                    val merged = LinkedHashMap<String, SpaceListing>()
                    publicById.values.forEach { merged[it.id] = it }
                    ownById.values.forEach { merged[it.id] = it }
                    onWorkspacesUpdated(merged.values.toList())
                }
                fun attachPublic(limit: Int) {
                    publicListingsRegistration?.remove()
                    publicListingsRegistration = db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                        .whereEqualTo("status", "ACTIVE")
                        .whereEqualTo("isOwnerSuspended", false)
                        .whereEqualTo("isOwnerPackageLapsed", false)
                        .limit(limit.toLong())
                        .addSnapshotListener { snapshot, error ->
                            if (error != null) {
                                Log.w(TAG, "Public workspaces sync note: ${error.message}")
                                onWorkspacesError(error)
                                return@addSnapshotListener
                            }
                            if (snapshot != null) {
                                publicById.clear()
                                snapshot.documents.forEach { doc ->
                                    doc.data?.let { SpaceListing.fromFirestoreMap(doc.id, it) }?.let { publicById[it.id] = it }
                                }
                                onPublicListingsPage(snapshot.size() >= limit)
                                publishSpaces()
                            }
                        }
                }
                attachPublic(publicListingsLimit)
                reattachPublicListings = ::attachPublic
                val ownListener = db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                    .whereEqualTo("ownerId", currentUid)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Own workspaces sync note: ${error.message}")
                            onWorkspacesError(error)
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            ownById.clear()
                            snapshot.documents.forEach { doc ->
                                doc.data?.let { SpaceListing.fromFirestoreMap(doc.id, it) }?.let { ownById[it.id] = it }
                            }
                            publishSpaces()
                        }
                    }
                activeListeners.add(ownListener)
            }

            // --- user_profiles ---
            if (currentUid != null) {
                // Own profile only (admins too: the console reads other profiles through
                // server search). The non-admin read rule only ever allows the caller's own document — a
                // collection-wide listener can't be scoped any other way here, so this
                // is a single-document listener, not a query.
                val ownProfileListener = db.collection(FirestoreSchema.Collections.USER_PROFILES)
                    .document(currentUid)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Own profile sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        val data = snapshot?.data
                        onUsersUpdated(if (data != null) listOf(AppUser.fromFirestoreMap(snapshot.id, data)) else emptyList())
                    }
                activeListeners.add(ownProfileListener)

                // In-app notifications (functions/src/lib/push.ts keeps every push 48 h).
                val notificationsListener = db.collection(FirestoreSchema.Collections.USER_PROFILES)
                    .document(currentUid)
                    .collection(NOTIFICATIONS)
                    .whereGreaterThan("expireAt", System.currentTimeMillis())
                    .orderBy("expireAt", com.google.firebase.firestore.Query.Direction.DESCENDING)
                    .limit(100)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Notifications sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            onNotificationsUpdated(
                                snapshot.documents.mapNotNull { doc -> doc.data?.let { FCMAlert.fromFirestoreMap(doc.id, it) } }
                                    .sortedByDescending { it.timestamp }
                            )
                        }
                    }
                activeListeners.add(notificationsListener)
            }


            // --- booking_requests --- the single collection ("booking_requests") that both
            // reads and writes must agree on. See ProHostRepository for the write side.
            if (currentUid != null) {
                val asOwner = mutableMapOf<String, RentalBookingRequest>()
                val asPractitioner = mutableMapOf<String, RentalBookingRequest>()
                fun publishBookings() {
                    val merged = LinkedHashMap<String, RentalBookingRequest>()
                    asOwner.values.forEach { merged[it.id] = it }
                    asPractitioner.values.forEach { merged[it.id] = it }
                    onBookingsUpdated(merged.values.toList())
                }
                val ownerBookingsListener = db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS)
                    .whereEqualTo("ownerId", currentUid)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Owner bookings sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            asOwner.clear()
                            snapshot.documents.forEach { doc ->
                                // Requests the server auto-rejected never reached the host: keep them out of
                                // every host list, count and stat.
                                doc.data?.let { BookingRequest.fromFirestoreMap(doc.id, it) }
                                    ?.takeIf { !it.rejectedBySystem }?.let { asOwner[it.id] = it }
                            }
                            publishBookings()
                        }
                    }
                activeListeners.add(ownerBookingsListener)
                val practitionerBookingsListener = db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS)
                    .whereEqualTo("practitionerId", currentUid)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Practitioner bookings sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            asPractitioner.clear()
                            snapshot.documents.forEach { doc ->
                                doc.data?.let { BookingRequest.fromFirestoreMap(doc.id, it) }?.let { asPractitioner[it.id] = it }
                            }
                            publishBookings()
                        }
                    }
                activeListeners.add(practitionerBookingsListener)
            }

            // Single-document taxonomy: space types/subcategories/amenities/equipment/
            // rental strategies. Public read (firestore.rules), admin-only write — no
            // document exists until an admin makes their first edit, so a missing
            // snapshot here just means the caller keeps its local default schema.
            val schemaListener = db.collection(FirestoreSchema.Collections.SCHEMA_ARCHITECTURE)
                .document("main")
                .addSnapshotListener { snapshot, error ->
                    if (error != null) {
                        Log.w(TAG, "Schema sync note: ${error.message}")
                        return@addSnapshotListener
                    }
                    val data = snapshot?.data
                    if (data != null) {
                        onSchemaUpdated(SpaceArchitectureSchema.fromFirestoreMap(data))
                    }
                }
            activeListeners.add(schemaListener)

            // Admin-only read (firestore.rules) — only ever attached for an admin caller
            // now, rather than unconditionally attempting it and eating a guaranteed
            // PERMISSION_DENIED for every non-admin sign-in. Before this listener
            // existed at all, Admin's "System Audit Logs" panel only ever showed entries
            // added locally on the SAME device via addLocalAuditLogEntry — real
            // server-written entries (other admins' actions, Cloud-Function-only events
            // like role grants or account suspensions) never reached it at all. This is
            // what makes that panel actually show everything.
            if (isAdminCaller) {
                val auditLogListener = db.collection(FirestoreSchema.Collections.AUDIT_SECURITY_LOGS)
                    .orderBy("timestamp", com.google.firebase.firestore.Query.Direction.DESCENDING)
                    .limit(500)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Audit logs sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            val logs = snapshot.documents.mapNotNull { doc ->
                                doc.data?.let { data -> AuditSecurityLog.fromFirestoreMap(doc.id, data) }
                            }
                            onAuditLogsUpdated(logs)
                        }
                    }
                activeListeners.add(auditLogListener)

                val reviewQueueListener = db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                    .whereEqualTo("isVerified", false)
                    .whereGreaterThan("verificationRequestedAt", 0)
                    .limit(50)
                    .addSnapshotListener { snapshot, error ->
                        if (error != null) {
                            Log.w(TAG, "Review queue sync note: ${error.message}")
                            return@addSnapshotListener
                        }
                        if (snapshot != null) {
                            onReviewQueueUpdated(snapshot.documents.mapNotNull { doc ->
                                doc.data?.takeIf { it["ownerId"] != null }
                                    ?.let { data -> SpaceListing.fromFirestoreMap(doc.id, data) }
                            })
                        }
                    }
                activeListeners.add(reviewQueueListener)
            }
        } catch (e: Exception) {
            Log.w(TAG, "Live listeners attachment warning: ${e.message}")
        }
    }

    override fun clearListeners() {
        activeListeners.forEach { runCatching { it.remove() } }
        activeListeners.clear()
        publicListingsRegistration?.let { runCatching { it.remove() } }
        publicListingsRegistration = null
        reattachPublicListings = null
    }

    // ==========================================
    // WORKSPACE LISTINGS (schema.gql SpaceListing)
    // ==========================================

    /**
     * Persists the FULL workspace document (equipment, rental formulas, rules, schedule,
     * subdivisions included) — previously this wrote only a partial field subset, silently
     * dropping nested data on every save.
     */
    override suspend fun deleteWorkspace(spaceId: String): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS).document(spaceId).delete().awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error deleting workspace: ${e.message}", e)
            false
        }
    }

    override suspend fun saveWorkspace(space: SpaceListing): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                .document(space.id)
                .set(space.toFirestoreMap(), SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error saving workspace: ${e.message}", e)
            false
        }
    }

    /**
     * A narrow write of only [fields] on a workspace_listings document — used
     * for the host's own lifecycle actions (Pause/Resume, publishing a Draft) that
     * change just `status`, without re-sending (and risking overwriting) the rest
     * of the listing the way saveWorkspace()'s full-document write would, and (since
     * 10 Dec 2026) for every host listing save, with SpaceListing.toOwnerWriteMap().
     * Each sent field is replaced whole (SetOptions.mergeFields), never deep-merged:
     * a deep merge kept a removed hourly cell, distribution key or booking window
     * inside `pricing` for ever. Fields not sent (server-owned ones) stay as they are.
     */
    override suspend fun updateWorkspaceListingFields(spaceId: String, fields: Map<String, Any?>): Boolean {
        return try {
            val db = firestore ?: return localOnly
            val data = fields + ("updatedAt" to System.currentTimeMillis())
            db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                .document(spaceId)
                .set(data, SetOptions.mergeFields(data.keys.toList()))
                .awaitWrite()
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error updating workspace listing fields: ${e.message}", e)
            com.example.util.SaveFailures.note(e.message)
            false
        }
    }

    /**
     * Atomically increments a single numeric field on a workspace_listings document
     * (used for the real "Views"/"Inquiries" engagement counters). Deliberately uses
     * Firestore's server-side FieldValue.increment rather than the read-modify-write
     * "copy local state, saveWorkspace() the whole doc" pattern used elsewhere in this
     * file — that pattern has a lost-update race under concurrent writes from
     * different users, which is exactly this scenario (many different Specialists
     * viewing/inquiring on the same listing around the same time).
     */
    override suspend fun incrementSpaceCounter(spaceId: String, field: String): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS)
                .document(spaceId)
                .update(field, FieldValue.increment(1))
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error incrementing $field for workspace $spaceId: ${e.message}", e)
            false
        }
    }

    /**
     * One doc per hashtag (id = lowercased tag), created if absent and incremented if
     * present — SetOptions.merge() lets "count" increment atomically on either path
     * without a separate existence check. Fire-and-forget from the caller's
     * perspective (a failure here shouldn't block a listing publish), so this simply
     * returns whether it succeeded rather than throwing.
     */
    override suspend fun recordHashtagUsage(tags: List<String>, governorate: String): Boolean {
        val db = firestore ?: return localOnly
        return try {
            tags.map { it.trim().lowercase() }.filter { it.isNotBlank() }.forEach { tag ->
                db.collection(FirestoreSchema.Collections.HASHTAG_USAGE)
                    .document(tag)
                    .set(
                        mapOf(
                            "tag" to tag,
                            "count" to FieldValue.increment(1),
                            "lastUsedAtMillis" to System.currentTimeMillis(),
                            "governorate" to governorate
                        ),
                        SetOptions.merge()
                    )
                    .awaitWrite()
            }
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error recording hashtag usage: ${e.message}", e)
            false
        }
    }

    /** Marks in-app notifications read (the only fields the rules let the owner change). */
    override suspend fun markNotificationsRead(uid: String, ids: List<String>): Boolean {
        val db = firestore ?: return localOnly
        if (ids.isEmpty()) return true
        return try {
            val now = System.currentTimeMillis()
            ids.chunked(400).forEach { chunk ->
                val batch = db.batch()
                chunk.forEach { id ->
                    batch.update(
                        db.collection(FirestoreSchema.Collections.USER_PROFILES).document(uid).collection(NOTIFICATIONS).document(id),
                        mapOf("read" to true, "readAt" to now)
                    )
                }
                batch.commit().awaitWrite()
            }
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            if (e is kotlinx.coroutines.CancellationException) throw e
            Log.w(TAG, "markNotificationsRead failed: ${e.message}")
            false
        }
    }

    /** One listing by id (e.g. a booking's space outside the loaded Explore page); null if gone or unreadable. */
    override suspend fun fetchListing(spaceId: String): SpaceListing? {
        val db = firestore ?: return null
        if (spaceId.isBlank()) return null
        return try {
            val doc = db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS).document(spaceId).get().await()
            doc.data?.takeIf { it["ownerId"] != null }?.let { SpaceListing.fromFirestoreMap(doc.id, it) }
        } catch (e: Exception) {
            if (e is kotlinx.coroutines.CancellationException) throw e
            Log.w(TAG, "fetchListing failed: ${e.message}")
            null
        }
    }

    override suspend fun lookUpListing(spaceId: String): com.example.data.gateway.ListingLookup {
        val db = firestore ?: return com.example.data.gateway.ListingLookup.Unreachable
        return try {
            val doc = db.collection(FirestoreSchema.Collections.WORKSPACE_LISTINGS).document(spaceId).get().await()
            doc.data?.takeIf { it["ownerId"] != null }
                ?.let { com.example.data.gateway.ListingLookup.Found(SpaceListing.fromFirestoreMap(doc.id, it)) }
                ?: com.example.data.gateway.ListingLookup.Gone
        } catch (e: Exception) {
            if (e is kotlinx.coroutines.CancellationException) throw e
            Log.w(TAG, "lookUpListing failed: ${e.message}")
            // Refused by the rules = paused, a draft again, or deleted. Any other failure says nothing about the listing.
            val refused = (e as? com.google.firebase.firestore.FirebaseFirestoreException)?.code ==
                com.google.firebase.firestore.FirebaseFirestoreException.Code.PERMISSION_DENIED
            if (refused) com.example.data.gateway.ListingLookup.Gone else com.example.data.gateway.ListingLookup.Unreachable
        }
    }

    /** Top-used hashtags overall, for CreateListingDialog's autosuggest — a fixed
     *  top-N snapshot fetched once when the dialog opens, filtered client-side by
     *  prefix as the host types, not a per-keystroke query. */
    override suspend fun getTopHashtags(limit: Long): List<String> {
        val db = firestore ?: return emptyList()
        return try {
            db.collection(FirestoreSchema.Collections.HASHTAG_USAGE)
                .orderBy("count", com.google.firebase.firestore.Query.Direction.DESCENDING)
                .limit(limit)
                .get()
                .await()
                .documents
                .mapNotNull { it.getString("tag") }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching top hashtags: ${e.message}", e)
            emptyList()
        }
    }

    /** Full analytics rows (tag, count, most-recent governorate/timestamp) for the
     *  Admin Console's hashtag usage view — spec 1.4's "display analytics of
     *  hashtags used" requirement. governorate here is whichever listing most
     *  recently used the tag, not a full per-governorate breakdown — a reasonable
     *  first cut given this is a single-country deployment today. */
    override suspend fun getHashtagAnalytics(limit: Long): List<HashtagUsageEntry> {
        val db = firestore ?: return emptyList()
        return try {
            db.collection(FirestoreSchema.Collections.HASHTAG_USAGE)
                .orderBy("count", com.google.firebase.firestore.Query.Direction.DESCENDING)
                .limit(limit)
                .get()
                .await()
                .documents
                .mapNotNull { doc ->
                    val tag = doc.getString("tag") ?: return@mapNotNull null
                    HashtagUsageEntry(
                        tag = tag,
                        count = (doc.getLong("count") ?: 0L).toInt(),
                        governorate = doc.getString("governorate") ?: "",
                        lastUsedAtMillis = doc.getLong("lastUsedAtMillis") ?: 0L
                    )
                }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching hashtag analytics: ${e.message}", e)
            emptyList()
        }
    }

    // ==========================================
    // USER PROFILES (schema.gql AppUser)
    // ==========================================

    /**
     * Targeted merge write of only the given [fields] on [uid]'s profile — never the
     * full [AppUser] object. Use this for any client-initiated profile edit (self or
     * Admin-on-behalf-of-another-user): role/isVerified/createdAtMillis/
     * lastSignInAtMillis/isSuspended/ownerPackageTier/ownerPackageExpiryMillis are
     * exclusively server-maintained (assignInitialRole/grantAdminRole/
     * setAccountSuspended/entitlementManager/forceProHostUpgrade — see firestore.rules' user_profiles
     * update rule) and must never appear in [fields]. Echoing a full AppUser's
     * toFirestoreMap() back unfiltered risks writing a locally-cached, possibly-stale
     * value for one of those fields that no longer matches the real server-stored one —
     * Firestore then rejects the *entire* write as an attempted protected-field
     * change, even though the caller only meant to edit their name.
     */
    override suspend fun saveUserProfile(user: AppUser): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.USER_PROFILES)
                .document(user.id)
                .set(user.toFirestoreMap(), SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error saving user profile: ${e.message}", e)
            false
        }
    }

    override suspend fun updateUserProfileFields(uid: String, fields: Map<String, Any?>): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.USER_PROFILES)
                .document(uid)
                .set(fields + ("updatedAt" to System.currentTimeMillis()), SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error updating user profile fields: ${e.message}", e)
            false
        }
    }

    /**
     * Adds or removes one saved listing with arrayUnion / arrayRemove, so a heart tap never rewrites the whole list from a
     * possibly stale copy (two devices, a quick double tap). The server's favoritesSync counts the difference.
     */
    override suspend fun setSavedSpace(uid: String, spaceId: String, saved: Boolean): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.USER_PROFILES)
                .document(uid)
                .update(
                    "savedSpaceIds", if (saved) FieldValue.arrayUnion(spaceId) else FieldValue.arrayRemove(spaceId),
                    "updatedAt", System.currentTimeMillis()
                )
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error updating saved listings: ${e.message}", e)
            false
        }
    }

    /**
     * Persists this device's current FCM registration token onto the signed-in user's
     * own profile doc — the only way a server-side Cloud Function can ever reach this
     * device with a real push (see functions/src/notifications/ ts files). A merge write, so
     * it never touches any other field; not a protected field in firestore.rules since
     * only the owning user ever writes their own token.
     */
    override suspend fun saveFcmToken(uid: String, token: String): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.USER_PROFILES)
                .document(uid)
                // fcmToken = the latest device; fcmTokens = every signed-in device (push.ts sends to all of them).
                .set(
                    mapOf("fcmToken" to token, "fcmTokens" to FieldValue.arrayUnion(token), "updatedAt" to System.currentTimeMillis()),
                    SetOptions.merge()
                )
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error saving FCM token: ${e.message}", e)
            false
        }
    }

    override suspend fun removeFcmToken(uid: String, token: String?, clearLatest: Boolean): Boolean {
        return try {
            val db = firestore ?: return localOnly
            val fields = buildMap<String, Any?> {
                if (token != null) put("fcmTokens", FieldValue.arrayRemove(token))
                if (clearLatest) put("fcmToken", FieldValue.delete())
            }
            if (fields.isNotEmpty()) db.collection(FirestoreSchema.Collections.USER_PROFILES).document(uid).update(fields).awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error removing FCM token: ${e.message}", e)
            false
        }
    }

    override suspend fun deleteUserProfile(userId: String): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.USER_PROFILES).document(userId).delete().await()
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error deleting user profile: ${e.message}", e)
            false
        }
    }

    override suspend fun updateUserProfileDocument(uid: String, fields: Map<String, Any?>) {
        val db = firestore ?: return
        db.collection(FirestoreSchema.Collections.USER_PROFILES).document(uid).update(fields).await()
    }

    override suspend fun listBlockedPeople(uid: String): List<Pair<String, String>> {
        val db = firestore ?: return emptyList()
        return db.collection(FirestoreSchema.Collections.USER_PROFILES).document(uid).collection("blocks").get().await()
            .documents.map { it.id to it.getString("displayName").orEmpty() }
    }

    // A failed read throws: taken for "no profile", it once sent registered members back to the sign-up form.
    override suspend fun getUserProfile(userId: String): Map<String, Any>? {
        val db = firestore ?: return null
        return db.collection(FirestoreSchema.Collections.USER_PROFILES).document(userId).get().await().data
    }

    // ==========================================
    // ADMIN PRICING STATE
    // ==========================================
    // Holds admin governance settings (AdminPricingState). The only
    // way to WRITE it is the updatePricing Cloud Function (ProHostRepository.
    // persistPricingState) — firestore.rules denies every direct client write to
    // system_metadata, so a save*State function here would only ever fail.

    override suspend fun getPricingState(): AdminPricingState? {
        return try {
            val db = firestore ?: return null
            val doc = db.collection(AdminPricingState.COLLECTION_PATH)
                .document(AdminPricingState.DOCUMENT_ID)
                .get()
                .await()
            doc.data?.let { AdminPricingState.fromFirestoreMap(it) }
        } catch (e: Exception) {
            Log.e(TAG, "Error fetching pricing state: ${e.message}", e)
            null
        }
    }


    // ==========================================
    // BOOKING REQUESTS (schema.gql BookingRequest)
    // ==========================================

    override suspend fun saveBookingRequest(booking: BookingRequest): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS)
                .document(booking.id)
                .set(booking.toFirestoreMap(), SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error saving booking request: ${e.message}", e)
            false
        }
    }

    override suspend fun deleteBookingRequest(bookingId: String): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS).document(bookingId).delete().awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error deleting booking request: ${e.message}", e)
            false
        }
    }

    override suspend fun updateBookingStatus(
        requestId: String,
        status: BookingRequestStatus,
        rejectionReason: String?,
        extraFields: Map<String, Any?>
    ): Boolean {
        return try {
            val db = firestore ?: return localOnly
            val updates = mutableMapOf<String, Any?>(
                "status" to status.name,
                "reviewedAt" to System.currentTimeMillis()
            )
            if (rejectionReason != null) {
                updates["rejectionReason"] = rejectionReason
            }
            updates.putAll(extraFields)

            db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS)
                .document(requestId)
                .set(updates, SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error updating booking status: ${e.message}", e)
            false
        }
    }

    /**
     * A narrow merge-write for fields that aren't part of the status lifecycle
     * (updateBookingStatus above always stamps status/reviewedAt, which isn't
     * appropriate for something like a payment acknowledgment — see
     * BookingRequest.paymentAcknowledgedByHost/paymentAcknowledgedBySpecialist).
     */
    override suspend fun updateBookingFields(requestId: String, fields: Map<String, Any?>): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(FirestoreSchema.Collections.BOOKING_REQUESTS)
                .document(requestId)
                .set(fields, SetOptions.merge())
                .awaitWrite()
            true
        } catch (e: Exception) {
            com.example.util.SaveFailures.note(e.message)
            Log.e(TAG, "Error updating booking fields: ${e.message}", e)
            false
        }
    }

    // ==========================================
    // SPACE ARCHITECTURE SCHEMA (taxonomy)
    // ==========================================

    override suspend fun saveSchema(schema: SpaceArchitectureSchema): Boolean {
        val db = firestore ?: return localOnly
        db.collection(FirestoreSchema.Collections.SCHEMA_ARCHITECTURE)
            .document("main")
            .set(schema.toFirestoreMap(), SetOptions.merge())
            .await()
        return true
    }

    /** One-shot read of the currently-published version of legal document [docId], or
     * null if nothing has ever been uploaded for it (or the read fails). */
    override suspend fun getLatestLegalDocumentVersion(docId: String): LegalDocumentVersion? {
        val db = firestore ?: return null
        return db.collection(LegalDocumentVersion.COLLECTION_PATH).document(docId).get().await().data
            ?.let { LegalDocumentVersion.fromFirestoreMap(it) }
    }

    /**
     * Publishes [version] as legal document [docId]'s new current version — writes the
     * parent "current pointer" doc (legal_documents/{docId}, merge) and a permanent
     * history entry (legal_documents/{docId}/versions/{version}, create-only — see
     * storage.rules' matching immutability for the underlying HTML file). Both writes
     * use the same already-resolved [version] number (the caller reads the current
     * version once, increments, then calls this — see ProHostRepository.
     * uploadLegalDocumentVersion) rather than a Firestore-side atomic increment, since
     * the version number also has to name the Storage object and the subcollection
     * doc id consistently across both writes.
     */
    override suspend fun publishLegalDocumentVersion(docId: String, version: LegalDocumentVersion): Boolean {
        return try {
            val db = firestore ?: return localOnly
            db.collection(LegalDocumentVersion.COLLECTION_PATH).document(docId)
                .set(version.toFirestoreMap(), SetOptions.merge())
                .await()
            db.collection(LegalDocumentVersion.COLLECTION_PATH).document(docId)
                .collection("versions").document(version.version.toString())
                .set(version.toFirestoreMap())
                .await()
            true
        } catch (e: Exception) {
            Log.e(TAG, "Error publishing legal document version for $docId: ${e.message}", e)
            false
        }
    }

}
