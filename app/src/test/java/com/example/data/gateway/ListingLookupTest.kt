package com.example.data.gateway

import java.lang.reflect.Proxy
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Test

/** Saved says "no longer available" only when the server refused the listing or has none, never because the phone is offline (audit B9b). */
class ListingLookupTest {
    /** A bridge that only answers getDocument. */
    private fun gateway(doc: DocSnapshot?, error: String?): BridgedFirestoreGateway {
        val bridge = Proxy.newProxyInstance(javaClass.classLoader, arrayOf(FirestoreBridge::class.java)) { _, method, args ->
            check(method.name == "getDocument") { method.name }
            @Suppress("UNCHECKED_CAST")
            (args[1] as (DocSnapshot?, String?) -> Unit)(doc, error)
            null
        } as FirestoreBridge
        return BridgedFirestoreGateway(bridge)
    }

    private fun lookUp(doc: DocSnapshot?, error: String?) = runBlocking { gateway(doc, error).lookUpListing("s1") }

    @Test
    fun aReadableListingIsFound() {
        val found = lookUp(DocSnapshot("s1", mapOf("ownerId" to "h", "title" to "Suite")), null) as ListingLookup.Found
        assertEquals("s1" to "Suite", found.listing.id to found.listing.title)
    }

    @Test
    fun aMissingOrRefusedListingIsGone() {
        assertEquals(ListingLookup.Gone, lookUp(null, null))
        assertEquals(ListingLookup.Gone, lookUp(null, "Missing or insufficient permissions."))
    }

    @Test
    fun withoutInternetNothingIsSaidAboutIt() {
        assertEquals(ListingLookup.Unreachable, lookUp(null, "Failed to get document because the client is offline."))
    }
}
