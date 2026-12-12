/**
 * The research agent's "signal packs": who ProHost wants to list (the supply side) and how each kind of lister shows
 * up on Instagram, Facebook and the web. Words are written once in English, French, Franco-Arabic and Arabic and matched
 * through `text.ts` (`norm`), so "عيادة للإيجار", "3iyede lal ijar" and "Clinic for RENT!" all hit.
 *
 * Owner-approved segments (Dec 2026): 1–10, 14, 15 are targets; 11, 12, 13, 16 are low priority. Lebanon only.
 */

/** The ProHost Premium Leads sheet's Segment dropdown, exactly. */
export const SHEET_SEGMENTS = [
  "Property Managers", "Real Estate Agencies", "Hospitality Companies", "Coworking and Business Centers",
  "Clinics and Medical Centers", "Training Centers and Studios", "Other",
] as const;
export type SheetSegment = typeof SHEET_SEGMENTS[number];

export type Priority = "target" | "low";

export interface Segment {
  id: number;
  key: string;
  /** Fine label, written at the start of the sheet's Notes cell ("[Private clinic] …"). */
  label: string;
  sheetSegment: SheetSegment;
  priority: Priority;
  /** The account IS such a place or person (profile name, bio, page category). */
  identity: string[];
  /** Phrases that say this kind of lister has a room/space to rent out now. */
  offers: string[];
  /** Instagram hashtags (without #) for hashtag search. */
  hashtags: string[];
  /** Facebook Pages search terms; the planner adds a city. */
  pageQueries: string[];
  /** Web search templates; {city} / {city_ar} are filled by the planner. */
  webQueries: string[];
}

