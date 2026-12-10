// The beats of the two Pro Host guides: one per voice line, in order (10 Dec 2026).
// Positions are in render px (1170x2532), read off gridded copies of the tutorial renders.
// A plain value is the English layout; the Arabic layout mirrors it left-right. {en, ar} gives both exactly
// where the Arabic screen differs in height or order. Shot fields: s render, f start (fraction of the beat),
// fade cross-fade in; phase fields: z [x, y, zoom], hl [x, y, w, h] orange outline, tap [x, y] (tapped at the
// end of the phase, or at tapAt), note [x, y] "price shown by the store".
window.BEATS = {
  1: [
    { card: "A", hero: "owner_hub" },
    // Sign up
    { step: 0, shots: [{ s: "auth_welcome", z: [585, 1700, 1.12], tap: [585, 2030] }] },
    { step: 0, shots: [{ s: "auth_providers_create", z: [585, 760, 1.3], hl: [40, 535, 1090, 350], tap: [585, 620], tapAt: 0.8 }] },
    { step: 0, shots: [
      { s: "registration_2", z: [585, 650, 1.28], hl: [40, 640, 1090, 190] },
      { s: "registration_2", f: 0.62, z: [585, 1900, 1.15], tap: [585, 2028] }] },
    // Become a Pro Host
    { step: 1, shots: [{ s: "profile", z: [585, 1500, 1.15], hl: { en: [40, 1570, 1090, 235], ar: [40, 1552, 1090, 212] },
      tap: { en: [585, 1690], ar: [585, 1655] } }] },
    { step: 1, shots: [{ s: "premium_tiles", z: [585, 560, 1.12], tap: [860, 300], tapAt: 0.35, note: [585, 700] }] },
    { step: 1, shots: [
      { s: "requirements_host", z: [585, 700, 1.15], tap: { en: [585, 495], ar: [585, 465] }, tapAt: 0.7 },
      { s: "requirements_host", f: 0.45, z: [585, 2000, 1.2], hl: { en: [30, 1995, 1110, 405], ar: [30, 1985, 1110, 360] } }] },
    { step: 1, shots: [{ s: "pro_host_welcome", fade: true, z: [585, 1250, 1.15], tap: { en: [947, 1517], ar: [192, 1486] }, tapAt: 0.75 }] },
    // Create your listing
    { step: 2, shots: [{ s: "owner_hub_empty", z: [700, 1900, 1.15], tap: [1039, 2228] }] },
    { step: 2, shots: [
      { s: "listing_wizard_1", z: [585, 520, 1.25], hl: [40, 355, 1090, 180], tap: [585, 450], tapAt: 0.75 },
      { s: "listing_wizard_2", f: 0.42, z: [585, 700, 1.25], hl: [40, 575, 1090, 195] },
      { s: "listing_wizard_2", f: 0.7, z: [585, 1300, 1.35] }] },
    { step: 2, shots: [
      { s: "listing_wizard_2", z: [585, 1950, 1.2], hl: { en: [40, 1915, 1090, 225], ar: [40, 1935, 1090, 200] } },
      { s: "listing_wizard_2", f: 0.5, z: [585, 1266, 1], hl: [880, 52, 230, 90] },
      { s: "listing_wizard_2", f: 0.8, z: [585, 2100, 1.1], tap: [585, 2433] }] },
    { step: 2, shots: [
      { s: "listing_wizard_3_empty", z: [585, 640, 1.2], hl: [40, 448, 540, 330] },
      { s: "listing_wizard_3_empty", f: 0.3, hl: [590, 448, 540, 330], tap: [865, 605] },
      { s: "listing_division_sheet", f: 0.55, fade: true, z: [585, 1560, 1.15], hl: [40, 1205, 1090, 770] }] },
    { step: 2, shots: [
      { s: "listing_wizard_3", z: [585, 1760, 1.15], hl: [40, 1420, 1090, 670] },
      { s: "listing_wizard_3", f: 0.5, z: [585, 2050, 1.2], hl: { en: [40, 2115, 1090, 180], ar: [40, 2130, 1090, 180] } },
      { s: "listing_wizard_3", f: 0.76, z: [585, 1000, 1.2], hl: [40, 965, 520, 255] }] },
    // Publish
    { step: 3, shots: [
      { s: "listing_wizard_3", z: [585, 2100, 1.1], tap: { en: [675, 2433], ar: [495, 2433] }, tapAt: 0.3 },
      { s: "publish_success", f: 0.42, fade: true, z: [585, 1500, 1.05], hl: [70, 2062, 1030, 145] }] },
    { card: "Z" },
  ],
  2: [
    { card: "A", hero: "owner_hub" },
    // Requests
    { step: 0, shots: [{ s: "notifications", z: [585, 1420, 1.2], hl: [55, 1282, 1060, 400] }] },
    { step: 0, shots: [
      { s: "drawer_host", fade: true, z: [585, 900, 1.1], tap: { en: [330, 800], ar: [850, 795] }, tapAt: 0.6 },
      { s: "renting_requests", f: 0.7 }] },
    { step: 0, shots: [
      { s: "renting_requests", z: [585, 900, 1.15], tap: { en: [585, 930], ar: [585, 770] }, tapAt: 0.35 },
      { s: "request_detail", f: 0.4, z: [585, 1620, 1.15], hl: { en: [40, 1375, 1090, 515], ar: [40, 1330, 1090, 560] } }] },
    { step: 0, shots: [
      { s: "request_detail", z: [585, 2100, 1.1], tap: { en: [210, 2385], ar: [961, 2385] }, tapAt: 0.22 },
      { s: "accept_booking", f: 0.3, fade: true, z: [585, 1400, 1.12], hl: { en: [40, 1170, 1090, 430], ar: [40, 1170, 1090, 400] },
        tap: { en: [958, 1742], ar: [180, 1708] } }] },
    { step: 0, shots: [
      { s: "reject_request", fade: true, z: [585, 1350, 1.15], hl: [40, 1225, 1090, 185] },
      { s: "request_detail", f: 0.55, z: [585, 2100, 1.1], tap: { en: [928, 2385], ar: [237, 2385] }, tapAt: 0.6 }] },
    // Availability
    { step: 1, shots: [{ s: "owner_hub", z: [585, 1450, 1.1], tap: { en: [311, 1745], ar: [850, 1811] }, tapAt: 0.8 }] },
    { step: 1, shots: [
      { s: "manage_listing", z: [585, 720, 1.3], hl: [50, 600, 455, 250] },
      { s: "manage_listing", f: 0.5, hl: [525, 600, 550, 195] }] },
    { step: 1, shots: [
      { s: "manage_listing", z: [585, 1850, 1.2], hl: [40, 1520, 1090, 600] },
      { s: "manage_listing", f: 0.6, z: [585, 2380, 1.15], hl: [40, 2200, 1090, 330] }] },
    // Edit and price
    { step: 2, shots: [
      { s: "manage_listing", z: [800, 600, 1.15], tap: [1085, 95], tapAt: 0.55 },
      { s: "listing_edit", f: 0.62, z: [585, 1100, 1.05] }] },
    { step: 2, shots: [{ s: "change_price", fade: true, z: [585, 2050, 1.12], tap: { en: [585, 2185], ar: [585, 2160] }, tapAt: 0.62 }] },
    { step: 2, shots: [
      { s: "change_price_slots", z: [585, 2200, 1.15], hl: { en: [40, 2255, 1090, 215], ar: [40, 2250, 1090, 230] },
        tap: { en: [990, 2353], ar: [150, 2347] }, tapAt: 0.6 },
      { s: "change_price_new", f: 0.36, z: [585, 1900, 1.2], hl: { en: [45, 1945, 1080, 170], ar: [45, 1940, 1080, 175] } },
      { s: "change_price_impact", f: 0.64, z: [585, 1960, 1.2], hl: { en: [40, 1850, 1090, 245], ar: [40, 1880, 1090, 260] },
        tap: { en: [867, 2022], ar: [280, 2069] }, tapAt: 0.5 }] },
    // Tenancies
    { step: 3, shots: [
      { s: "renting_progress", z: [585, 1850, 1.15], hl: { en: [40, 1480, 1090, 830], ar: [40, 1300, 1090, 900] } },
      { s: "renting_progress", f: 0.42, tap: { en: [928, 1950], ar: [178, 1811] }, tapAt: 0.45 },
      { s: "renting_progress", f: 0.72, hl: { en: [385, 2180, 475, 120], ar: [228, 2045, 470, 120] } }] },
    // Revenue
    { step: 4, shots: [
      { s: "owner_analytics", z: [585, 1300, 1.15], hl: { en: [90, 1192, 985, 180], ar: [85, 1210, 990, 185] } },
      { s: "owner_analytics", f: 0.42, hl: { en: [598, 1415, 480, 400], ar: [85, 1435, 485, 410] } },
      { s: "owner_analytics_yield", f: 0.7, z: [585, 2150, 1.15], hl: { en: [40, 1900, 1090, 530], ar: [40, 1880, 1090, 580] } }] },
    { step: 4, shots: [{ s: "owner_analytics_yield", z: [585, 1266, 1] }] },
    { card: "Z" },
  ],
};
