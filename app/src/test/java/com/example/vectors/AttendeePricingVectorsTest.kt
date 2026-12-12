package com.example.vectors

import com.example.data.model.SavedKeys
import com.example.data.model.SpaceListing
import com.example.ui.util.AttendeePricing
import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.int
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import org.junit.Assert.assertEquals
import org.junit.Test

/**
 * Per-attendee pricing and saved keys equal the server's: tests/vectors/attendee-pricing.json and saved-keys.json, written by
 * functions/src/lib/attendeePricingVectors.test.ts and functions/src/users/savedKeysVectors.test.ts.
 */
class AttendeePricingVectorsTest {
    private fun load(name: String): JsonObject = listOf("../tests/vectors/$name", "tests/vectors/$name").map(::File).first { it.exists() }
        .let { Json.parseToJsonElement(it.readText()).jsonObject }

    private fun plain(e: JsonElement): Any? = when (e) {
        is JsonNull -> null
        is JsonObject -> e.mapValues { plain(it.value) }
        is JsonArray -> e.map(::plain)
        is JsonPrimitive -> if (e.isString) e.content else e.booleanOrNull ?: e.longOrNull ?: e.doubleOrNull
    }

    @Test
    fun `attendee pricing matches the server`() {
        for (c in load("attendee-pricing.json").getValue("cases").jsonArray) {
            val case = c.jsonObject
            val name = case.getValue("name").jsonPrimitive.content
            val sub = SpaceListing.fromFirestoreMap("S", mapOf("subdivisions" to listOf(plain(case.getValue("subdivision")))))
                .subdivisions.single()
            val expected = case.getValue("expected").jsonObject
            val tiers = AttendeePricing.tiersFor(sub)
            assertEquals("$name perAttendee", expected.getValue("perAttendee").jsonPrimitive.booleanOrNull, AttendeePricing.isPerAttendee(sub))
            assertEquals("$name tiers", expected.getValue("tierOrder").jsonArray.map { it.jsonPrimitive.content }, tiers.map { it.id })
            assertEquals("$name min", expected.getValue("min").jsonPrimitive.int, AttendeePricing.minAttendees(sub, tiers))
            val max = expected.getValue("max")
            assertEquals("$name max", if (max is JsonNull) null else max.jsonPrimitive.int, AttendeePricing.maxAttendees(sub, tiers))
            for (q in expected.getValue("quotes").jsonArray) {
                val o = q.jsonObject
                val count = o.getValue("count").jsonPrimitive.int
                val quote = AttendeePricing.quote(sub, count)
                val tier = o.getValue("tier")
                assertEquals("$name quote($count) tier", if (tier is JsonNull) null else tier.jsonPrimitive.content, quote?.tier?.id)
                val total = o.getValue("totalUsd")
                assertEquals("$name quote($count) total", if (total is JsonNull) null else total.jsonPrimitive.doubleOrNull, quote?.totalUsd)
            }
        }
    }

    @Test
    fun `saved keys match the server`() {
        for (c in load("saved-keys.json").getValue("cases").jsonArray) {
            val o = c.jsonObject
            val key = o.getValue("key").jsonPrimitive.content
            assertEquals("listing of '$key'", o.getValue("listing").jsonPrimitive.content, SavedKeys.listingOf(key))
            val room = o.getValue("room")
            assertEquals("room of '$key'", if (room is JsonNull) null else room.jsonPrimitive.content, SavedKeys.roomOf(key))
        }
    }
}