export const SEGMENTS: Segment[] = [
  {
    id: 1, key: "private_clinic", label: "Private clinic", sheetSegment: "Clinics and Medical Centers", priority: "target",
    identity: ["dr", "dr.", "doctor", "dentist", "dental", "dental clinic", "dental care", "orthodontist", "orthodontics", "dermatologist",
      "gynecologist", "pediatrician", "cardiologist", "ophthalmologist", "urologist", "clinic", "medical clinic", "md",
      "عياده", "عيادة الدكتور", "طبيب", "طبيبه", "دكتور", "دكتوره", "طب اسنان", "اسنان", "cabinet medical", "cabinet dentaire", "docteur",
      "3iyede", "3iyade"],
    offers: ["clinic for rent", "clinics for rent", "clinic available", "clinic available for rent", "clinic for rent per day",
      "clinic per day", "clinic by the day", "clinic per shift", "clinic sharing", "clinic share", "dental clinic for rent",
      "dental chair for rent", "dental unit for rent", "clinic days available", "clinic available on", "rent a clinic",
      "عياده للايجار", "عيادات للايجار", "عياده للمشاركه", "عياده بالايام", "عياده باليوم", "ايجار عياده", "تاجير عياده",
      "3iyede lal ijar", "3iyade lal ijar", "3iyede lal ajar", "cabinet a louer", "cabinet medical a louer", "cabinet a la journee",
      "cabinet a partager"],
    hashtags: ["clinicforrent", "clinicforrentlebanon", "dentalclinicforrent", "عيادة_للايجار", "clinicforrentbeirut"],
    pageQueries: ["dental clinic", "clinic", "عيادة"],
    webQueries: [
      `site:instagram.com "clinic for rent" {city}`,
      `"clinic for rent" "per day" {city} Lebanon`,
      `"عيادة للإيجار" {city_ar}`,
      `site:facebook.com "clinic for rent" {city} Lebanon`,
      `"dental clinic for rent" {city} Lebanon`,
    ],
  },
  {
    id: 2, key: "medical_center", label: "Medical center", sheetSegment: "Clinics and Medical Centers", priority: "target",
    identity: ["medical center", "medical centre", "polyclinic", "poly clinic", "medical clinics", "health center", "health centre",
      "healthcare center", "medical group", "medical complex", "diagnostic center", "مركز طبي", "مركز الطبي", "مجمع طبي",
      "مستوصف", "عيادات", "polyclinique", "centre medical"],
    offers: ["clinics available for doctors", "rooms available for doctors", "rooms for rent for doctors", "clinics for rent for doctors",
      "we welcome doctors", "we welcome specialists", "join our medical center", "join our medical centre", "join our polyclinic",
      "clinic rooms available", "consultation room for rent", "consultation rooms for rent", "examination room for rent",
      "عيادات للايجار ضمن مركز طبي", "نرحب بالاطباء", "عيادات متاحه للاطباء", "غرف للاطباء", "cabinets disponibles pour medecins"],
    hashtags: ["medicalcenterlebanon", "polycliniclebanon"],
    pageQueries: ["medical center", "polyclinic", "مركز طبي"],
    webQueries: [
      `"medical center" {city} Lebanon "clinics for rent"`,
      `"polyclinic" {city} Lebanon rooms for doctors`,
      `"مركز طبي" {city_ar} "عيادات للإيجار"`,
    ],
  },
  {
    id: 3, key: "practitioner", label: "Independent practitioner", sheetSegment: "Clinics and Medical Centers", priority: "target",
    identity: ["psychologist", "psychotherapist", "psychotherapy", "therapist", "counselor", "counsellor", "counseling", "counselling",
      "speech therapist", "speech therapy", "speech and language", "orthophonist", "orthophoniste", "dietitian", "dietician",
      "nutritionist", "nutrition", "physiotherapist", "physiotherapy", "physio", "physical therapist", "occupational therapist",
      "occupational therapy", "psychomotor", "psychomotricienne", "psychomotricien", "life coach", "coach", "osteopath", "chiropractor",
      "acupuncture", "hypnotherapist", "family therapist", "mental health",
      "اخصائي", "اخصائيه", "معالج", "معالجه", "معالج نفسي", "معالجه نفسيه", "نفسي", "تقويم نطق", "تقويم النطق", "نطق", "تغذيه",
      "اخصائيه تغذيه", "علاج فيزيائي", "علاج طبيعي", "psychologue", "dieteticienne", "dieteticien", "kinesitherapeute", "kine"],
    offers: ["therapy room for rent", "therapy rooms for rent", "therapy room available", "room for rent for therapists",
      "room for therapists", "rooms for therapists", "room available hourly", "rooms available hourly", "therapy room by the hour",
      "therapy room hourly", "office available for therapists", "consultation room for rent", "my office is available",
      "my clinic is available", "counseling room for rent", "treatment room for rent", "room for rent for psychologists",
      "غرفه للايجار بالساعه", "غرفه علاج للايجار", "غرفه للمعالجين", "غرفه للاخصائيين", "cabinet a partager", "salle de consultation a louer",
      "ghorfe lal ijar"],
    hashtags: ["therapyroomforrent", "psychologistlebanon", "speechtherapylebanon", "therapistlebanon"],
    pageQueries: ["psychologist", "speech therapy", "physiotherapy"],
    webQueries: [
      `"therapy room for rent" {city} Lebanon`,
      `"room for rent" therapists {city} Lebanon hourly`,
      `site:instagram.com psychologist {city} "room for rent"`,
      `"غرفة للإيجار" معالج {city_ar}`,
    ],
  },
  {
    id: 4, key: "therapy_center", label: "Therapy or rehab center", sheetSegment: "Clinics and Medical Centers", priority: "target",
    identity: ["therapy center", "therapy centre", "therapy centers", "rehab", "rehabilitation", "rehabilitation center", "wellness center",
      "wellness centre", "special needs", "autism center", "autism centre", "physiotherapy center", "physiotherapy centre",
      "speech therapy center", "child development center", "counseling center", "counselling centre", "psychology center",
      "مركز علاج", "مركز العلاج", "مركز تاهيل", "تاهيل", "مركز علاج فيزيائي", "مركز نطق", "ذوي الاحتياجات الخاصه", "مركز التوحد",
      "centre de reeducation", "reeducation"],
    offers: ["room rental for therapists", "rooms for rent for therapists", "hourly therapy rooms", "therapy rooms available",
      "join our team of therapists", "rooms available for specialists", "rent a room in our center", "rent a room in our centre",
      "غرف للايجار للمعالجين", "غرف متاحه للاخصائيين"],
    hashtags: ["therapycenterlebanon", "rehabcenterlebanon"],
    pageQueries: ["therapy center", "rehabilitation center", "مركز تأهيل"],
    webQueries: [
      `"therapy center" {city} Lebanon rooms for rent`,
      `"مركز علاج" {city_ar} غرف للإيجار`,
    ],
  },
  {
    id: 5, key: "beauty_center", label: "Beauty or aesthetic center", sheetSegment: "Clinics and Medical Centers", priority: "target",
    identity: ["beauty center", "beauty centre", "beauty salon", "beauty lounge", "salon", "spa", "laser center", "laser clinic",
      "aesthetic", "aesthetics", "aesthetic clinic", "derma", "dermatology clinic", "skin care clinic", "skincare clinic", "nail salon",
      "nails", "lash", "lashes", "brows", "hair salon", "barbershop", "barber",
      "تجميل", "مركز تجميل", "صالون", "ليزر", "اظافر", "institut de beaute", "esthetique"],
    offers: ["room for rent inside our salon", "room for rent in our salon", "room for rent in our center", "chair rental",
      "chair for rent", "chairs for rent", "station for rent", "booth rental", "space for a dermatologist", "room available in our salon",
      "space for nail artist", "room for an aesthetician", "غرفه للايجار ضمن مركز تجميل", "غرفه للايجار ضمن صالون", "كرسي للايجار"],
    hashtags: ["beautycenterlebanon", "salonchairrental"],
    pageQueries: ["beauty center", "laser clinic"],
    webQueries: [
      `"room for rent" "beauty center" {city} Lebanon`,
      `"chair rental" salon {city} Lebanon`,
    ],
  },
  {
    id: 6, key: "coworking", label: "Coworking or business center", sheetSegment: "Coworking and Business Centers", priority: "target",
    identity: ["coworking", "co-working", "co working", "cowork", "coworking space", "business center", "business centre",
      "shared office", "shared offices", "serviced office", "serviced offices", "virtual office", "hot desk", "hotdesk", "workspace",
      "work space", "meeting rooms", "boardroom", "مساحه عمل", "مساحات عمل", "مكاتب مشتركه", "مركز اعمال", "مركز الاعمال",
      "espace de coworking", "bureau partage", "centre d affaires"],
    offers: ["meeting room by the hour", "meeting room for rent", "meeting rooms for rent", "meeting room hourly", "private office available",
      "private offices available", "day pass", "hot desk", "dedicated desk", "office for rent", "book a meeting room", "book our meeting room",
      "training room for rent", "قاعه اجتماعات للايجار", "مكتب خاص للايجار", "salle de reunion a louer"],
    hashtags: ["coworkingbeirut", "coworkinglebanon", "meetingroombeirut", "coworkingspacebeirut"],
    pageQueries: ["coworking space", "business center", "meeting room"],
    webQueries: [
      `coworking space {city} Lebanon meeting room by the hour`,
      `site:instagram.com coworking {city} Lebanon`,
      `"business center" {city} Lebanon private office`,
      `"مساحة عمل مشتركة" {city_ar}`,
    ],
  },
  {
    id: 7, key: "spare_office", label: "Spare office in a company", sheetSegment: "Other", priority: "target",
    identity: ["law firm", "lawyers", "attorney", "attorneys", "legal consultants", "accounting firm", "accountants", "audit",
      "consulting", "consultancy", "consultants", "architects", "architecture", "engineering office", "engineering firm", "engineers",
      "marketing agency", "digital agency", "advertising agency", "insurance", "software company", "design studio",
      "محامي", "محاماه", "مكتب محاماه", "محاسبه", "مكتب محاسبه", "تدقيق", "استشارات", "مكتب هندسي", "هندسه",
      "cabinet d avocats", "avocat", "expert comptable", "bureau d etudes"],
    offers: ["office to share", "office sharing", "office share", "room inside our office", "room in our office", "room within our office",
      "spare room", "spare office", "office space to share", "desk available in our office", "furnished office", "offices to share",
      "مكتب للمشاركه", "مكتب مفروش", "غرفه ضمن مكتب", "غرفه في مكتب", "غرفه داخل مكتب", "مكتب مفروش للايجار", "bureau a partager"],
    hashtags: ["officeforrentbeirut", "مكتب_للايجار"],
    pageQueries: ["law firm", "accounting firm"],
    webQueries: [
      `"office sharing" {city} Lebanon`,
      `"room in our office" for rent {city} Lebanon`,
      `"مكتب للمشاركة" {city_ar}`,
      `site:linkedin.com "office space" share {city} Lebanon`,
    ],
  },
  {
    id: 8, key: "hotel", label: "Hotel with meeting rooms", sheetSegment: "Hospitality Companies", priority: "target",
    identity: ["hotel", "hotels", "resort", "suites", "boutique hotel", "inn", "فندق", "منتجع", "hotel & spa"],
    offers: ["meetings & events", "meetings and events", "meeting room", "meeting rooms", "conference room", "conference rooms",
      "conference hall", "conference package", "conference packages", "business meeting", "business meetings", "ballroom", "banquet",
      "seminar room", "قاعه موتمرات", "قاعات موتمرات", "قاعه اجتماعات", "salle de conference", "seminaire", "salle de seminaire"],
    hashtags: ["conferencehalllebanon"],
    pageQueries: ["hotel", "فندق"],
    webQueries: [
      `hotel {city} Lebanon "meeting room" OR "conference room"`,
      `فندق {city_ar} "قاعة مؤتمرات"`,
    ],
  },
  {
    id: 9, key: "event_venue", label: "Event venue or hall", sheetSegment: "Hospitality Companies", priority: "target",
    identity: ["venue", "event venue", "events venue", "banquet hall", "reception hall", "event space", "events space", "rooftop",
      "garden venue", "events hall", "قاعه مناسبات", "قاعه احتفالات", "صاله مناسبات", "صاله احتفالات", "salle de reception",
      "salle des fetes"],
    offers: ["venue for rent", "venue for corporate events", "book our venue", "available for events", "available for corporate events", "venue for workshops", "venue for launches",
      "hall for rent", "event space for rent", "space for events", "corporate events", "قاعه للايجار", "قاعه للمناسبات",
      "صاله للايجار", "salle a louer"],
    hashtags: ["eventvenuelebanon", "venuebeirut"],
    pageQueries: ["event venue", "banquet hall", "قاعة مناسبات"],
    webQueries: [
      `"event venue" {city} Lebanon corporate workshops`,
      `"قاعة للإيجار" {city_ar} مناسبات`,
    ],
  },
  {
    id: 10, key: "training_center", label: "Training center or school", sheetSegment: "Training Centers and Studios", priority: "target",
    identity: ["training center", "training centre", "institute", "academy", "school", "university", "college", "learning center",
      "learning centre", "educational center", "tutoring", "courses", "مركز تدريب", "معهد", "اكاديميه", "مدرسه", "جامعه",
      "مركز تعليمي", "centre de formation", "ecole", "universite"],
    offers: ["training hall for rent", "training room for rent", "training rooms for rent", "classroom for rent", "classrooms for rent",
      "classrooms available", "hall for workshops", "available for training", "available for trainings", "rooms for workshops", "rent our training hall", "space for workshops",
      "قاعه تدريب للايجار", "قاعات تدريب", "صف للايجار", "قاعه للورشات", "salle de formation a louer"],
    hashtags: ["traininghalllebanon"],
    pageQueries: ["training center", "institute", "مركز تدريب"],
    webQueries: [
      `"training hall for rent" {city} Lebanon`,
      `"قاعة تدريب للإيجار" {city_ar}`,
    ],
  },
  {
    id: 11, key: "fitness_studio", label: "Yoga, dance or fitness studio", sheetSegment: "Training Centers and Studios", priority: "low",
    identity: ["yoga", "pilates", "dance", "dance studio", "fitness", "fitness studio", "gym", "martial arts", "karate", "taekwondo",
      "boxing", "crossfit", "zumba", "barre", "يوغا", "بيلاتس", "رقص", "نادي رياضي", "جيم"],
    offers: ["studio for rent", "studio available for rent", "rent our studio", "rent our space", "space for your classes",
      "studio rental", "studio available", "استوديو للايجار", "studio a louer"],
    hashtags: ["yogastudiobeirut", "studioforrentbeirut"],
    pageQueries: ["yoga studio", "dance studio"],
    webQueries: [`"studio for rent" yoga OR dance {city} Lebanon`],
  },
  {
    id: 12, key: "creative_studio", label: "Photo, video or podcast studio", sheetSegment: "Training Centers and Studios", priority: "low",
    identity: ["photo studio", "photography studio", "video studio", "podcast studio", "recording studio", "music studio", "studio",
      "production house", "استوديو تصوير", "استديو", "استوديو"],
    offers: ["studio rental", "studio for rent", "book our studio", "podcast studio for rent", "rent our studio", "studio per hour",
      "studio hourly", "استوديو للايجار", "استديو للايجار"],
    hashtags: ["photostudiobeirut", "podcaststudiobeirut"],
    pageQueries: ["photo studio", "podcast studio"],
    webQueries: [`"studio rental" photo OR podcast {city} Lebanon`],
  },
  {
    id: 13, key: "real_estate", label: "Real-estate agency", sheetSegment: "Real Estate Agencies", priority: "low",
    identity: ["real estate", "realestate", "realty", "properties", "property", "broker", "brokerage", "estate agent", "estate agency",
      "عقارات", "عقاري", "مكتب عقاري", "وسيط عقاري", "immobilier", "immobiliere", "agence immobiliere"],
    offers: ["clinic for rent", "office for rent", "offices for rent", "commercial space for rent", "medical office for rent",
      "مكتب للايجار", "عياده للايجار", "bureau a louer"],
    hashtags: ["lebanonrealestate"],
    pageQueries: ["real estate agency"],
    webQueries: [`site:instagram.com "clinic for rent" OR "office for rent" {city} real estate`],
  },
  {
    id: 14, key: "landlord", label: "Individual landlord", sheetSegment: "Property Managers", priority: "target",
    identity: [],
    offers: ["office for rent", "offices for rent", "clinic for rent", "furnished office", "office space for rent", "room for rent",
      "مكتب للايجار", "مكاتب للايجار", "عياده للايجار", "مكتب مفروش للايجار", "maktab lal ijar", "bureau a louer"],
    hashtags: ["officeforrentlebanon", "للايجار_بيروت"],
    pageQueries: [],
    webQueries: [
      `site:facebook.com "office for rent" {city} Lebanon`,
      `"مكتب للإيجار" {city_ar}`,
      `site:olx.com.lb clinic OR office for rent {city}`,
    ],
  },
  {
    id: 15, key: "re_renter", label: "Re-renter (sharing their clinic or office)", sheetSegment: "Other", priority: "target",
    identity: [],
    offers: ["sharing my clinic", "share my clinic", "share my office", "sharing my office", "clinic sharing", "office sharing",
      "sublet", "sublease", "sub-let", "sub lease", "my clinic is available", "my office is available", "عيادتي", "مكتبي",
      "من الباطن", "اشارك عيادتي", "شراكه بعياده", "sous location", "sous-location"],
    hashtags: ["clinicsharing", "officesharing"],
    pageQueries: [],
    webQueries: [`"clinic sharing" {city} Lebanon`, `"sharing my clinic" Lebanon`],
  },
  {
    id: 16, key: "community_center", label: "NGO, cultural or community center", sheetSegment: "Other", priority: "low",
    identity: ["ngo", "association", "foundation", "cultural center", "cultural centre", "community center", "community centre",
      "club", "church hall", "municipality", "جمعيه", "موسسه", "مركز ثقافي", "نادي", "بلديه", "centre culturel"],
    offers: ["hall available", "hall is available", "hall for workshops", "available for workshops", "available for trainings", "space for trainings", "space for workshops", "hall for rent", "قاعه متاحه",
      "قاعه للورشات", "قاعه للايجار", "salle disponible"],
    hashtags: ["hallforrentlebanon"],
    pageQueries: ["cultural center", "community center"],
    webQueries: [`"hall for rent" workshops {city} Lebanon NGO OR association`],
  },
];

