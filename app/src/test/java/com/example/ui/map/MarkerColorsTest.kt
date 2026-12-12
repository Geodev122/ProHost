package com.example.ui.map

import com.example.data.model.Level2Type
import com.example.data.model.SpaceType
import com.example.data.repository.createDefaultSchema
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Marker design F (owner, 30 Nov 2026): one colour per space type, rings by room type, cluster rings by share. */
class MarkerColorsTest {
    @Test fun everyDefaultSpaceTypeHasItsOwnColour() {
        val ids = createDefaultSchema().spaceTypes.map { it.id }
        assertEquals(16, ids.size)
        val colours = ids.map { MarkerColors.spaceTypeColor(it, SpaceType.PRIVATE_OFFICE, null) }
        assertEquals(ids.size, colours.toSet().size)
        assertTrue(ids.all { it in MarkerColors.SPACE_TYPES })
    }

    @Test fun adminColourWins() {
        assertEquals(0xFF123456.toInt(), MarkerColors.spaceTypeColor("ST-03", SpaceType.POLYCLINIC, 0xFF123456.toInt()))
    }

    @Test fun legacyAndUnknownCategories() {
        assertEquals(MarkerColors.SPACE_TYPES["ST-03"], MarkerColors.spaceTypeColor(null, SpaceType.POLYCLINIC, null))
        assertEquals(MarkerColors.SPACE_TYPES["ST-04"], MarkerColors.spaceTypeColor("  ", SpaceType.COWORKING_SPACE, null))
        val added = MarkerColors.spaceTypeColor("SCH-SPA-abc123", SpaceType.PRIVATE_OFFICE, null)
        assertTrue(added in MarkerColors.SPACE_TYPES.values)
        assertEquals(added, MarkerColors.spaceTypeColor("SCH-SPA-abc123", SpaceType.CENTER, null))
    }

    @Test fun ringFollowsRoomsInOrderWithoutRepeatsAndCaps() {
        val type = 0xFF000001.toInt()
        assertEquals(listOf(type), MarkerColors.ringFor(emptyList(), type))
        val rooms = listOf(Level2Type.OFFICE, Level2Type.CONFERENCE_ROOM, Level2Type.OFFICE, Level2Type.TRAINING_ROOM,
            Level2Type.THEATER_TRAINING, Level2Type.STUDIO, Level2Type.GYM, Level2Type.STORAGE)
        val ring = MarkerColors.ringFor(rooms, type)
        assertEquals(
            listOf(Level2Type.OFFICE, Level2Type.CONFERENCE_ROOM, Level2Type.TRAINING_ROOM, Level2Type.STUDIO).map(MarkerColors::roomColor),
            ring
        )
        assertEquals(MarkerColors.roomColor(Level2Type.TRAINING_ROOM), MarkerColors.roomColor(Level2Type.THEATER_TRAINING))
    }

    @Test fun clusterRingSharesTwelveSlots() {
        assertEquals(emptyList<Int>(), MarkerColors.clusterRing(emptyList()))
        val a = 1; val b = 2; val c = 3
        val ring = MarkerColors.clusterRing(listOf(a, a, a, b, c, a, b, a, a))
        assertEquals(MarkerColors.CLUSTER_SLOTS, ring.size)
        assertEquals(listOf(a, b, c), ring.distinct())
        assertTrue(ring.count { it == a } > ring.count { it == b })
        assertTrue(ring.count { it == c } >= 1)
        val many = (1..20).toList()
        assertEquals(MarkerColors.CLUSTER_SLOTS, MarkerColors.clusterRing(many).size)
        assertEquals(MarkerColors.clusterRing(listOf(b, a, a)), MarkerColors.clusterRing(listOf(a, b, a)))
    }
}
