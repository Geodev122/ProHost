package com.example.ui.util

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FloorInfoTest {
    private fun shown(text: String) = FloorInfo.display(text, "الطابق الأرضي") { "الطابق $it" }

    @Test
    fun readsTheFloorNumber() {
        assertEquals(2, FloorInfo.parse("Floor 2"))
        assertEquals(2, FloorInfo.parse("2nd Floor, Suite 204"))
        assertEquals(-1, FloorInfo.parse("Floor -1"))
        assertEquals(3, FloorInfo.parse("الطابق ٣"))
        assertEquals(4, FloorInfo.parse("الطابق ۴"))
        assertEquals(0, FloorInfo.parse("Ground Floor"))
        assertEquals(0, FloorInfo.parse("الطابق الأرضي"))
    }

    @Test
    fun nothingInRangeReadsAsNoFloor() {
        assertNull(FloorInfo.parse(null))
        assertNull(FloorInfo.parse(""))
        assertNull(FloorInfo.parse("Penthouse"))
        assertNull(FloorInfo.parse("Floor 204"))
        assertNull(FloorInfo.parse("Floor -9"))
    }

    @Test
    fun storesEnglish() {
        assertEquals("Ground floor", FloorInfo.stored(0))
        assertEquals("Floor 5", FloorInfo.stored(5))
        assertEquals("Floor -2", FloorInfo.stored(-2))
        for (n in FloorInfo.LOWEST..FloorInfo.HIGHEST) assertEquals(n, FloorInfo.parse(FloorInfo.stored(n)))
    }

    @Test
    fun showsStandardFormsInTheReadersLanguage() {
        assertEquals("الطابق 5", shown("Floor 5"))
        assertEquals("الطابق الأرضي", shown("Ground floor"))
        assertEquals("الطابق 3", shown("الطابق ٣"))
        assertEquals("الطابق الأرضي", shown("Floor 0"))
        // Anything else is the host's own text, shown as it is.
        assertEquals("2nd Floor, Suite 204", shown("2nd Floor, Suite 204"))
        assertEquals("Floor 2", FloorInfo.display("Floor 2", "Ground floor") { "Floor $it" })
    }
}