export const segmentById = (id: number): Segment | undefined => SEGMENTS.find((s) => s.id === id);

/** "For rent / to share" words. */
export const RENT_WORDS = [
  "for rent", "for lease", "to rent", "to let", "rent", "rental", "rentals", "renting", "lease", "leasing", "available for rent",
  "hourly", "per hour", "by the hour", "per day", "by the day", "daily rent", "per shift", "half day", "full day",
  "للايجار", "ايجار", "اجار", "للاجار", "بالساعه", "باليوم", "بالشهر", "بالايام", "تاجير",
  "lal ijar", "lal ajar", "lil ijar", "3al ijar", "ijar", "ajar", "a louer", "a la journee", "a l heure", "louer",
];

/** Words that make a rent post about a professional space (not a flat or a car). */
export const SPACE_WORDS = [
  "clinic", "clinics", "room", "rooms", "office", "offices", "space", "spaces", "studio", "hall", "halls", "meeting room",
  "therapy room", "consultation room", "treatment room", "classroom", "desk", "venue", "cabinet", "bureau", "salle",
  "عياده", "عيادات", "غرفه", "غرف", "مكتب", "مكاتب", "قاعه", "قاعات", "صاله", "استوديو", "استديو",
  "3iyede", "3iyade", "ghorfe", "maktab",
];

