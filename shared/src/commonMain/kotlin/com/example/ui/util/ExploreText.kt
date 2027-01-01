package com.example.ui.util

import com.example.data.model.COUNTRIES
import com.example.data.model.SpaceListing

/**
 * The words Explore compares: country names and the search text (pure). Hosts can type a listing's country, in any language, and
 * people search in Arabic or English whatever language the app runs in.
 */
object ExploreText {
    /** Names a listing may hold for a country besides [COUNTRIES]' own, lower case. */
    private val COUNTRY_ALIASES: Map<String, String> = mapOf(
        "لبنان" to "LB", "liban" to "LB", "سوريا" to "SY", "سورية" to "SY", "الاردن" to "JO", "العراق" to "IQ", "فلسطين" to "PS",
        "مصر" to "EG", "السعودية" to "SA", "المملكة العربية السعودية" to "SA", "ksa" to "SA",
        "الامارات" to "AE", "الامارات العربية المتحدة" to "AE", "uae" to "AE", "قطر" to "QA", "الكويت" to "KW", "البحرين" to "BH",
        "عمان" to "OM", "سلطنة عمان" to "OM", "اليمن" to "YE", "ليبيا" to "LY", "تونس" to "TN", "الجزائر" to "DZ", "المغرب" to "MA",
        "السودان" to "SD", "تركيا" to "TR", "türkiye" to "TR", "قبرص" to "CY", "فرنسا" to "FR", "czechia" to "CZ",
        "côte d'ivoire" to "CI", "côte d’ivoire" to "CI", "usa" to "US", "united states of america" to "US", "uk" to "GB"
    ).mapKeys { fold(it.key) }

    private val BY_NAME: Map<String, String> =
        COUNTRIES.associate { fold(it.name) to it.name } + COUNTRIES.associate { fold(it.isoCode) to it.name } +
            COUNTRY_ALIASES.mapValues { (_, iso) -> COUNTRIES.first { it.isoCode == iso }.name }

    /**
     * The one name a country is filtered under, in English: "لبنان", "lebanon " and a blank country (listings saved before the
     * field existed, all in Lebanon) are "Lebanon". A country the app doesn't know stays as typed.
     */
    fun country(stored: String): String {
        val name = stored.trim().ifBlank { ListingLocation.DEFAULT_COUNTRY }
        BY_NAME[fold(name)]?.let { return it }
        return COUNTRIES.firstOrNull { fold(LocaleNames.country(it.isoCode)) == fold(name) }?.name ?: name
    }

    /** Every name a search may use for [country] (as [country] returns it). */
    private fun countryNames(country: String): List<String> =
        BY_NAME.filter { (known, name) -> name == country && known.length > 2 }.keys.toList() + country + ListingLocation.countryLabel(country)

    /** Lower case, with the Arabic spellings people mix read as one (أ إ آ ا, ة ه, ى ي) and no vowel marks or stretching. */
    fun fold(text: String): String = buildString(text.length) {
        for (c in text.lowercase()) when (c) {
            'أ', 'إ', 'آ', 'ٱ' -> append('ا')
            'ة' -> append('ه')
            'ى' -> append('ي')
            'ـ', in '\u064B'..'\u0652', '\u0670' -> Unit
            else -> append(c)
        }
    }

    fun tokens(query: String): List<String> = fold(query).split(Regex("\\s+")).filter { it.isNotBlank() }

    /** Everything a search token may match in [space]; fixed labels count in English and in the app language. */
    fun of(space: SpaceListing): String = fold(buildList {
        fun label(english: String) { add(english); add(localizedLabel(english)) }
        add(space.title); add(space.description); add(space.district); add(space.city); add(space.cityEn); add(space.streetAddress)
        label(space.governorate.displayName); label(space.spaceType.displayName)
        addAll(countryNames(country(space.country)))
        space.spaceCategoryName?.let { add(it) }
        addAll(space.complementarySpecialties)
        addAll(space.essentialFacilities)
        space.equipment.forEach { add(it.name) }
        space.subdivisions.forEach { sub ->
            add(sub.name); label(sub.type.displayName); addAll(sub.hashtags); addAll(sub.amenities)
            label(sub.pricing.strategyType.displayName)
            if (AttendeePricing.isPerAttendee(sub)) add(sharedText("per_attendee_per_person"))
        }
        label(space.pricing.strategyType.displayName)
    }.joinToString(" "))
}
