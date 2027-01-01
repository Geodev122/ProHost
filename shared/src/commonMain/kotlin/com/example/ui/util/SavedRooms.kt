package com.example.ui.util

import com.example.data.gateway.ListingLookup
import com.example.data.model.ListingStatus
import com.example.data.model.SavedKeys
import com.example.data.model.SpaceListing
import com.example.data.model.Subdivision

/**
 * What the Saved page shows for each saved key. Explore loads listings a page at a time, so a saved one may simply not be loaded:
 * it is looked up by id ([ListingLookup]) and is called gone only when the server said so. Pure.
 */
object SavedRooms {
    data class Entry(val key: String, val listing: SpaceListing, val room: Subdivision?)

    data class Result(
        val entries: List<Entry>,
        /** Paused, unpublished or removed: shown with Remove. */
        val gone: Set<String>,
        /** Couldn't be read (no internet): shown as such, never as gone. */
        val unreachable: Set<String>,
        /** Not looked up yet. */
        val pending: Set<String>
    )

    /** The saved listings that aren't among the loaded [listings] and have to be looked up. */
    fun toLookUp(savedKeys: Set<String>, listings: List<SpaceListing>): Set<String> {
        val loaded = listings.map { it.id }.toSet()
        return savedKeys.map { SavedKeys.listingOf(it) }.filter { it.isNotBlank() && it !in loaded }.toSet()
    }

    fun sort(savedKeys: Set<String>, listings: List<SpaceListing>, lookups: Map<String, ListingLookup>): Result {
        val loaded = listings.associateBy { it.id }
        val entries = ArrayList<Entry>()
        val gone = LinkedHashSet<String>()
        val unreachable = LinkedHashSet<String>()
        val pending = LinkedHashSet<String>()
        for (key in savedKeys) {
            val id = SavedKeys.listingOf(key)
            val lookup = lookups[id]
            val listing = loaded[id] ?: (lookup as? ListingLookup.Found)?.listing?.takeIf { isOpen(it) }
            if (listing != null) {
                val roomId = SavedKeys.roomOf(key)
                val room = roomId?.let { r -> listing.subdivisions.firstOrNull { it.id == r } }
                if (roomId != null && room == null) gone += key else entries += Entry(key, listing, room)
                continue
            }
            when {
                id.isBlank() -> gone += key
                lookup == null -> pending += key
                lookup == ListingLookup.Unreachable -> unreachable += key
                else -> gone += key
            }
        }
        return Result(entries, gone, unreachable, pending)
    }

    /** The same rule as opening a listing link: published, its host neither suspended nor without a plan. */
    private fun isOpen(listing: SpaceListing): Boolean =
        listing.status == ListingStatus.ACTIVE && !listing.isOwnerSuspended && !listing.isOwnerPackageLapsed
}
