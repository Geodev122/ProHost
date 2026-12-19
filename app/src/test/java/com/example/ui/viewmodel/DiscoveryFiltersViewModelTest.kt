package com.example.ui.viewmodel

import com.example.data.model.Level2Type
import com.example.data.model.ShiftName
import com.example.hermeticRepository
import com.example.ui.state.DiscoveryFilterState
import com.example.ui.state.PricingFormulaFilter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.UnconfinedTestDispatcher
import kotlinx.coroutines.test.resetMain
import kotlinx.coroutines.test.setMain
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config

/** The Explore filter window's setters (owner, 19 Dec 2026): Clear removes everything; the When and Price rules hold. */
@OptIn(ExperimentalCoroutinesApi::class)
@RunWith(RobolectricTestRunner::class)
@Config(sdk = [34])
class DiscoveryFiltersViewModelTest {
    private lateinit var vm: DiscoveryViewModel

    @Before
    fun setUp() {
        Dispatchers.setMain(UnconfinedTestDispatcher())
        vm = DiscoveryViewModel(hermeticRepository())
    }

    @After
    fun tearDown() {
        Dispatchers.resetMain()
    }

    private val state get() = vm.filterState.value

    @Test
    fun `clear removes every filter and the search`() {
        vm.updateSearchQuery("dental")
        vm.setDate("2027-01-04")
        vm.setTime(ShiftName.MORNING, null, null)
        vm.setPeople(3)
        vm.setFormulaFilter(setOf(PricingFormulaFilter.HOURLY))
        vm.setPriceRange(10f..20f)
        vm.setDivisionTypeFilter(setOf(Level2Type.OFFICE))
        vm.setCategoryFilter(setOf("PRIVATE_OFFICE"))
        vm.toggleVerifiedOnly(true)
        vm.setCountryFilter(setOf("Lebanon"))
        assertEquals(8, state.activeFilterCount)

        vm.resetFilters()
        assertEquals(DiscoveryFilterState(), state)
    }

    @Test
    fun `a time needs a day, and clearing the day clears its time`() {
        vm.setDate("2027-01-04")
        vm.setTime(null, 10, 12)
        assertEquals(10, state.fromHour)
        assertEquals(12, state.toHour)
        vm.setTime(ShiftName.EVENING, 10, 12) // a shift replaces chosen hours
        assertEquals(ShiftName.EVENING, state.shift)
        assertNull(state.fromHour)
        vm.setDate(null)
        assertEquals(DiscoveryFilterState(), state)
    }

    @Test
    fun `chosen hours must end after they start`() {
        vm.setDate("2027-01-04")
        vm.setTime(null, 12, 10)
        assertNull(state.fromHour)
        assertNull(state.toHour)
    }

    @Test
    fun `people stay between any and the top value`() {
        vm.setPeople(-2)
        assertEquals(0, state.people)
        vm.setPeople(MAX_PEOPLE_FILTER + 5)
        assertEquals(MAX_PEOPLE_FILTER, state.people)
    }

    @Test
    fun `a price range is read in one unit and goes when that unit changes`() {
        vm.setPriceRange(10f..20f) // no unit yet: nothing to read it in
        assertNull(state.priceRange)

        vm.setPriceUnit(PricingFormulaFilter.HOURLY)
        vm.setPriceRange(10f..20f)
        assertEquals(10f..20f, state.priceRange)

        // Still among the ways picked: unit and range stay.
        vm.setFormulaFilter(setOf(PricingFormulaFilter.HOURLY, PricingFormulaFilter.SHIFT_BASED))
        assertEquals(PricingFormulaFilter.HOURLY, state.priceUnit)
        assertEquals(10f..20f, state.priceRange)

        // Only shifts now: the hourly unit and its range go.
        vm.setFormulaFilter(setOf(PricingFormulaFilter.SHIFT_BASED))
        assertNull(state.priceUnit)
        assertNull(state.priceRange)

        // One way picked is the unit: a range set in it stays until the way changes.
        vm.setPriceRange(40f..50f)
        assertEquals(40f..50f, state.priceRange)
        vm.setFormulaFilter(setOf(PricingFormulaFilter.MONTHLY))
        assertNull(state.priceRange)

        // A new unit starts with no range.
        vm.setFormulaFilter(emptySet())
        vm.setPriceUnit(PricingFormulaFilter.DAY_BASED)
        vm.setPriceRange(20f..30f)
        vm.setPriceUnit(PricingFormulaFilter.MONTHLY)
        assertNull(state.priceRange)
    }
}
