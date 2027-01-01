package com.example.data.gateway

import com.example.data.model.SpaceListing

/** The answer to "is this listing still there?" for one that isn't in the live lists. */
sealed interface ListingLookup {
    data class Found(val listing: SpaceListing) : ListingLookup

    /** Deleted, paused, back to a draft, or its host is suspended: the server refuses it or doesn't have it. */
    data object Gone : ListingLookup

    /** Nothing was learned (no internet): never shown as "no longer available". */
    data object Unreachable : ListingLookup
}
