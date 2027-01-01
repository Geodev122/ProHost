package com.example.ui.util

/**
 * A price as hosts type it (pure; PriceInputTest). The field keeps what is typed, so "1,300" stays "1,300"; [parse] reads it:
 * a comma followed by exactly three digits is a thousands mark (1,300 = 1300), any other comma is the decimal mark (12,5 = 12.5).
 * Arabic and Persian digits and the Arabic marks "٫" and "٬" become the Latin ones, because `toDoubleOrNull` can't read them.
 */
object PriceInput {
    private val GROUPED = Regex("[1-9]\\d*(,\\d{3})+(\\.\\d*)?")

    private fun latin(c: Char): Char = when (c) {
        in '\u0660'..'\u0669' -> '0' + (c - '\u0660')
        in '\u06F0'..'\u06F9' -> '0' + (c - '\u06F0')
        '\u066B' -> '.'
        '\u066C', '\u060C' -> ','
        else -> c
    }

    /** What the price field shows after a key press: Latin digits, one decimal point with at most two digits, commas as typed. */
    fun clean(raw: String): String {
        val out = StringBuilder()
        var dot = -1
        var comma = -1
        for (typed in raw) {
            when (val c = latin(typed)) {
                in '0'..'9' -> {
                    val full = if (dot >= 0) out.length - dot > 2 else comma >= 0 && out.length - comma > 3
                    if (!full) out.append(c)
                }
                '.' -> if (dot < 0) { dot = out.length; out.append(c) }
                ',' -> if (dot < 0 && out.isNotEmpty() && out.last() != ',') { comma = out.length; out.append(c) }
            }
        }
        return out.toString()
    }

    /** The amount of a typed price, or null when it can't be read ("" or "1,2,3"). */
    fun parse(text: String): Double? {
        val t = clean(text)
        val plain = if (GROUPED.matches(t)) t.replace(",", "") else t.replace(',', '.')
        return plain.trimEnd('.').toDoubleOrNull()
    }
}