/** Spaces that are always professional (a residential word next to them doesn't cancel the post). */
export const PROFESSIONAL_SPACE_WORDS = [
  "clinic", "clinics", "office", "offices", "meeting room", "therapy room", "consultation room", "treatment room", "classroom",
  "coworking", "training hall", "training room", "عياده", "عيادات", "مكتب", "مكاتب", "قاعه تدريب", "قاعه اجتماعات", "cabinet", "bureau",
];

export const SHARE_WORDS = [
  "share", "sharing", "shared", "co-share", "partage", "a partager", "مشاركه", "للمشاركه",
];

export const SUBLET_WORDS = [
  "sublet", "sublease", "sub-let", "sub lease", "sharing my clinic", "share my clinic", "share my office", "sharing my office",
  "my clinic is available", "my office is available", "عيادتي", "مكتبي", "من الباطن", "اشارك عيادتي", "sous location",
];

export const SEEKING_WORDS = [
  "looking for", "looking to rent", "looking to lease", "searching for", "in search of", "need a", "need an", "needed", "wanted",
  "want to rent", "anyone knows", "anyone know", "any recommendations", "recommend me",
  "بدي", "بدنا", "عم دور", "عم ندور", "مطلوب", "ابحث عن", "نبحث عن", "حدا بيعرف", "بفتش", "عم فتش",
  "badde", "baddi", "3am dawwer", "cherche", "je cherche", "on cherche", "recherche",
];

