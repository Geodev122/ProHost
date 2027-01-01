package com.example.ui.util

/**
 * Arabic for the fixed English labels that live in the data layer (enum display names, Play plan badges, shift and
 * day names). Those values are also stored, compared and sent to analytics, so they stay English in the model and are
 * translated only where they're shown: wrap the display site in [localizedLabel]. Unknown text passes through.
 */
private val AR_LABELS: Map<String, String> = mapOf(
    "Accepted & Space Rented" to "مقبول وتم تأجير المساحة",
    "Annual Corporate (12 Months)" to "سنوي للشركات (12 شهرًا)",
    "Beirut" to "بيروت",
    "Bekaa (Zahle/Chtaura)" to "البقاع (زحلة/شتورة)",
    "Cancelled by Professional" to "ألغاه المهني",
    "Center" to "مركز",
    "Medical Center" to "مركز طبي",
    "Co-working Space" to "مساحة عمل مشتركة",
    "Co-working Hub" to "مساحة عمل مشتركة",
    "Conference Room" to "قاعة مؤتمرات",
    "Daily / Per Day" to "يومي / لكل يوم",
    "Day per Week" to "يوم في الأسبوع",
    "Day-Based" to "باليوم",
    "Day-per-Week Basis" to "على أساس يوم في الأسبوع",
    "Declined" to "مرفوض",
    // Reasons stored on a declined request in English: the host gave none, or the server closed it.
    "Declined by space owner" to "رفضه مالك المساحة",
    "The requested dates have passed." to "انقضت التواريخ المطلوبة.",
    "Desk in Shared Area" to "مكتب في منطقة مشتركة",
    "Found an Alternative Space" to "وجد مساحة بديلة",
    "Full Month (Exclusive)" to "شهر كامل (حصري)",
    "Gym" to "نادٍ رياضي",
    "Half-Day / Hourly Slot" to "نصف يوم / فترة بالساعة",
    "Hourly Slot" to "فترة بالساعة",
    "Hourly" to "بالساعة",
    "IT, Tech & Presentation" to "تقنية المعلومات والعرض",
    "Keep old price" to "إبقاء السعر القديم",
    "Monthly Subscription" to "اشتراك شهري",
    "Monthly" to "شهري",
    "ProHost Premium · Monthly" to "ProHost Premium · شهري", "ProHost Premium · Yearly" to "ProHost Premium · سنوي",
    "Pro Host (granted)" to "Pro Host (ممنوح)", "Pro Host 1 listing (granted)" to "Pro Host إعلان واحد (ممنوح)", "Granted" to "ممنوح", "Premium" to "Premium",
    "ADMIN" to "مشرف", "HOST" to "مضيف", "SPECIALIST" to "أخصائي",
    "Yearly" to "سنوي",
    "Morning" to "صباحية",
    "Afternoon" to "بعد الظهر",
    "Evening" to "مسائية",
    "Night" to "ليلية",
    "Morning shift" to "المناوبة الصباحية", "Afternoon shift" to "مناوبة بعد الظهر", "Evening shift" to "المناوبة المسائية",
    "Night shift" to "المناوبة الليلية", "Days" to "الأيام",
    "Mid" to "منتصف اليوم",
    "Mount Lebanon" to "جبل لبنان",
    "Mutual Agreement Between Parties" to "اتفاق متبادل بين الطرفين",
    "Nabatieh" to "النبطية",
    "Next term" to "الفترة التالية",
    "North Lebanon (Tripoli/Batroun)" to "لبنان الشمالي (طرابلس/البترون)",
    "Office Amenities" to "مرافق المكتب",
    "Office" to "مكتب",
    "Other" to "أخرى",
    "Pending Owner Approval" to "بانتظار موافقة المالك",
    "Pending" to "قيد الانتظار",
    "Accepted" to "مقبول",
    "Rejected" to "مرفوض",
    "Cancelled" to "ملغى",
    "Per-Hour" to "بالساعة",
    "Per attendee" to "لكل شخص",
    "Polyclinic" to "عيادة متعددة الاختصاصات",
    "Practice Relocation or Closure" to "نقل العيادة أو إغلاقها",
    "Private Office" to "مكتب خاص",
    "Pro Host" to "مضيف محترف",
    "Property Condition Issue" to "مشكلة في حالة العقار",
    "Quarterly Pass (3 Months)" to "اشتراك فصلي (3 أشهر)",
    "Room" to "غرفة",
    "Schedule / Availability Conflict" to "تعارض في المواعيد / التوفّر",
    "Semester (6 Months)" to "نصف سنوي (6 أشهر)",
    "Shift / Time-Slot Basis" to "على أساس المناوبة / الفترة",
    "Shift Basis" to "على أساس المناوبة",
    "Shift-Based" to "بالمناوبة",
    "Shift-based" to "بالمناوبة",
    "South Lebanon (Sidon/Tyre)" to "لبنان الجنوبي (صيدا/صور)",
    "Specialist" to "أخصائي",
    "Specialized Tools & Equipment" to "أدوات ومعدات متخصصة",
    "Sports Area" to "منطقة رياضية",
    "Storage" to "مخزن",
    "Studio" to "استوديو",
    "Super Administrator" to "المدير العام",
    "Theater / Training Room" to "مسرح / قاعة تدريب",
    "Training Room" to "قاعة تدريب",
    "Update now" to "التحديث الآن",
    "Workspace & Furniture" to "مساحة العمل والأثاث",
    "Whole space" to "المساحة كاملة",
    "Per person" to "لكل شخص",
    "Monthly rent" to "الإيجار الشهري",
    "Shifts" to "المناوبات",
    "/hr" to "/ساعة", "/shift" to "/مناوبة", "/day" to "/يوم", "/mo" to "/شهر", "/person" to "/شخص",
    "Mon" to "الإثنين", "Tue" to "الثلاثاء", "Wed" to "الأربعاء", "Thu" to "الخميس",
    "Fri" to "الجمعة", "Sat" to "السبت", "Sun" to "الأحد",
    "Monday" to "الإثنين", "Tuesday" to "الثلاثاء", "Wednesday" to "الأربعاء", "Thursday" to "الخميس",
    "Friday" to "الجمعة", "Saturday" to "السبت", "Sunday" to "الأحد",
    // Tab and page titles (`AppNavTab.title` / `shortLabel`; owner, 19 Dec 2026). "ProHost Premium" is the brand and stays;
    // the admin tabs stay English like every admin tool.
    "Explore" to "استكشف", "Saved" to "المحفوظة", "My Rentals" to "إيجاراتي", "Rentals" to "إيجاراتي", "Profile" to "حسابي",
    "My Listings" to "إعلاناتي", "Listings" to "إعلاناتي", "Renting Requests" to "طلبات الإيجار", "Requests" to "الطلبات",
    "Renting Progress" to "متابعة الإيجار", "Progress" to "المتابعة", "Financials" to "الماليّات"
)

/**
 * The app's language code ("ar", "en"…). Set by the platform at start-up (Android: `ProHostApplication`, from the app's resources;
 * "" until then, which reads as English exactly as before the move to `:shared`).
 */
object AppLanguage {
    var current: () -> String = { "" }
}

private fun isArabic(): Boolean = AppLanguage.current() == "ar"

/** The label in the app language (Arabic when the app runs in Arabic), else unchanged. */
fun localizedLabel(english: String): String = if (isArabic()) AR_LABELS[english] ?: english else english

/** "08:00 - 20:00" wrapped in a left-to-right isolate, so a time range never reads backwards inside Arabic text. */
fun timeRange(from: Any?, to: Any?, separator: String = " - "): String = "⁦$from$separator$to⁩"
