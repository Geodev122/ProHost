package com.example.ui.util

import com.example.data.billing.PlayOfferText

/**
 * The plan terms [PlayOfferText] builds from the store's phases ("month", "first 3 months", "$4.49 / month for 1 month, then …"),
 * in the app language. English reads exactly as [PlayOfferText] writes it; Arabic follows its own number forms.
 */
object PlanTerms {
    /** "month" / "شهر"; "3 months" / "3 أشهر". */
    fun period(english: String): String = parse(english)?.let { (n, unit) -> if (n == 1) sharedText("plan_unit_$unit") else count(n, unit) } ?: english

    /** "first month" / "أول شهر"; "first 3 months" / "أول 3 أشهر"; without "first": a length, "1 month" / "شهر واحد". */
    fun span(english: String): String {
        val first = english.startsWith("first ")
        val (n, unit) = parse(english.removePrefix("first ")) ?: return english
        return when {
            !first -> count(n, unit)
            else -> sharedText("plan_first_x", if (n == 1) sharedText("plan_unit_$unit") else count(n, unit))
        }
    }

    fun headline(english: String): String = if (english == "Free") sharedText("plan_free") else price(english)

    /** "≈ $3.33 / month" / "≈ $3.33 / شهر". */
    fun perMonth(english: String): String =
        sharedText("plan_about_x_month", price(english.removePrefix("≈ ").removeSuffix(" / month")))

    /** The full terms: "$4.49 / month for 1 month, then $8.99 / month". */
    fun describe(phases: List<PlayOfferText.Phase>): String? {
        val recurring = phases.lastOrNull() ?: return null
        fun rate(p: PlayOfferText.Phase) = sharedText("plan_x_per_x", price(p.formatted), period(PlayOfferText.per(p.period)))
        val intro = phases.dropLast(1).map { p ->
            val length = span(PlayOfferText.duration(p.period, p.cycles))
            if (p.micros == 0L) sharedText("plan_free_for_x", length) else sharedText("plan_x_for_x", rate(p), length)
        }
        return if (intro.isEmpty()) rate(recurring)
        else sharedText("plan_x_then_x", intro.joinToString(sharedText("plan_list_separator")), rate(recurring))
    }

    /** Keeps "$8.99" in reading order inside a right-to-left sentence. */
    fun price(text: String): String = if (AppLanguage.current() == "ar") "\u2066$text\u2069" else text

    private fun count(n: Int, unit: String): String = sharedPlural("plan_n_${unit}s", n, n)

    private fun parse(english: String): Pair<Int, String>? {
        val m = Regex("(?:(\\d+) )?(day|week|month|year)s?").matchEntire(english) ?: return null
        return (m.groupValues[1].toIntOrNull() ?: 1) to m.groupValues[2]
    }
}
