package com.example.vectors

import com.example.data.model.BookingRequest
import com.example.data.model.MonthlyConfig
import com.example.data.model.RentalPricingConfig
import com.example.data.model.RentalStrategyType
import com.example.data.model.ShiftBasedConfig
import com.example.data.model.ShiftDefinition
import com.example.data.model.ShiftName
import com.example.demoSpaces
import com.example.ui.util.SpaceCalculationUtils
import java.io.File
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.booleanOrNull
import kotlinx.serialization.json.doubleOrNull
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.jsonPrimitive
import kotlinx.serialization.json.longOrNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The host's Accept refuses a booking exactly when the server would: tests/vectors/accept-conflicts.json (datedConflict.test.ts). */
class AcceptConflictVectorsTest {
    private val doc = listOf("../tests/vectors/accept-conflicts.json", "tests/vectors/accept-conflicts.json").map(::File).first { it.exists() }
        .let { Json.parseToJsonElement(it.readText()).jsonObject }

    private fun plain(e: JsonElement): Any? = when (e) {
        is JsonNull -> null
        is JsonObject -> e.mapValues { plain(it.value) }
        is JsonArray -> e.map(::plain)
        is JsonPrimitive -> if (e.isString) e.content else e.booleanOrNull ?: e.longOrNull ?: e.doubleOrNull
    }

    @Suppress("UNCHECKED_CAST")
    private fun booking(id: String, e: JsonElement) = BookingRequest.fromFirestoreMap(id, plain(e) as Map<String, Any?>)

    @Test fun `accept agrees with the server`() {
        val cases = doc.getValue("cases").jsonArray.map { it.jsonObject }
        assertTrue(cases.size >= 9)
        for (c in cases) {
            val found = SpaceCalculationUtils.findAcceptConflict(booking("b", c.getValue("candidate")), listOf(booking("a", c.getValue("held"))))
            assertEquals(c.getValue("name").jsonPrimitive.content, c.getValue("clash").jsonPrimitive.booleanOrNull, found?.id == "a")
        }
    }

    @Test fun `the price shown is one that can be booked`() {
        val space = demoSpaces().first().copy(subdivisions = emptyList(), baseMonthlyRateUsd = 100.0)
        val monthly = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 450.0))
        // The copy kept for old listings may be older than the price: it only counts when there is no other.
        assertEquals(450.0, SpaceCalculationUtils.findLowestConfiguredPrice(space.copy(pricing = monthly)).amount, 0.0)
        val none = RentalPricingConfig(RentalStrategyType.MONTHLY, monthly = MonthlyConfig(rateUsd = 0.0))
        assertEquals(100.0, SpaceCalculationUtils.findLowestConfiguredPrice(space.copy(pricing = none)).amount, 0.0)
        val shifts = RentalPricingConfig(
            RentalStrategyType.SHIFT_BASED,
            shiftBased = ShiftBasedConfig(
                shifts = listOf(
                    ShiftDefinition(ShiftName.MORNING, startHour = 8, endHour = 12, price = 60.0),
                    ShiftDefinition(ShiftName.NIGHT, startHour = 20, endHour = 24, price = 5.0, isUnavailable = true)
                ),
                distribution = mapOf("Mon" to listOf(ShiftName.MORNING, ShiftName.NIGHT))
            )
        )
        assertEquals(60.0, SpaceCalculationUtils.lowestPriceFor(shifts)!!.amount, 0.0)
    }
}
