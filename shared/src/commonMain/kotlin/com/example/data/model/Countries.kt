package com.example.data.model

/**
 * A country entry used by both the registration form's "Country" dropdown and the
 * WhatsApp phone number field's country-code selector. [flagEmoji] is computed from
 * [isoCode] (ISO 3166-1 alpha-2) via Unicode regional indicator symbols rather than
 * hardcoded per-entry, so adding a country only ever needs its name/ISO code/dial code.
 *
 * This list is a curated, real-world-useful set (not the full ISO 3166 catalog) —
 * Lebanon first since this app's registrations are Lebanon-centric today, then the
 * rest alphabetically. Add more entries here if a registrant's country is missing;
 * nothing else in the app hardcodes this list's size or order.
 */
data class Country(
    val name: String,
    val isoCode: String,
    val dialCode: String
) {
    val flagEmoji: String
        get() = isoCode.uppercase().map { 0x1F1E6 + (it - 'A') }
            .joinToString("") { codePointToString(it) }

    val displayLabel: String get() = "$flagEmoji $name ($dialCode)"
}

val COUNTRIES: List<Country> = listOf(
    Country("Lebanon", "LB", "+961"),
    Country("Afghanistan", "AF", "+93"),
    Country("Algeria", "DZ", "+213"),
    Country("Argentina", "AR", "+54"),
    Country("Armenia", "AM", "+374"),
    Country("Australia", "AU", "+61"),
    Country("Austria", "AT", "+43"),
    Country("Bahrain", "BH", "+973"),
    Country("Bangladesh", "BD", "+880"),
    Country("Belgium", "BE", "+32"),
    Country("Brazil", "BR", "+55"),
    Country("Bulgaria", "BG", "+359"),
    Country("Cameroon", "CM", "+237"),
    Country("Canada", "CA", "+1"),
    Country("Chile", "CL", "+56"),
    Country("China", "CN", "+86"),
    Country("Colombia", "CO", "+57"),
    Country("Croatia", "HR", "+385"),
    Country("Cyprus", "CY", "+357"),
    Country("Czech Republic", "CZ", "+420"),
    Country("Denmark", "DK", "+45"),
    Country("Egypt", "EG", "+20"),
    Country("Ethiopia", "ET", "+251"),
    Country("Finland", "FI", "+358"),
    Country("France", "FR", "+33"),
    Country("Georgia", "GE", "+995"),
    Country("Germany", "DE", "+49"),
    Country("Ghana", "GH", "+233"),
    Country("Greece", "GR", "+30"),
    Country("India", "IN", "+91"),
    Country("Indonesia", "ID", "+62"),
    Country("Iran", "IR", "+98"),
    Country("Iraq", "IQ", "+964"),
    Country("Ireland", "IE", "+353"),
    Country("Israel", "IL", "+972"),
    Country("Italy", "IT", "+39"),
    Country("Ivory Coast", "CI", "+225"),
    Country("Japan", "JP", "+81"),
    Country("Jordan", "JO", "+962"),
    Country("Kenya", "KE", "+254"),
    Country("Kuwait", "KW", "+965"),
    Country("Libya", "LY", "+218"),
    Country("Malaysia", "MY", "+60"),
    Country("Mexico", "MX", "+52"),
    Country("Morocco", "MA", "+212"),
    Country("Netherlands", "NL", "+31"),
    Country("New Zealand", "NZ", "+64"),
    Country("Nigeria", "NG", "+234"),
    Country("Norway", "NO", "+47"),
    Country("Oman", "OM", "+968"),
    Country("Pakistan", "PK", "+92"),
    Country("Palestine", "PS", "+970"),
    Country("Philippines", "PH", "+63"),
    Country("Poland", "PL", "+48"),
    Country("Portugal", "PT", "+351"),
    Country("Qatar", "QA", "+974"),
    Country("Romania", "RO", "+40"),
    Country("Russia", "RU", "+7"),
    Country("Saudi Arabia", "SA", "+966"),
    Country("Senegal", "SN", "+221"),
    Country("Serbia", "RS", "+381"),
    Country("Singapore", "SG", "+65"),
    Country("South Africa", "ZA", "+27"),
    Country("South Korea", "KR", "+82"),
    Country("Spain", "ES", "+34"),
    Country("Sri Lanka", "LK", "+94"),
    Country("Sudan", "SD", "+249"),
    Country("Sweden", "SE", "+46"),
    Country("Switzerland", "CH", "+41"),
    Country("Syria", "SY", "+963"),
    Country("Thailand", "TH", "+66"),
    Country("Tunisia", "TN", "+216"),
    Country("Turkey", "TR", "+90"),
    Country("Uganda", "UG", "+256"),
    Country("Ukraine", "UA", "+380"),
    Country("United Arab Emirates", "AE", "+971"),
    Country("United Kingdom", "GB", "+44"),
    Country("United States", "US", "+1"),
    Country("Venezuela", "VE", "+58"),
    Country("Vietnam", "VN", "+84"),
    Country("Yemen", "YE", "+967")
)

