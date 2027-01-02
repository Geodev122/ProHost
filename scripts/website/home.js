// The home page, once, for both languages: every text stands here as a pair, t("English", "العربية"), inside the one page they share.
// So / and /ar always have the same sections, pictures, cards and links; the Arabic one only reads from right to left. Look: home.css.
// Build (writes public/index.html and public/ar.html, never edit those by hand):  node scripts/website/build-seo-pages.js
// Facts: each claim is checked against the app's code and the live stores; docs/claude/website.md "What the home page may say".
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");

/** Cache-busting version of /home.js and everything under /3d/ and /img/3d/; bump it with every change to them. */
const V = "20270102";
const CSS = fs.readFileSync(path.join(__dirname, "home.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "").replace(/\s{2,}/g, " ");
/** Where each room's name stands over the still picture of the building, in % of its box: written by site3d/still.js. */
const PLACES = JSON.parse(fs.readFileSync(path.join(__dirname, "site3d", "places.json"), "utf8"));

/** The six rooms of the building: [id, page, [name], [ways to rent], [who rents it], [link]]; top floor first. */
const ROOMS = [
  ["clinic", "/clinic-room-rental", ["Clinic room", "عيادة"], ["By the hour · by the shift", "بالساعة · بالمناوبة"], ["Doctors, dentists, dietitians and physiotherapists", "الأطباء وأطباء الأسنان وأخصائيو التغذية والعلاج الفيزيائي"], ["Clinic rooms on ProHost", "العيادات على ProHost"]],
  ["therapy", "/therapy-room-rental", ["Therapy room", "غرفة علاج نفسي"], ["By the hour · by the shift", "بالساعة · بالمناوبة"], ["Psychologists, therapists, counsellors and coaches", "الأخصائيون والمعالجون النفسيون والمرشدون والكوتش"], ["Therapy rooms on ProHost", "غرف العلاج على ProHost"]],
  ["office", "/office-space-by-the-hour", ["Private office", "مكتب خاص"], ["By the day · by the month", "باليوم · بالشهر"], ["Consultants, lawyers, accountants and small teams", "الاستشاريون والمحامون والمحاسبون والفرق الصغيرة"], ["Offices on ProHost", "المكاتب على ProHost"]],
  ["cowork", "/coworking-space-rental", ["Coworking desk", "مكتب مشترك"], ["By the hour · day · month", "بالساعة · باليوم · بالشهر"], ["Freelancers, remote workers and startups", "المستقلّون والعاملون عن بُعد والشركات الناشئة"], ["Coworking spaces on ProHost", "مساحات العمل المشتركة على ProHost"]],
  ["meeting", "/meeting-room-rental", ["Meeting room", "قاعة اجتماعات"], ["By the hour · per attendee", "بالساعة · لكل شخص"], ["Teams, interviews, client meetings and workshops", "فرق العمل والمقابلات واجتماعات العملاء وورش العمل"], ["Meeting rooms on ProHost", "قاعات الاجتماعات على ProHost"]],
  ["training", "/training-room-rental", ["Training room", "قاعة تدريب"], ["Per attendee · by the day", "لكل شخص · باليوم"], ["Trainers, courses, institutes and workshops", "المدرّبون والدورات والمعاهد وورش العمل"], ["Training rooms on ProHost", "قاعات التدريب على ProHost"]],
];

const FAQ = [
  [["How much does it cost to list my space?", "كم يكلّف عرض مساحتي؟"],
    ["Publishing and managing listings is part of ProHost Premium, a monthly or yearly subscription billed by Google Play or the App Store. Choose Premium · 1 listing or Premium · Unlimited. Your store shows the price, in your currency, before you confirm, and you can cancel anytime in your store.",
      "نشر الإعلانات وإدارتها جزء من ProHost Premium، وهو اشتراك شهري أو سنوي عبر Google Play أو App Store. اختر Premium · إعلان واحد أو Premium · إعلانات غير محدودة. يعرض المتجر السعر بعملتك قبل أن تؤكّد، ويمكنك الإلغاء في أي وقت من المتجر."]],
  [["Does ProHost take a commission on my bookings?", "هل يأخذ ProHost عمولة على حجوزاتي؟"],
    ["No. ProHost takes no commission and doesn't process payments between you and the professional; you agree and settle payment directly. Premium is a flat subscription, so what you earn from your bookings is yours.",
      "لا. لا يأخذ ProHost عمولة ولا يعالج المدفوعات بينك وبين المهني، بل تتفقان على الدفع مباشرة. اشتراك Premium ثابت، فما تكسبه من حجوزاتك لك."]],
  [["Who can send me a request?", "من يمكنه أن يرسل لي طلباً؟"],
    ["Professionals who have added a profile photo and a WhatsApp number in the app. You see every request before it's confirmed, and you accept or decline it.",
      "المهنيون الذين أضافوا صورة شخصية ورقم واتساب في التطبيق. ترى كل طلب قبل تأكيده، وأنت من يقبله أو يرفضه."]],
  [["Can I list several rooms with different prices?", "هل يمكنني عرض عدّة غرف بأسعار مختلفة؟"],
    ["Yes. Add every room in your space, each with its own way of renting (hour, shift, day, month or per attendee) and its own prices.",
      "نعم. أضف كل غرفة في مساحتك، ولكل غرفة طريقة تأجيرها (بالساعة أو بالمناوبة أو باليوم أو بالشهر أو لكل شخص) وأسعارها."]],
  [["What happens if I change my prices?", "ماذا يحدث إذا غيّرت أسعاري؟"],
    ["For each booking you choose whether to keep the old price, apply the new one now or from the next term. ProHost notifies the tenants it affects.",
      "تختار لكل حجز: الإبقاء على السعر القديم، أو تطبيق الجديد الآن، أو من الفترة التالية. ويُبلغ ProHost المستأجرين المعنيين."]],
  [["Which devices does ProHost work on?", "على أي أجهزة يعمل ProHost؟"],
    ["iPhone and iPad from the App Store, Android phones and tablets from Google Play, in English and Arabic.",
      "على iPhone وiPad من App Store، وعلى هواتف Android وأجهزته اللوحية من Google Play، بالعربية والإنكليزية."]],
];

/** The page in one language. `kit`: what build-seo-pages.js shares with the other pages. `top`: home-top.js, the parts behind a switch. */
function home(ar, kit, homeTop) {
  const { SITE, PLAY, APP_STORE, APPLE_APP_ID, esc, ORG, WEBSITE, PLAY_SVG, APPLE_SVG } = kit;
  const t = (en, arabic) => { if (!en || !arabic) throw new Error(`home.js: a text without its pair: ${en || arabic}`); return ar ? arabic : en; };
  const p = (pair) => t(pair[0], pair[1]);
  const url = ar ? `${SITE}/ar` : `${SITE}/`, arrow = ar ? "←" : "→";
  const get = (medium) => `/get?utm_source=website&amp;utm_medium=${medium}&amp;utm_campaign=${ar ? "home_ar" : "launch"}`;
  /** The Arabic privacy page is linked as soon as it is there. */
  const privacy = ar && fs.existsSync(path.join(__dirname, "..", "..", "public", "privacy-ar.html")) ? `/privacy-ar"` : `/privacy"${ar ? ` hreflang="en"` : ""}`;
  const title = t("Rent Clinic, Office & Meeting Rooms by the Hour | ProHost", "تأجير عيادات ومكاتب وقاعات اجتماعات بالساعة | ProHost");
  const description = t("Book or rent out clinic rooms, therapy rooms, offices, coworking spaces and meeting rooms by the hour, shift, day or month. On Google Play and the App Store.",
    "احجز أو أجّر عيادة أو غرفة علاج أو مكتباً أو مساحة عمل مشتركة أو قاعة اجتماعات، بالساعة أو بالمناوبة أو باليوم أو بالشهر. على Google Play وApp Store.");
  const share = t("ProHost: Rent clinic, office & meeting rooms by the hour", "ProHost: تأجير العيادات والمكاتب وقاعات الاجتماعات بالساعة");
  const shareText = t("Professionals book rooms by the hour, shift, day or month. Space owners turn empty rooms into steady income with ProHost Premium.",
    "يحجز المهنيون الغرف بالساعة أو بالمناوبة أو باليوم أو بالشهر، ويحوّل أصحاب المساحات غرفهم الفارغة إلى دخل ثابت مع ProHost Premium.");
  const shareAlt = t("ProHost: turn empty rooms into steady income. Rent clinics, offices and meeting rooms by the hour. On Google Play and the App Store.", "ProHost: حوّل غرفك الفارغة إلى دخل ثابت. تأجير العيادات والمكاتب وقاعات الاجتماعات بالساعة، على Google Play وApp Store.");
  const image = `${SITE}/img/og-hero${ar ? "-ar" : ""}.jpg`;
  const keywords = t("clinic for rent by the hour, clinic room rental, medical office for rent, consultation room rental, therapy room rental, psychologist office by the hour, counselling room for rent, office space by the hour, private office rental, coworking space, hot desk rental, shared office, meeting room rental, training room rental, rent out my clinic, rent out my office, sublet clinic room, workspace booking app, space for doctors, therapists, coaches and freelancers",
    "عيادة للايجار بالساعة, تأجير عيادة, عيادة بالدوام, غرفة علاج نفسي للايجار, غرفة استشارات للايجار, مكتب للايجار بالساعة, مكتب مشترك للايجار, مساحة عمل مشتركة, كووركينغ, قاعة اجتماعات للايجار, قاعة تدريب للايجار, تأجير مساحات عمل");
  const ld = { "@context": "https://schema.org", "@graph": [ORG, WEBSITE,
    { "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, inLanguage: ar ? "ar" : "en", isPartOf: { "@id": `${SITE}/#site` }, about: { "@id": `${SITE}/#app` }, primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 } },
    { "@type": "MobileApplication", "@id": `${SITE}/#app`, name: "ProHost", operatingSystem: "Android, iOS", applicationCategory: "BusinessApplication", url: `${SITE}/`, downloadUrl: [PLAY, APP_STORE], installUrl: [PLAY, APP_STORE],
      description: t("Rent and book clinic rooms, therapy rooms, offices, coworking spaces, training rooms and meeting rooms by the hour, shift, day, month or per attendee.", "تأجير وحجز العيادات وغرف العلاج والمكاتب ومساحات العمل المشتركة وقاعات التدريب والاجتماعات، بالساعة أو بالمناوبة أو باليوم أو بالشهر أو لكل شخص."),
      publisher: { "@id": `${SITE}/#org` }, inLanguage: ["en", "ar"], image,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD", description: t("The app installs at no charge; space owners publish with a ProHost Premium subscription billed by Google Play or the App Store.", "تثبيت التطبيق بلا كلفة؛ وينشر أصحاب المساحات باشتراك ProHost Premium عبر Google Play أو App Store.") },
      featureList: ar ? ["خريطة للغرف المعروضة للإيجار", "تسعير بالساعة والمناوبة واليوم والشهر ولكل شخص", "توفّر مباشر من دون حجز مزدوج", "طلبات حجز ومحادثة المضيف على واتساب"] : ["Map of rooms for rent", "Hourly, shift, daily, monthly and per-attendee pricing", "Live availability with no double bookings", "Booking requests and WhatsApp chat with the host"] },
    { "@type": "FAQPage", "@id": `${url}#faq`, mainEntity: FAQ.map(([q, a]) => ({ "@type": "Question", name: p(q), acceptedAnswer: { "@type": "Answer", text: p(a) } })) }] };

  const links = `<a href="#owners">${t("For space owners", "لأصحاب المساحات")}</a><a href="#how">${t("How it works", "كيف يعمل")}</a><a href="#premium">Premium</a><a href="#pros">${t("For professionals", "للمهنيين")}</a><a href="#faq">${t("FAQ", "أسئلة شائعة")}</a><a href="#contact">${t("Contact", "تواصل معنا")}</a>${ar ? `<a href="/" hreflang="en" lang="en">English</a>` : `<a href="/ar" hreflang="ar" lang="ar">العربية</a>`}`;
  const top = homeTop.pieces(ar, links, get("menu"));
  const ico = (name) => `<span class="ico" data-model="${name}"><img src="/img/3d/${name}.webp?v=${V}" alt="" width="88" height="88" loading="lazy" decoding="async"></span>`;
  const play = (medium) => `<a class="play" href="${get(medium)}" aria-label="${t("Get ProHost on Google Play", "حمّل ProHost من Google Play")}">${PLAY_SVG}<span><small>GET IT ON</small><b>Google Play</b></span></a>
        <a class="play" href="${get(medium)}" aria-label="${t("Download ProHost on the App Store", "حمّل ProHost من App Store")}">${APPLE_SVG}<span><small>DOWNLOAD ON THE</small><b>App Store</b></span></a>`;
  const head = (eyebrow, h2, text, center) => `<div class="sec-head${center ? " center" : ""}"><span class="eyebrow">${eyebrow}</span><h2>${h2}</h2>${text ? `<p>${text}</p>` : ""}</div>`;
  const li = (...items) => items.map((x) => `<li>${x}</li>`).join("");
  const note = (cls, model, b, small) => `<span class="note ${cls}"><img src="/img/3d/${model}.webp?v=${V}" alt="" width="44" height="44">${`<span><b>${b}</b><small>${small}</small></span>`}</span>`;
  const film = (name, label) => `<video src="/media/${name}-${ar ? "ar" : "en"}.mp4?v=${V}" poster="/media/${name}-${ar ? "ar" : "en"}.webp?v=${V}" width="720" height="900" muted loop playsinline preload="none" controls controlslist="nodownload noplaybackrate noremoteplayback" disablepictureinpicture aria-label="${label}"></video>`;
  const kase = (img, tag, href, h3, q, b) => `<article class="case" style="background-image:url('/img/${img}.jpg')"><span class="tag">${tag}</span><h3><a href="${href}">${h3}</a></h3><p>${q} <b>${b}</b></p></article>`;
  const feat = (model, h3, text) => `<div class="feat">${ico(model)}<div><h3>${h3}</h3><p>${text}</p></div></div>`;
  const opt = (value, text) => `<option value="${esc(value)}">${text}</option>`;

  const html = `<!DOCTYPE html>
<!-- Built by scripts/website/home.js for both languages; do not edit here. -->
<html lang="${ar ? "ar" : "en"}" dir="${ar ? "rtl" : "ltr"}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="alternate" hreflang="en" href="${SITE}/">
<link rel="alternate" hreflang="ar" href="${SITE}/ar">
<link rel="alternate" hreflang="x-default" href="${SITE}/">
<meta property="og:type" content="website">
<meta property="og:site_name" content="ProHost">
<meta property="og:locale" content="${ar ? "ar_AR" : "en_US"}">
<meta property="og:locale:alternate" content="${ar ? "en_US" : "ar_AR"}">
<meta property="og:title" content="${esc(share)}">
<meta property="og:description" content="${esc(shareText)}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(shareAlt)}">
<meta property="og:url" content="${url}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(share)}">
<meta name="twitter:description" content="${esc(shareText)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${esc(shareAlt)}">
<meta name="theme-color" content="#1C2A40">
<meta name="google-play-app" content="app-id=app.geonajjar.prohost">
<meta name="apple-itunes-app" content="app-id=${APPLE_APP_ID}">
<link rel="icon" type="image/png" href="/logo.png">
<link rel="apple-touch-icon" href="/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&family=Inter:wght@400;500;600${ar ? "&family=Cairo:wght@400;600;700;800" : ""}&display=swap" rel="stylesheet">
<style>${CSS}</style>${top.head ? "\n" + top.head : ""}
<link rel="preload" as="image" type="image/webp" href="/img/3d/building.webp?v=${V}" imagesrcset="/img/3d/building-640.webp?v=${V} 640w, /img/3d/building.webp?v=${V} 1200w" imagesizes="(max-width: 560px) 100vw, 560px"${top.section ? "" : ` fetchpriority="high"`}>
<script type="application/ld+json">${JSON.stringify(ld)}</script>
</head>
<body>
<header class="top">
  <div class="wrap nav">
    <a class="brand" href="${ar ? "/ar" : "/"}" aria-label="ProHost" dir="ltr"><img class="mark" src="/logo.png" alt="" width="34" height="34"><span>Pro<i>Host</i></span></a>
    <nav aria-label="${t("Main", "القائمة الرئيسية")}">${links}${top.nav}</nav>
    <a class="btn btn-orange" href="${get("header")}">${t("Get the app", "حمّل التطبيق")}</a>${top.button}
  </div>
</header>

<main>
${top.section ? top.section + "\n" : ""}<section class="hero">
  <div class="wrap hero-grid">
    <div>
      <a class="offer-pill" href="#how">${t("<b>FIVE WAYS TO RENT</b> Hour, shift, day, month or per attendee", "<b>خمس طرق للتأجير</b> بالساعة أو المناوبة أو اليوم أو الشهر أو لكل شخص")}</a>
      <h1>${t("Turn empty rooms into <em>steady income.</em>", "حوّل غرفك الفارغة إلى <em>دخل ثابت.</em>")}</h1>
      <p class="lead">${t("List your clinic, therapy room, office, coworking space, classroom or meeting room on ProHost and rent it to professionals, by the hour, the shift, the day, the month or per attendee.",
    "اعرض عيادتك أو غرفة العلاج أو مكتبك أو مساحة العمل المشتركة أو قاعة التدريب أو الاجتماعات على ProHost، وأجّرها للمهنيين بالساعة أو بالمناوبة أو باليوم أو بالشهر أو لكل شخص.")}</p>
      <div class="ctas">
        ${play("hero")}
        <a class="btn btn-ghost-light" href="#contact">${t("Talk to our team", "تحدّث مع فريقنا")}</a>
      </div>
      <ul class="ticks">${li(t("On Google Play and the App Store", "على Google Play وApp Store"), t("You approve every booking", "أنت توافق على كل حجز"), t("No double bookings", "لا حجز مزدوج"), t("Cancel Premium anytime", "ألغِ Premium متى شئت"))}</ul>
    </div>
    <div class="hero-visual" data-building role="group" aria-label="${t("A building in 3D: six kinds of rooms you can rent on ProHost", "مبنى ثلاثي الأبعاد: ستة أنواع من الغرف للإيجار على ProHost")}">
      <!-- The picture is the 3D scene's own first frame; /home.js brings the live building in over it. The names are links either way. -->
      <div class="b3"><div class="b3-view"><img src="/img/3d/building.webp?v=${V}" srcset="/img/3d/building-640.webp?v=${V} 640w, /img/3d/building.webp?v=${V} 1200w" sizes="(max-width: 560px) 100vw, 560px" alt="" width="1200" height="1200" draggable="false"></div>
        ${ROOMS.map(([id, href, name, ways, who, link]) => `<a class="room" data-room="${id}" href="${href}" style="left:${PLACES[id][0]}%;top:${PLACES[id][1]}%" aria-label="${p(name)}: ${p(ways)}" data-ways="${p(ways)}" data-who="${p(who)}" data-link="${p(link)}" draggable="false"><i></i>${p(name)}</a>`).join("\n        ")}
        <div class="b3-notes" aria-hidden="true">${note("n0", "bell", t("New request · $625", "طلب جديد · $625"), t("Workshop · 25 attendees", "ورشة · 25 شخصاً"))}${note("n1", "accept", t("Accepted", "تم القبول"), t("Calendar updated", "تحدّث التقويم"))}${note("n2", "earnings", t("+$3,750 this month", "+$3,750 هذا الشهر"), t("Example earnings", "مثال على الأرباح"))}</div>
      </div>
      <div class="b3-card" data-floors="${t("Ground floor|1st floor|2nd floor", "الطابق الأرضي|الطابق الأول|الطابق الثاني")}"><div><p class="k">${t("Interactive building", "مبنى تفاعلي")}</p><h3>${t("Six kinds of space on ProHost", "ستة أنواع من المساحات على ProHost")}</h3><p class="w">${t("Tap any room to see how it's rented and who rents it.", "اضغط على أي غرفة لترى كيف تُؤجَّر ومن يستأجرها.")}</p></div><p class="hint">${t("Illustration · drag to turn the building, tap a room", "رسم توضيحي · اسحب لتدوير المبنى، واضغط على غرفة")}</p></div>
    </div>
  </div>
</section>

<div class="strip"><div class="wrap">${[["Hotels", "فنادق"], ["Medical centers", "مراكز طبية"], ["Clinics", "عيادات"], ["Training centers", "مراكز تدريب"], ["Coworking spaces", "مساحات عمل مشتركة"], ["Therapy practices", "عيادات نفسية"], ["Offices", "مكاتب"]].map((x) => `<span>${p(x)}</span>`).join("")}</div></div>

<section id="owners">
  <div class="wrap">
    ${head(t("Who lists on ProHost", "من يعرض على ProHost"), t("Your space is busy for part of the week. ProHost fills the rest.", "مساحتك مشغولة جزءاً من الأسبوع. ProHost يملأ الباقي."),
    t("Professionals in your area need a room for a few hours, a shift or a month. You already have it. ProHost connects the two, without long leases and without phone tag.", "مهنيون في منطقتك يحتاجون غرفة لبضع ساعات أو لمناوبة أو لشهر، وهي عندك. يصل ProHost بينكما، من دون عقود طويلة ولا مكالمات لا تنتهي."))}
    <div class="cases">
      ${kase("hotel", t("Per attendee · by the day", "لكل شخص · باليوم"), "/list-your-space", t("Hotels", "فنادق"), t("Meeting rooms empty on weekdays?", "قاعات اجتماعات فارغة في أيام الأسبوع؟"), t("Rent them for workshops and trainings, priced per seat.", "أجّرها لورش العمل والتدريب، بسعر لكل مقعد."))}
      ${kase("medical", t("By the shift", "بالمناوبة"), "/clinic-room-rental", t("Medical centers", "مراكز طبية"), t("Clinic rooms free every afternoon?", "عيادات فارغة كل بعد ظهر؟"), t("Rent them by the shift to doctors and specialists.", "أجّرها بالمناوبة للأطباء والأخصائيين."))}
      ${kase("classroom", t("By the hour · per attendee", "بالساعة · لكل شخص"), "/training-room-rental", t("Training centers", "مراكز تدريب"), t("Classrooms empty evenings and weekends?", "صفوف فارغة مساءً وفي عطلة الأسبوع؟"), t("Let courses and trainers book them.", "دع المدرّبين وأصحاب الدورات يحجزونها."))}
      ${kase("therapy", t("By the hour · by the shift", "بالساعة · بالمناوبة"), "/therapy-room-rental", t("Therapy practices", "عيادات نفسية"), t("Therapy rooms free between sessions?", "غرف علاج فارغة بين الجلسات؟"), t("Psychologists and coaches book your quiet hours.", "أخصائيون نفسيون ومدرّبون يحجزون ساعاتك الهادئة."))}
      ${kase("office", t("By the day · by the month", "باليوم · بالشهر"), "/office-space-by-the-hour", t("Offices &amp; coworking", "مكاتب ومساحات مشتركة"), t("Spare desks or a private office?", "مكاتب إضافية أو غرفة مكتب خاصة؟"), t("Rent them by the day or month, no long lease.", "أجّرها باليوم أو بالشهر، من دون عقد طويل."))}
    </div>
  </div>
</section>

<section id="how" class="white">
  <div class="wrap">
    ${head(t("How it works", "كيف يعمل"), t("From empty room to accepted booking in three steps.", "من غرفة فارغة إلى حجز مقبول بثلاث خطوات."))}
    <div class="steps">
      <div class="step">${ico("list")}<h3>${t("List your space", "اعرض مساحتك")}</h3><p>${t("Add photos, rooms and amenities. Your listing appears on the ProHost map for professionals nearby.", "أضف الصور والغرف والتجهيزات، فيظهر إعلانك على خريطة ProHost للمهنيين القريبين منك.")}</p></div>
      <div class="step">${ico("terms")}<h3>${t("Set your terms", "حدّد شروطك")}</h3><p>${t("Choose how each room is rented and at what price. Change prices any time; your tenants are notified for you.", "اختر طريقة تأجير كل غرفة وسعرها. غيّر الأسعار متى شئت، والتطبيق يُبلغ المستأجرين عنك.")}</p>
        <div class="chips">${[["Hourly", "بالساعة"], ["Shift", "بالمناوبة"], ["Daily", "باليوم"], ["Monthly", "بالشهر"], ["Per attendee", "لكل شخص"]].map((x) => `<span class="chip">${p(x)}</span>`).join("")}</div></div>
      <div class="step">${ico("accept")}<h3>${t("Accept and get booked", "اقبل واحصل على الحجز")}</h3><p>${t("Requests land in one inbox. Accept, talk on WhatsApp, and your availability updates itself, so there are no double bookings.", "تصلك الطلبات في مكان واحد. اقبل، وتحدّث على واتساب، ويتحدّث توفّرك تلقائياً، فلا حجز مزدوج.")}</p></div>
    </div>
  </div>
</section>

<section>
  <div class="wrap">
    ${head(t("Built for hosts", "مصمَّم للمضيفين"), t("Everything you need to rent rooms like a pro.", "كل ما تحتاجه لتؤجّر غرفك باحتراف."))}
    <div class="feat-grid">
      ${feat("ways", t("Five ways to rent", "خمس طرق للتأجير"), t("Hourly, shift, daily, monthly or per attendee, room by room.", "بالساعة أو بالمناوبة أو باليوم أو بالشهر أو لكل شخص، لكل غرفة على حدة."))}
      ${feat("calendar", t("Live availability", "توفّر مباشر"), t("Once you accept, those slots lock automatically. No double bookings.", "ما إن تقبل، تُقفل الأوقات تلقائياً. لا حجز مزدوج."))}
      ${feat("inbox", t("One request inbox", "كل الطلبات في مكان واحد"), t("Accept or decline with every detail of the booking in front of you, and attach your house rules.", "اقبل أو ارفض وكل تفاصيل الحجز أمامك، وأرفق قواعد مساحتك."))}
      ${feat("prices", t("Change prices anytime", "غيّر الأسعار متى شئت"), t("Apply now or from the next term. Tenants get notified automatically.", "طبّقها الآن أو من الفترة التالية، ويصل المستأجرين إشعار تلقائي."))}
      ${feat("earnings", t("Earnings at a glance", "أرباحك بنظرة واحدة"), t("Bookings and their value for every room, this month against last, and how full each space is.", "الحجوزات وقيمتها لكل غرفة، هذا الشهر مقابل السابق، ونسبة إشغال كل مساحة."))}
      ${feat("profile", t("You know who's asking", "تعرف من يطلب"), t("Professionals add a profile photo and a WhatsApp number before they can send a request.", "يضيف المهنيون صورة شخصية ورقم واتساب قبل أن يتمكنوا من إرسال طلب."))}
      ${feat("chat", t("WhatsApp built in", "واتساب من داخل التطبيق"), t("Professionals message you in one tap. Your number isn't printed on your listing.", "يراسلك المهنيون بضغطة واحدة، ورقمك غير مكتوب على إعلانك."))}
      ${feat("map", t("On the map", "على الخريطة"), t("Professionals search the map near them and filter by date, type of room, price and number of people.", "يبحث المهنيون على الخريطة قربهم، ويفلترون حسب التاريخ ونوع الغرفة والسعر وعدد الأشخاص."))}
    </div>
  </div>
</section>

<section class="dark">
  <div class="wrap">
    ${head(t("See it in action", "شاهده يعمل"), t("16 seconds. That's how simple it is.", "16 ثانية. بهذه البساطة."), t("From an empty room to an accepted request and a full calendar.", "من غرفة فارغة إلى طلب مقبول وتقويم ممتلئ."), true)}
    <div class="videos">
      ${film("owners", t("ProHost for space owners: a room is listed, a request arrives, it is accepted", "ProHost لأصحاب المساحات: غرفة تُعرض، يصل طلب، ويُقبل"))}
      ${film("pros", t("ProHost for professionals: find a room on the map, pick the hours, send the request", "ProHost للمهنيين: ابحث عن غرفة على الخريطة، اختر الساعات، وأرسل الطلب"))}
    </div>
  </div>
</section>

<section id="premium">
  <div class="wrap">
    ${head(t("Pricing", "الاشتراك"), t("List your rooms with ProHost Premium.", "اعرض غرفك مع ProHost Premium."), t("Space owners publish and manage their listings with one simple subscription, with no lock-in and no commission on bookings.", "ينشر أصحاب المساحات إعلاناتهم ويديرونها باشتراك واحد بسيط، من دون التزام طويل ولا عمولة على الحجوزات."), true)}
    <div class="price">
      <div class="plan hl">
        <span class="ribbon">${t("FOR SPACE OWNERS", "لأصحاب المساحات")}</span>
        <h3>ProHost Premium</h3>
        <div class="big">${t("Monthly <span>or yearly</span>", "شهري <span>أو سنوي</span>")}</div>
        <p class="fine">${t("Premium · 1 listing or Premium · Unlimited, billed by Google Play or the App Store. Your store shows the price, in your currency, before you confirm.", "Premium · إعلان واحد أو Premium · إعلانات غير محدودة، عبر Google Play أو App Store. يعرض المتجر السعر بعملتك قبل أن تؤكّد.")}</p>
        <ul>${li(t("Publish your spaces and every room in them", "انشر مساحاتك وكل غرفة فيها"), t("Hourly, shift, daily, monthly and per-attendee pricing", "تسعير بالساعة والمناوبة واليوم والشهر ولكل شخص"), t("Request inbox, live availability and no double bookings", "كل الطلبات في مكان واحد، وتوفّر مباشر، ولا حجز مزدوج"), t("Change prices anytime with automatic tenant notices", "غيّر الأسعار متى شئت مع إشعار تلقائي للمستأجرين"), t("Bookings, earnings and occupancy for your spaces", "الحجوزات والأرباح ونسبة الإشغال لمساحاتك"), t("Cancel anytime in your store", "ألغِ في أي وقت من المتجر"))}</ul>
        <a class="btn btn-orange" href="${get("pricing")}">${t("Get ProHost Premium", "اشترك في ProHost Premium")}</a>
      </div>
      <div class="plan">
        <h3>${t("For professionals", "للمهنيين")}</h3>
        <div class="big">${t("Only the time <span>you need</span>", "فقط الوقت <span>الذي تحتاجه</span>")}</div>
        <p class="fine">${t("Therapists, doctors, trainers, coaches, consultants and freelancers. You agree and settle the room's price directly with the host.", "معالجون وأطباء ومدرّبون وكوتش واستشاريون ومستقلّون. تتفق مع المضيف على سعر الغرفة وتدفعه له مباشرة.")}</p>
        <ul>${li(t("Search spaces on a live map", "ابحث عن المساحات على خريطة مباشرة"), t("Book by the hour, shift, day or month", "احجز بالساعة أو بالمناوبة أو باليوم أو بالشهر"), t("See which hours are open and the total before you send", "اعرف الأوقات المتاحة والمجموع قبل الإرسال"), t("Save your favourite spaces and book again", "احفظ مساحاتك المفضّلة واحجز من جديد"), t("Track your rentals and add payment reminders", "تابع إيجاراتك وأضف تذكيرات الدفع"))}</ul>
        <a class="btn btn-steel" href="${get("pricing_pros")}">${t("Find a room", "ابحث عن غرفة")}</a>
      </div>
    </div>
    <p class="fine center note-line">${t(`Subscriptions are billed and renewed by Google Play or the App Store until you cancel in your store (Google Play › Payments &amp; subscriptions, or iPhone Settings › your name › Subscriptions). <a href="/terms#premium">Subscription terms</a>.`, `تُحتسب الاشتراكات وتُجدَّد عبر Google Play أو App Store إلى أن تلغيها من المتجر (Google Play ‹ الدفعات والاشتراكات، أو إعدادات iPhone ‹ اسمك ‹ الاشتراكات). <a href="/terms#premium" hreflang="en">شروط الاشتراك</a>.`)}</p>
  </div>
</section>

<section id="pros" class="white">
  <div class="wrap pros">
    <div class="phone3d" data-phone3d aria-hidden="true"><img src="/img/3d/phone-${ar ? "ar" : "en"}.webp?v=${V}" alt="" width="900" height="900" loading="lazy" decoding="async" draggable="false">
      <span class="phone3d-chip c1">${t("Rooms near you on a map", "غرف قربك على الخريطة")}</span><span class="phone3d-chip c2">${t("Book only the hours you need", "احجز الساعات التي تحتاجها فقط")}</span></div>
    <div>
      <span class="eyebrow">${t("For professionals", "للمهنيين")}</span>
      <h2>${t("You need a space, not a lease.", "تحتاج مساحة، لا عقد إيجار.")}</h2>
      <p class="say">${t("Psychologists who see clients two mornings a week. Trainers with 18 people on Saturday. Coaches with two sessions today. ProHost lets you book exactly the time you need.", "أخصائي نفسي يستقبل مراجعيه صباحَين في الأسبوع. مدرّب مع 18 شخصاً يوم السبت. كوتش عنده جلستان اليوم. مع ProHost تحجز الوقت الذي تحتاجه بالضبط.")}</p>
      <ul>${li(t("Clinics, therapy rooms, offices, coworking desks, classrooms and meeting rooms on one map", "عيادات وغرف علاج ومكاتب ومساحات مشتركة وصفوف وقاعات اجتماعات على خريطة واحدة"), t("Pick all your dates in one request, up to 31", "اختر كل تواريخك في طلب واحد، حتى 31 تاريخاً"), t("Ask the host on WhatsApp before you book", "اسأل المضيف على واتساب قبل أن تحجز"))}</ul>
      <a class="btn btn-steel" href="${get("pros")}">${t("Find a room", "ابحث عن غرفة")}</a>
    </div>
  </div>
</section>

<section id="faq">
  <div class="wrap">
    ${head(t("FAQ", "أسئلة شائعة"), t("Questions from space owners", "أسئلة من أصحاب المساحات"), "", true)}
    <div class="faq">${FAQ.map(([q, a], i) => `<details${i ? "" : " open"}><summary>${p(q)}</summary><p>${p(a)}</p></details>`).join("\n      ")}</div>
  </div>
</section>

<section id="contact" class="white">
  <div class="wrap contact">
    <div class="contact-side">
      <span class="eyebrow">${t("Contact", "تواصل معنا")}</span>
      <h2>${t("Have a space to list? Let's talk.", "عندك مساحة للعرض؟ لنتحدّث.")}</h2>
      <p class="say">${t("Medical centers, clinics, therapy practices, coworking spaces, training centers, hotels and offices: tell us about your space and our team will help you set it up.", "مراكز طبية وعيادات وعيادات نفسية ومساحات عمل مشتركة ومراكز تدريب وفنادق ومكاتب: أخبرنا عن مساحتك، وفريقنا يساعدك على إعدادها.")}</p>
      <div class="card">${ico("mail")}<div><b>${t("Email us", "راسلنا")}</b><br><a href="mailto:admin@pro-host.tech" dir="ltr">admin@pro-host.tech</a></div></div>
      <div class="card">${ico("phone")}<div><b>${t("Get the app", "حمّل التطبيق")}</b><br><a href="${get("contact")}" dir="ltr">pro-host.tech/get</a></div></div>
    </div>
    <form class="form" id="contactForm" novalidate>
      <div class="row2">
        <div><label for="cf_name">${t("Name *", "الاسم *")}</label><input id="cf_name" name="name" autocomplete="name" required maxlength="100"></div>
        <div><label for="cf_email">${t("Email *", "البريد الإلكتروني *")}</label><input id="cf_email" name="email" type="email" dir="ltr" autocomplete="email" required maxlength="254"></div>
      </div>
      <div class="row2">
        <div><label for="cf_phone">${t("Phone / WhatsApp", "الهاتف / واتساب")}</label><input id="cf_phone" name="phone" type="tel" dir="ltr" autocomplete="tel" maxlength="40"></div>
        <div><label for="cf_org">${t("Organization", "المؤسسة")}</label><input id="cf_org" name="organization" autocomplete="organization" maxlength="120"></div>
      </div>
      <label for="cf_role">${t("I am a…", "أنا…")}</label>
      <select id="cf_role" name="role">${[["Hotel", "فندق"], ["Medical center", "مركز طبي"], ["Clinic", "عيادة"], ["Training center", "مركز تدريب"], ["Coworking / business center", "مساحة عمل مشتركة / مركز أعمال"], ["Therapy practice", "عيادة نفسية"], ["Office owner", "صاحب مكتب"], ["Property owner", "مالك عقار"], ["Professional (renting space)", "مهني (أبحث عن مساحة)"], ["Other", "غير ذلك"]].map((x) => opt(x[0], p(x))).join("")}</select>
      <label for="cf_msg">${t("Message *", "الرسالة *")}</label>
      <textarea id="cf_msg" name="message" required maxlength="4000" placeholder="${t("Tell us about your space: type, location, rooms, and when it's free.", "أخبرنا عن مساحتك: نوعها وموقعها وغرفها ومتى تكون فارغة.")}"></textarea>
      <div class="hp" aria-hidden="true"><label for="cf_web">Website</label><input id="cf_web" name="website" tabindex="-1" autocomplete="off"></div>
      <label class="check"><input type="checkbox" name="subscribe" id="cf_sub"> <span>${t("Send me ProHost news and offers. You can unsubscribe any time.", "أرسلوا لي أخبار ProHost وعروضه. يمكنني إلغاء الاشتراك في أي وقت.")}</span></label>
      <button class="btn btn-orange wide" type="submit">${t("Send message", "أرسل الرسالة")}</button>
      <p class="status" id="cf_status" role="status" aria-live="polite"></p>
      <p class="fine">${t(`We use your details to answer you and, if you tick the box, to send you ProHost news. See our <a href="${privacy}>Privacy Policy</a>.`, `نستخدم بياناتك لنجيبك، ولنرسل لك أخبار ProHost إذا وضعت العلامة. اطّلع على <a href="${privacy}>سياسة الخصوصية</a>.`)}</p>
    </form>
  </div>
</section>

<section>
  <div class="wrap">
    <div class="final">
      <div>
        <h2>${t("List your space on ProHost.", "اعرض مساحتك على ProHost.")}</h2>
        <p>${t("Publish your rooms with ProHost Premium, monthly or yearly. Or leave your email to get ProHost news and tips for hosts.", "انشر غرفك مع ProHost Premium، شهرياً أو سنوياً. أو اترك بريدك لتصلك أخبار ProHost ونصائح للمضيفين.")}</p>
        <a class="btn btn-white" href="${get("final")}">${t("Get ProHost Premium", "اشترك في ProHost Premium")}</a>
      </div>
      <form class="sub" id="subForm" novalidate>
        <label for="sf_email">${t("Get ProHost news", "لتصلك أخبار ProHost")}</label>
        <input id="sf_email" name="email" type="email" dir="ltr" placeholder="${t("Your email", "بريدك الإلكتروني")}" autocomplete="email" required maxlength="254">
        <select id="sf_role" name="role" aria-label="${t("I am a", "أنا")}">${opt("Property owner", t("I have a space to rent", "عندي مساحة للإيجار"))}${opt("Professional (renting space)", t("I'm looking for a space", "أبحث عن مساحة"))}${opt("Other", t("Other", "غير ذلك"))}</select>
        <div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div>
        <button class="btn" type="submit">${t("Subscribe", "اشترك")}</button>
        <p class="status" id="sf_status" role="status" aria-live="polite"></p>
      </form>
    </div>
  </div>
</section>
<section id="find">
  <div class="wrap">
    ${head(t("Popular on ProHost", "الأكثر بحثاً على ProHost"), t("Find or list a space", "ابحث عن مساحة أو اعرض مساحتك"))}
    <div class="chips">${[["/clinic-room-rental", "Clinic room for rent by the hour", "عيادة للإيجار بالساعة"], ["/therapy-room-rental", "Therapy room rental by the hour", "غرفة علاج نفسي بالساعة"], ["/meeting-room-rental", "Meeting &amp; conference rooms", "قاعات اجتماعات ومؤتمرات"], ["/training-room-rental", "Training rooms &amp; classrooms", "قاعات تدريب وصفوف"], ["/coworking-space-rental", "Coworking spaces &amp; hot desks", "مساحات عمل مشتركة"], ["/office-space-by-the-hour", "Offices &amp; desks by the hour", "مكاتب بالساعة"], ["/list-your-space", "Rent out your space", "أجّر مساحتك"]].map(([href, en, arabic]) => `<a class="chip" href="${href}"${ar ? ` hreflang="en"` : ""}>${t(en, arabic)}</a>`).join("")}<a class="chip" href="${ar ? "/" : "/ar"}" lang="${ar ? "en" : "ar"}">${ar ? "Rooms by the hour" : "تأجير عيادات وقاعات بالساعة"}</a></div>
  </div>
</section>
</main>

<footer class="site">
  <div class="wrap">
    <div class="foot">
      <div class="about">
        <a class="brand" href="${ar ? "/ar" : "/"}" aria-label="ProHost" dir="ltr"><img class="mark" src="/logo.png" alt="" width="34" height="34"><span>Pro<i>Host</i></span></a>
        <p>${t("Rent and book clinics, therapy rooms, offices, coworking spaces, classrooms and meeting rooms by the hour, shift, day, month or per attendee.", "تأجير وحجز العيادات وغرف العلاج والمكاتب ومساحات العمل المشتركة والصفوف وقاعات الاجتماعات، بالساعة أو بالمناوبة أو باليوم أو بالشهر أو لكل شخص.")}</p>
      </div>
      <nav aria-label="${t("Footer", "روابط أسفل الصفحة")}">
        <a href="${get("footer")}">${t("Get the app", "حمّل التطبيق")}</a><a href="#premium">Premium</a>${top.footer}<a href="#contact">${t("Contact", "تواصل معنا")}</a>
        ${[["/clinic-room-rental", "Clinic rooms", "عيادات"], ["/therapy-room-rental", "Therapy rooms", "غرف علاج"], ["/meeting-room-rental", "Meeting rooms", "قاعات اجتماعات"], ["/office-space-by-the-hour", "Offices", "مكاتب"], ["/list-your-space", "List your space", "اعرض مساحتك"]].map(([href, en, arabic]) => `<a href="${href}"${ar ? ` hreflang="en"` : ""}>${t(en, arabic)}</a>`).join("")}${ar ? `<a href="/" lang="en">English</a>` : `<a href="/ar" lang="ar">العربية</a>`}
        <a href="${privacy}>${t("Privacy Policy", "سياسة الخصوصية")}</a>${[[ar ? "/terms-ar" : "/terms", "Terms of Use", "شروط الاستخدام"], [ar ? "/terms-ar#premium" : "/terms#premium", "Subscription &amp; cancellation", "الاشتراك والإلغاء"], ["/delete-account", "Delete account", "حذف الحساب"]].map(([href, en, arabic]) => `<a href="${href}"${ar && !href.startsWith("/terms-ar") ? ` hreflang="en"` : ""}>${t(en, arabic)}</a>`).join("")}
      </nav>
    </div>
    <div class="copy"><span>© <span id="yr">2027</span> ${t(`ProHost, operated by <span lang="ar" dir="rtl">جورج خليل النجار</span> (Georges Khalil El Najjar)`, `ProHost، يديره جورج خليل النجار`)} · <a href="mailto:admin@pro-host.tech" dir="ltr">admin@pro-host.tech</a></span><span><a href="/academy" rel="nofollow">${t("Academy", "الأكاديمية")}</a> · <a href="/admin" rel="nofollow">${t("Admin", "الإدارة")}</a></span></div>
  </div>
</footer>
<script src="/home.js?v=${V}" defer></script>${top.end ? "\n" + top.end : ""}
</body>
</html>
`;
  return html;
}
module.exports = { home, V, ROOMS };
