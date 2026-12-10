package com.example.ui.util

/**
 * A listing's floor (pure; FloorInfoTest). The wizard edits a number from -5 to 30; the listing stores English text ("Floor 2",
 * "Ground floor") so it reads the same whatever language the host used, and the listing page shows it in the reader's language.
 * Older listings may hold free text ("2nd Floor, Suite 204", "الطابق ٢"): it is read for its first number and kept as it is
 * unless the host changes the floor.
 */
object FloorInfo {
    const val LOWEST = -5
    const val HIGHEST = 30
    const val GROUND_EN = "Ground floor"

    private val groundWords = listOf("ground", "أرضي", "ارضي", "الأرضي", "الارضي")
    private val englishStored = Regex("""^Floor (-?\d+)$""")
    private val arabicStored = Regex("""^الطابق (-?\d+)$""")

    /** Arabic-Indic and Eastern Arabic-Indic digits as ASCII digits. */
    private fun asciiDigits(text: String): String = buildString {
        text.forEach { c ->
            append(
                when (c) {
                    in '٠'..'٩' -> '0' + (c - '٠')
                    in '۰'..'۹' -> '0' + (c - '۰')
                    else -> c
                }
            )
        }
    }

    /** The floor number in [text] (its first number; "ground" is 0), or null when there is none in range. */
    fun parse(text: String?): Int? {
        val t = asciiDigits(text?.trim().orEmpty())
        if (t.isEmpty()) return null
        if (groundWords.any { t.contains(it, ignoreCase = true) }) return 0
        val n = Regex("""-?\d+""").find(t)?.value?.toIntOrNull() ?: return null
        return n.takeIf { it in LOWEST..HIGHEST }
    }

    /** The text stored for [floor]. */
    fun stored(floor: Int): String = if (floor == 0) GROUND_EN else "Floor $floor"

    /**
     * [text] for the reader: the standard forms (English or Arabic, as older versions stored them) in the app's language through
     * [ground] and [floorLabel]; any other text unchanged.
     */
    fun display(text: String, ground: String, floorLabel: (Int) -> String): String {
        val t = asciiDigits(text.trim())
        if (t.equals(GROUND_EN, ignoreCase = true) || t == "الطابق الأرضي") return ground
        val n = (englishStored.find(t) ?: arabicStored.find(t))?.groupValues?.get(1)?.toIntOrNull() ?: return text
        return if (n == 0) ground else floorLabel(n)
    }
}