fun findCountryByIsoCode(isoCode: String): Country =
    COUNTRIES.find { it.isoCode.equals(isoCode, ignoreCase = true) } ?: COUNTRIES.first()

/** [AppUser.country] stores the plain country name (e.g. "Lebanon"), not an ISO code. */
fun findCountryByName(name: String): Country =
    COUNTRIES.find { it.name.equals(name, ignoreCase = true) } ?: COUNTRIES.first()

/**
 * Formats a raw user-entered phone number input into a clean E.164 phone string (e.g., "+96170123456").
 * Removes leading zeroes, international prefixes (00 or +), and handles pasting full dial codes. Without "+" or "00" the dial code
 * is taken off only when a whole number is left after it: local numbers that start with the same digits (India 91…, Italy 39…,
 * Syria 963…, Kuwait 965…) keep them.
 */
fun formatToE164(country: Country, input: String): String {
    val digitsOnly = input.filter { it.isDigit() }
    val dialCodeDigits = country.dialCode.filter { it.isDigit() }
    val afterDialCode = digitsOnly.length - dialCodeDigits.length

    val numberWithoutDialCode = when {
        digitsOnly.startsWith("00$dialCodeDigits") -> digitsOnly.removePrefix("00$dialCodeDigits").removePrefix("0")
        digitsOnly.startsWith(dialCodeDigits) && ('+' in input || afterDialCode >= shortestWholeNumber(country)) ->
            digitsOnly.removePrefix(dialCodeDigits).removePrefix("0")
        else -> digitsOnly.removePrefix("0")
    }

    return "${country.dialCode}$numberWithoutDialCode"
}

/** Countries with a two-digit dial code whose own numbers have 8 digits; elsewhere such countries have 9 or more. */
private val EIGHT_DIGIT_COUNTRIES = setOf("DK", "HU", "NO", "NZ", "SG")

/** Fewer digits than this after the dial code can't be a whole number of [country], so those first digits belong to the local one. */
private fun shortestWholeNumber(country: Country): Int = when (country.dialCode.count { it.isDigit() }) {
    1 -> 10
    2 -> if (country.isoCode in EIGHT_DIGIT_COUNTRIES) 8 else 9
    else -> 7
}

/** A phone number in international form: "+" then 8–15 digits (spaces and dashes ignored). */
fun isPlausibleE164(phone: String?): Boolean =
    Regex("\\+\\d{8,15}").matches(phone.orEmpty().filterNot { it == ' ' || it == '-' })

/** Splits a stored "+96170123456" into its country (longest matching dial code) and local number. */
fun splitE164(phone: String?, fallback: Country): Pair<Country, String> {
    val clean = phone.orEmpty().filterNot { it == ' ' || it == '-' }
    if (!clean.startsWith("+")) return fallback to clean.filter { it.isDigit() }
    // Shared dial codes (+1, +7): keep the fallback country when it matches.
    val country = (if (clean.startsWith(fallback.dialCode)) fallback else null)
        ?: COUNTRIES.filter { clean.startsWith(it.dialCode) }.maxByOrNull { it.dialCode.length }
        ?: return fallback to clean.removePrefix("+")
    return country to clean.removePrefix(country.dialCode)
}

/** What `String(Character.toChars(codePoint))` returns on the JVM, in common Kotlin (UTF-16 surrogate pair above the BMP). */
private fun codePointToString(codePoint: Int): String =
    if (codePoint < 0x10000) codePoint.toChar().toString()
    else {
        val offset = codePoint - 0x10000
        charArrayOf((0xD800 + (offset shr 10)).toChar(), (0xDC00 + (offset and 0x3FF)).toChar()).concatToString()
    }
