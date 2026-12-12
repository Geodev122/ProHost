package com.example.vectors

import com.example.data.model.Governorate
import com.example.data.model.Level2Type
import com.example.data.model.ListingStatus
import com.example.data.model.MonthlyConfig
import com.example.data.model.PremisesRules
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.SpaceListing
import com.example.data.model.SpaceType
import com.example.data.model.Subdivision
import com.example.data.repository.keepingServerOwnedFields
import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * A host's listing save sends exactly tests/vectors/listing-owner-write.json, which the rules test replays as a Pro Host.
 * A Pro Host's first save of a new listing used to be refused: it carried isActiveSubscription=true (the model default).
 */
class ListingWriteVectorTest {
    private val doc: JsonObject = listOf("../tests/vectors/listing-owner-write.json", "tests/vectors/listing-owner-write.json")
        .map(::File).first { it.exists() }.let { Json.parseToJsonElement(it.readText()).jsonObject }

    private val monthly = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 450.0))

    private fun vectorListing() = SpaceListing(
        id = "L-VEC", title = "Vector office", spaceType = SpaceType.PRIVATE_OFFICE, governorate = Governorate.BEIRUT,
        district = "Hamra", streetAddress = "Main street", country = "Lebanon", city = "Beirut", cityEn = "Beirut",
        floorInfo = "Floor 1", lat = 33.8938, lng = 35.5018, isShared = false, complementarySpecialties = emptyList(),
        residentPractitioners = emptyList(), essentialFacilities = listOf("Wi-Fi"), equipment = emptyList(),
        pricing = monthly, rules = PremisesRules(), ownerId = "host1", ownerName = "Host One", ownerPhone = "+96170000002",
        ownerEmail = "h@x.com", imageUrls = listOf("https://example.com/a.jpg"), status = ListingStatus.DRAFT,
        subdivisions = listOf(
            Subdivision(id = "SUB-VEC", name = "Vector office", type = Level2Type.OFFICE,
                imageUrls = listOf("https://example.com/a.jpg"), pricing = monthly)
        ),
    )

    private fun toJson(value: Any?): JsonElement = when (value) {
        null -> JsonNull
        is String -> JsonPrimitive(value)
        is Boolean -> JsonPrimitive(value)
        is Int, is Long -> JsonPrimitive((value as Number).toLong())
        is Number -> JsonPrimitive(value.toDouble())
        is Map<*, *> -> JsonObject(value.entries.associate { (k, v) -> k.toString() to toJson(v) })
        is List<*> -> JsonArray(value.map(::toJson))
        else -> error("unexpected ${value::class}")
    }

    /** Numbers compared by value, so 450 and 450.0 match; key order is ignored (JsonObject equality is a map's). */
    private fun normalise(e: JsonElement): JsonElement = when (e) {
        is JsonObject -> JsonObject(e.mapValues { normalise(it.value) })
        is JsonArray -> JsonArray(e.map(::normalise))
        is JsonPrimitive -> if (!e.isString && e.content.toDoubleOrNull() != null) JsonPrimitive(e.content.toDouble()) else e
        else -> e
    }

    @Test fun `a host save sends exactly the vector's payload`() {
        val sent = normalise(JsonObject(toJson(vectorListing().toOwnerWriteMap()).jsonObject - "updatedAt"))
        val expected = normalise(JsonObject(doc["ownerWrite"]!!.jsonObject - "updatedAt"))
        assertEquals(
            "The listing write changed: update tests/vectors/listing-owner-write.json's ownerWrite (and run the rules tests). The app now sends:\n$sent",
            expected, sent,
        )
        assertTrue("the save stamps updatedAt", "updatedAt" in vectorListing().toOwnerWriteMap())
    }

    @Test fun `a save with no closed dates sends an empty list, so the merge clears the stored dates`() {
        // Audit R1.0.60 F9: the merge write kept the stored schedule.closedDates when the list was left out.
        val schedule = vectorListing().toOwnerWriteMap()["schedule"] as Map<*, *>
        assertEquals(emptyList<String>(), schedule["closedDates"])
        val withDates = vectorListing().let { it.copy(schedule = it.schedule.copy(closedDates = listOf("2026-12-25"))) }
        assertEquals(listOf("2026-12-25"), (withDates.toOwnerWriteMap()["schedule"] as Map<*, *>)["closedDates"])
    }

    @Test fun `a save keeps each room's stored D- code, matched by room id`() {
        val room = Subdivision(id = "SUB-A", name = "Room A", type = Level2Type.OFFICE)
        val other = Subdivision(id = "SUB-B", name = "Room B", type = Level2Type.OFFICE, displayCode = "D-OWNB")
        val stored = vectorListing().copy(subdivisions = listOf(room.copy(displayCode = "D-AAAAAA"), other.copy(displayCode = "D-STALE")))
        // The wizard's copy: room A without its code (it was minted after the wizard opened), room B with its own, a new room.
        val edited = vectorListing().copy(subdivisions = listOf(room, other, room.copy(id = "SUB-NEW", name = "New")))
        val codes = edited.keepingServerOwnedFields(stored).subdivisions.map { it.displayCode }
        assertEquals(listOf("D-AAAAAA", "D-OWNB", ""), codes)
        assertEquals(edited.subdivisions.map { it.displayCode }, edited.keepingServerOwnedFields(null).subdivisions.map { it.displayCode })
    }

    @Test fun `server-owned fields are never sent by a host save`() {
        val serverOwned = doc["serverOwnedKeys"]!!.jsonArray.map { it.jsonPrimitive.content }.toSet()
        assertEquals(SpaceListing.SERVER_OWNED_KEYS, serverOwned)
        val listing = vectorListing()
        assertTrue("the model default this guards against", listing.isActiveSubscription)
        assertTrue(serverOwned.all { it in listing.toFirestoreMap() })
        val sent = listing.toOwnerWriteMap()
        serverOwned.forEach { assertFalse("$it must not be sent", it in sent) }
    }
}