/** "Looking for a doctor / tenant / therapist…" = they have the space and are offering it. */
export const RECRUIT_PATTERN = new RegExp(
  "(?:looking for|searching for|seeking|we need|need|wanted|welcome|welcoming|invite|inviting|join|مطلوب|نبحث عن|بدنا|نرحب|نستقبل|cherchons|recherche)" +
  "\\s+(?:(?:a|an|our|new|qualified|serious|experienced|the|more|all)\\s+)*" +
  "(?:doctors?|dentists?|physicians?|specialists?|therapists?|psychologists?|practitioners?|professionals?|tenants?|partners?|colleagues?|" +
  "dietitians?|nutritionists?|physiotherapists?|coaches|trainers?|instructors?|" +
  "طبيب|اطباء|الاطباء|بالاطباء|دكتور|اخصائي|اخصائيين|معالج|معالجين|مستاجر|شريك|medecins?|praticiens?)",
);

/** Phrases that say "something is free to book" (cancel "looking for" when they appear). */
export const AVAILABLE_WORDS = [
  "available", "availability", "now open", "we offer", "book now", "book your", "for booking", "reserve", "dm to book", "dm for",
  "متاح", "متاحه", "متوفر", "متوفره", "متوفرة", "للحجز", "احجز", "disponible", "disponibles", "reservez",
];

/** Residential / unrelated rentals (a flat, a chalet, a car, a dress) — not ProHost supply. */
export const RESIDENTIAL_WORDS = [
  "apartment", "apartments", "flat", "bedroom", "bedrooms", "chalet", "villa", "duplex", "house for rent", "roof", "studio apartment",
  "car for rent", "cars for rent", "rent a car", "car rental", "dress", "dresses", "gown", "costume", "sound system", "bike",
  "شقه", "شقق", "شاليه", "فيلا", "غرفه نوم", "غرف نوم", "سياره", "سيارات", "فستان", "فساتين", "appartement", "chambre a coucher", "voiture",
];

/** Word that makes an unlabelled "hall" an event hall (segment 9) rather than a training hall (10). */
export const EVENT_WORDS = ["event", "events", "wedding", "weddings", "party", "parties", "celebration", "مناسبات", "احتفالات", "اعراس", "عرس"];
export const TRAINING_WORDS = ["training", "trainings", "workshop", "workshops", "course", "courses", "class", "classes", "ورشه", "ورشات", "دورات", "تدريب"];
export const HALL_WORDS = ["hall", "halls", "قاعه", "قاعات", "صاله", "salle"];
