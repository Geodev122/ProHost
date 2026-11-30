package com.example.ui.map

import com.example.data.model.Level2Type
import com.example.data.model.SpaceType

/**
 * Map marker colours for design F "Rooms ring" (owner, 30 Nov 2026): the centre carries the listing's space-type colour and icon,
 * the ring is split by the room (division) types inside the listing, and a cluster's ring is split by the space types it holds.
 * The cards under the map colour their room badge with [roomColor], so the ring and the card match.
 */
object MarkerColors {
    /** One colour per default space type (schema ids), in families: work blues, medical greens and teals, hospitality and
     *  events violet and coral, education gold, wellness and sport pink and lime. */
    val SPACE_TYPES: Map<String, Int> = linkedMapOf(
        "ST-01" to 0xFF2B5A8C.toInt(), // Private Office
        "ST-02" to 0xFF1F6F5C.toInt(), // Center
        "ST-03" to 0xFF119C9A.toInt(), // Polyclinic
        "ST-04" to 0xFFE0961A.toInt(), // Co-working Space
        "ST-05" to 0xFF4A4FC2.toInt(), // Executive Boardroom
        "ST-06" to 0xFF7B55C4.toInt(), // Consultation Suite
        "ST-07" to 0xFF9B3FA8.toInt(), // Hotel & Serviced Apartments
        "ST-08" to 0xFFC62F35.toInt(), // Hospital / Medical Center
        "ST-09" to 0xFFB88700.toInt(), // School / Academy
        "ST-10" to 0xFF1E7DB8.toInt(), // Corporate Campus / Institution
        "ST-11" to 0xFFEE6136.toInt(), // Event Venue / Banquet Hall
        "ST-12" to 0xFF5A9A1B.toInt(), // Sports Complex
        "ST-13" to 0xFFD23F88.toInt(), // Beauty / Wellness Center
        "ST-14" to 0xFF33A04B.toInt(), // Pharmacy / Diagnostic Lab
        "ST-15" to 0xFF4A5568.toInt(), // Legal & Professional Office
        "ST-16" to 0xFF8A6A35.toInt(), // Hybrid Work Hub
    )
    private val ORDERED = SPACE_TYPES.values.toList()

    /** The most room types one pin's ring shows. */
    const val MAX_RING = 4

    /** Slots a cluster's ring is divided into (shares are rounded to twelfths, so equal clusters share one cached image). */
    const val CLUSTER_SLOTS = 12

    /** Schema id of a legacy listing saved before space categories existed. */
    fun legacyCategoryId(type: SpaceType): String = when (type) {
        SpaceType.PRIVATE_OFFICE -> "ST-01"
        SpaceType.CENTER -> "ST-02"
        SpaceType.POLYCLINIC -> "ST-03"
        SpaceType.COWORKING_SPACE -> "ST-04"
    }

    /** The space type's colour: the admin's Schema colour when set, else the table, else a stable pick from the table for a
     *  category an admin added later. */
    fun spaceTypeColor(categoryId: String?, spaceType: SpaceType, adminArgb: Int?): Int {
        if (adminArgb != null) return adminArgb
        val id = categoryId?.takeIf { it.isNotBlank() } ?: legacyCategoryId(spaceType)
        return SPACE_TYPES[id] ?: ORDERED[(id.hashCode() and Int.MAX_VALUE) % ORDERED.size]
    }

    fun roomColor(type: Level2Type): Int = when (type) {
        Level2Type.OFFICE -> 0xFF2B5A8C.toInt()
        Level2Type.CONFERENCE_ROOM -> 0xFF4A4FC2.toInt()
        Level2Type.ROOMS -> 0xFF119C9A.toInt()
        Level2Type.DESK_IN_SHARED_AREA -> 0xFFE0961A.toInt()
        Level2Type.THEATER_TRAINING, Level2Type.TRAINING_ROOM -> 0xFFEE6136.toInt()
        Level2Type.STUDIO -> 0xFFD23F88.toInt()
        Level2Type.GYM, Level2Type.SPORTS_AREA -> 0xFF5A9A1B.toInt()
        Level2Type.STORAGE -> 0xFF4A5568.toInt()
    }

    /** A pin's ring: the distinct room colours in the order the rooms are listed (at most [MAX_RING]); a whole place without
     *  rooms shows its own type colour. */
    fun ringFor(rooms: List<Level2Type>, typeColor: Int): List<Int> =
        rooms.map(::roomColor).distinct().take(MAX_RING).ifEmpty { listOf(typeColor) }

    /** A cluster's ring: [CLUSTER_SLOTS] slots shared by how many listings of each colour it holds, largest share first (ties keep
     *  first appearance); every colour shown gets at least one slot. Empty in, empty out. */
    fun clusterRing(colors: List<Int>): List<Int> {
        if (colors.isEmpty()) return emptyList()
        val counts = LinkedHashMap<Int, Int>()
        colors.forEach { counts[it] = (counts[it] ?: 0) + 1 }
        val top = counts.entries.sortedByDescending { it.value }.take(CLUSTER_SLOTS)
        val total = top.sumOf { it.value }
        val alloc = top.map { maxOf(1, it.value * CLUSTER_SLOTS / total) }.toMutableList()
        while (alloc.sum() > CLUSTER_SLOTS) {
            val i = alloc.indices.filter { alloc[it] > 1 }.maxBy { alloc[it] }
            alloc[i]--
        }
        while (alloc.sum() < CLUSTER_SLOTS) {
            val i = alloc.indices.maxBy { top[it].value.toDouble() * CLUSTER_SLOTS / total - alloc[it] }
            alloc[i]++
        }
        return top.flatMapIndexed { i, e -> List(alloc[i]) { e.key } }
    }
}
