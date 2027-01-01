#!/usr/bin/env node
// Builds the pro-host.tech search landing pages (English + Arabic) from seo-pages.js into public/.
// Run after editing copy:  node scripts/website/build-seo-pages.js
const fs = require("fs");
const path = require("path");
const { PAGES, AR, LEGACY_SLUGS } = require("./seo-pages");

const SITE = "https://pro-host.tech";
const PUB = path.join(__dirname, "..", "..", "public");
/** Cache-busting version of /home3d.css and /home3d.js (the interactive building on / and /ar); bump it with every change to them. */
const HOME3D_VERSION = "20261210";
const PLAY = "https://play.google.com/store/apps/details?id=app.geonajjar.prohost";
const APP_STORE = "https://apps.apple.com/app/id6831983164";
const APPLE_APP_ID = "6831983164";
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const strip = (s) => s.replace(/<[^>]+>/g, "");
const bySlug = Object.fromEntries(PAGES.map((p) => [p.slug, p]));
const NAV_LABEL = {
  "clinic-room-rental": "Clinic rooms", "therapy-room-rental": "Therapy rooms", "meeting-room-rental": "Meeting rooms",
  "training-room-rental": "Training rooms", "coworking-space-rental": "Coworking spaces", "office-space-by-the-hour": "Offices & desks",
  "list-your-space": "List your space",
};
const getUrl = (medium, slug) => `/get?utm_source=website&amp;utm_medium=${medium}&amp;utm_campaign=seo_${slug.replace(/-/g, "_")}`;
const PLAY_SVG = `<svg width="26" height="28" viewBox="0 0 26 28" aria-hidden="true"><path d="M1.2.5 14.6 14 1.2 27.5c-.5-.3-.8-.9-.8-1.6V2.1c0-.7.3-1.3.8-1.6z" fill="#00D7FE"/><path d="M19.1 9.5 14.6 14 1.2.5c.2-.1.4-.2.7-.2.3 0 .6.1.9.2l16.3 9z" fill="#00F076"/><path d="M19.1 18.5 2.8 27.7c-.3.2-.6.2-.9.2-.3 0-.5-.1-.7-.2L14.6 14l4.5 4.5z" fill="#FF3A44"/><path d="M24.6 14c0 .6-.3 1.2-.9 1.5l-4.6 3L14.6 14l4.5-4.5 4.6 3c.6.3.9.9.9 1.5z" fill="#FFD500"/></svg>`;
const APPLE_SVG = `<svg width="24" height="28" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>`;
/** The two store badges (same `.play` style); both go to the smart link /get, which sends each phone to its store. */
const storeBadges = (href, ar) =>
  `<a class="play" href="${href}" aria-label="${ar ? "حمّل ProHost من Google Play" : "Get ProHost on Google Play"}">${PLAY_SVG}<span><small>GET IT ON</small><b>Google Play</b></span></a>\n      <a class="play" href="${href}" aria-label="${ar ? "حمّل ProHost من App Store" : "Download ProHost on the App Store"}">${APPLE_SVG}<span><small>DOWNLOAD ON THE</small><b>App Store</b></span></a>`;

const ORG = { "@type": "Organization", "@id": `${SITE}/#org`, name: "ProHost", url: `${SITE}/`, logo: `${SITE}/logo.png`, email: "admin@pro-host.tech",
  sameAs: [PLAY, APP_STORE] };

const WEBSITE = { "@type": "WebSite", "@id": `${SITE}/#site`, url: `${SITE}/`, name: "ProHost", inLanguage: ["en", "ar"], publisher: { "@id": `${SITE}/#org` } };

function head({ lang, dir, title, description, keywords, canonical, image, imageAlt, ld, alternates, robots, extraHead }) {
  return `<!DOCTYPE html>
<html lang="${lang}"${dir ? ` dir="${dir}"` : ""}>
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta name="keywords" content="${esc(keywords)}">
<meta name="robots" content="${robots || "index, follow, max-image-preview:large"}">
<link rel="canonical" href="${canonical}">
${(alternates || []).map(([hl, href]) => `<link rel="alternate" hreflang="${hl}" href="${href}">`).join("\n")}
<meta property="og:type" content="website">
<meta property="og:site_name" content="ProHost">
<meta property="og:locale" content="${lang === "ar" ? "ar_AR" : "en_US"}">
<meta property="og:locale:alternate" content="${lang === "ar" ? "en_US" : "ar_AR"}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${image}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${esc(imageAlt || title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(description)}">
<meta name="twitter:image" content="${image}">
<meta name="twitter:image:alt" content="${esc(imageAlt || title)}">
<meta name="theme-color" content="#1C2A40">
<meta name="apple-itunes-app" content="app-id=${APPLE_APP_ID}">
<link rel="icon" type="image/png" href="/logo.png">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@600;700;800&family=Inter:wght@400;500;600${lang === "ar" ? "&family=Cairo:wght@400;600;700;800" : ""}&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/landing.css">${extraHead || ""}
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": ld })}</script>
</head>`;
}

const header = (ar) => `<header class="top"><div class="wrap nav">
  <a class="brand" href="${ar ? "/ar" : "/"}" aria-label="ProHost"><img class="mark" src="/logo.png" alt="ProHost logo" width="34" height="34"><span>Pro<i>Host</i></span></a>
  <nav aria-label="${ar ? "القائمة" : "Main"}">${ar
    ? `<a href="#rooms">المساحات</a><a href="#how">كيف يعمل</a><a href="#hosts">لأصحاب المساحات</a><a href="#faq">أسئلة</a><a href="/" hreflang="en" lang="en">English</a>`
    : `<a href="/clinic-room-rental">Clinics</a><a href="/therapy-room-rental">Therapy rooms</a><a href="/meeting-room-rental">Meeting rooms</a><a href="/list-your-space">List your space</a><a href="/ar" hreflang="ar" lang="ar">العربية</a>`}</nav>
  <a class="btn btn-orange" href="/get?utm_source=website&amp;utm_medium=header&amp;utm_campaign=seo">${ar ? "حمّل التطبيق" : "Get the app"}</a>
</div></header>`;

function footer(ar) {
  const links = PAGES.map((p) => `<a href="/${p.slug}">${NAV_LABEL[p.slug]}</a>`).join("");
  return `<footer class="site"><div class="wrap">
  <div class="foot">
    <div style="max-width:340px"><a class="brand" href="/"><img class="mark" src="/logo.png" alt="" width="34" height="34"><span>Pro<i>Host</i></span></a>
      <p style="margin-top:.8rem">${ar ? "احجز وأجّر العيادات وغرف العلاج والمكاتب ومساحات العمل المشتركة وقاعات التدريب والاجتماعات، بالساعة أو بالدوام أو باليوم أو بالشهر أو حسب عدد المشاركين." : "Rent and book clinics, therapy rooms, offices, coworking spaces, classrooms and meeting rooms, by the hour, shift, day, month or per attendee."}</p></div>
    <nav aria-label="Popular searches" class="fcol"><b>${ar ? "مساحات" : "Find a space"}</b>${links}<a href="/ar" lang="ar">العربية</a></nav>
    <nav aria-label="Company" class="fcol"><b>ProHost</b><a href="/">Home</a><a href="/#premium">Premium</a><a href="/refer?lang=${ar ? "ar" : "en"}&amp;utm_source=website">${ar ? "اكسب المال من إحالاتك" : "Make money by referring"}</a><a href="/#contact">Contact</a><a href="/privacy">Privacy Policy</a><a href="/terms">Terms of Use</a><a href="/delete-account">Delete account</a></nav>
  </div>
  <div class="copy"><span>© 2026 ProHost, operated by <span lang="ar" dir="rtl">جورج خليل النجار</span> (Georges Khalil El Najjar) · admin@pro-host.tech</span></div>
</div></footer>`;
}

function page(p) {
  const url = `${SITE}/${p.slug}`;
  const image = `${SITE}/img/og/${p.slug}.jpg`;
  const hosts = p.audience === "hosts";
  const ld = [
    ORG, WEBSITE,
    { "@type": "WebPage", "@id": `${url}#page`, url, name: p.title, description: p.description, inLanguage: "en", isPartOf: { "@id": `${SITE}/#site` },
      about: { "@type": "Service", serviceType: strip(p.h1), provider: { "@id": `${SITE}/#org` } },
      primaryImageOfPage: { "@type": "ImageObject", url: image, width: 1200, height: 630 }, breadcrumb: { "@id": `${url}#bc` } },
    { "@type": "BreadcrumbList", "@id": `${url}#bc`, itemListElement: [
      { "@type": "ListItem", position: 1, name: "ProHost", item: `${SITE}/` },
      { "@type": "ListItem", position: 2, name: NAV_LABEL[p.slug], item: url }] },
    { "@type": "FAQPage", mainEntity: p.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) },
  ];
  const html = `${head({ lang: "en", title: p.title, description: p.description, keywords: p.keywords, canonical: url, image, imageAlt: p.imgAlt, ld,
    alternates: [["en", url], ["ar", `${SITE}/ar`], ["x-default", url]] })}
<body>
${header(false)}
<main>
<nav class="crumbs wrap" aria-label="Breadcrumb"><a href="/">ProHost</a> <span aria-hidden="true">›</span> <span>${NAV_LABEL[p.slug]}</span></nav>
<section class="hero"><div class="wrap hero-grid">
  <div>
    <span class="eyebrow">${p.eyebrow}</span>
    <h1>${p.h1}</h1>
    <p class="lead">${p.lead}</p>
    <div class="ctas">
      ${storeBadges(getUrl("hero", p.slug), false)}
      <a class="btn btn-outline" href="${hosts ? "/#contact" : "#how"}">${hosts ? "Talk to our team" : "How it works"}</a>
    </div>
    <ul class="ticks">${(hosts ? ["Monthly or yearly Premium", "No booking commission", "Cancel anytime in your store"] : ["Free for professionals", "Phone-verified community", "Live availability"]).map((t) => `<li>${t}</li>`).join("")}</ul>
  </div>
  <img class="hero-img" src="/img/${p.img}.jpg" alt="${esc(p.imgAlt)}" width="640" height="800" fetchpriority="high">
</div></section>

<section><div class="wrap">
  <div class="sec-head"><span class="eyebrow">Why ProHost</span><h2>${hosts ? "Fill the hours your rooms sit empty" : "Book exactly the time you need"}</h2></div>
  <div class="grid4">${p.why.map(([t, d]) => `<article class="feat"><h3>${t}</h3><p>${d}</p></article>`).join("")}</div>
</div></section>

<section id="how" class="white"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">How it works</span><h2>${hosts ? "From empty room to accepted booking in three steps" : "From search to confirmed booking in three steps"}</h2></div>
  <ol class="steps">${(hosts
    ? [["List your space", "Add photos, rooms, amenities and opening hours. Your listing appears on the ProHost map for professionals nearby."],
       ["Set how each room is rented", `Choose ${p.modes.join(", ").toLowerCase()} pricing, room by room, and change prices whenever you need.`],
       ["Accept requests", "Requests land in one inbox with every detail. Accept in a tap, talk on WhatsApp, and your availability updates itself."]]
    : [["Search the map", "Open ProHost, filter by space type, room and pricing formula, and see what is available in your area."],
       ["Pick your slots", "Open a room, check its live availability and choose the days and hours you need. The total is shown before you send."],
       ["Get confirmed", "The host accepts your request in the app. Track it in My Rentals, message the host on WhatsApp and add payment reminders."]])
    .map(([t, d]) => `<li><h3>${t}</h3><p>${d}</p></li>`).join("")}</ol>
  <div class="modes"><b>Ways to rent:</b> ${p.modes.map((m) => `<span class="chip">${m}</span>`).join("")}</div>
</div></section>

<section><div class="wrap two">
  <div><span class="eyebrow">${hosts ? "Who lists on ProHost" : "Who books on ProHost"}</span><h2 class="h2s">${hosts ? "Built for every kind of space" : "Made for independent professionals"}</h2>
    <ul class="list">${p.who.map((w) => `<li>${w}</li>`).join("")}</ul></div>
  <div><span class="eyebrow">Where</span><h2 class="h2s">${hosts ? "Found by professionals near your space" : "Spaces near you"}</h2>
    <p class="muted">${hosts ? "Every listing appears on a live map, so professionals searching in your area see your rooms and their live availability." : "Every listing appears on a live map. Search your area, filter by space type and pricing, and see which rooms are free right now."}</p>
    <p class="fine" style="margin-top:.8rem">Availability changes daily. Open the map in the app to see the spaces listed near you right now.</p></div>
</div></section>

<section id="faq" class="white"><div class="wrap">
  <div class="sec-head center"><span class="eyebrow">FAQ</span><h2>Frequently asked questions</h2></div>
  <div class="faq">${p.faq.map(([q, a], i) => `<details${i ? "" : " open"}><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
</div></section>

<section><div class="wrap">
  <div class="final"><div><h2>${hosts ? "List your space on ProHost." : "Find your next room on ProHost."}</h2>
    <p>${hosts ? "Publish your rooms with ProHost Premium, monthly or yearly, billed by Google Play or the App Store. Your store shows the price before you confirm; cancel anytime in your store." : "Free to download and free to book, on Google Play and the App Store. Search the map, check live availability and send your request in minutes."}</p></div>
    <a class="btn btn-white" href="${getUrl("final", p.slug)}">${hosts ? "Get ProHost Premium" : "Get the ProHost app"}</a></div>
  <div class="related"><b>Related:</b> ${p.related.map((s) => `<a href="/${s}">${esc(strip(bySlug[s].h1))}</a>`).join("")}</div>
</div></section>
</main>
${footer(false)}
</body>
</html>
`;
  fs.writeFileSync(path.join(PUB, `${p.slug}.html`), html);
}

function arabic() {
  const url = `${SITE}/ar`;
  const faq = [
    ["هل يمكنني استئجار عيادة لبضع ساعات فقط في الأسبوع؟", "نعم. كثير من العيادات على ProHost معروضة بالدوام أو بالساعة، فتحجز مثلاً صباح الاثنين والخميس فقط، ويظهر لك المجموع قبل إرسال الطلب."],
    ["هل الحجز مجاني للمهنيين؟", "نعم. البحث والحجز على ProHost مجانيان للمهنيين، وتدفع ثمن الغرفة مباشرة لصاحب المساحة."],
    ["هل ProHost متاح على iPhone؟", "نعم. ProHost متاح على App Store لأجهزة iPhone وعلى Google Play لأجهزة Android. حمّله من pro-host.tech/get."],
    ["كيف أتواصل مع صاحب المساحة؟", "من صفحة المساحة اضغط على زر واتساب لتسأل عن التجهيزات أو الموقف قبل الحجز، من دون أن يُنشر رقم صاحب المساحة."],
    ["كم يكلّف عرض مساحتي على ProHost؟", "نشر المساحات وإدارتها جزء من اشتراك ProHost Premium الشهري أو السنوي عبر Google Play أو App Store. اختر Premium · إعلان واحد أو Premium · إعلانات غير محدودة. يعرض المتجر السعر بعملتك قبل التأكيد، ويمكنك الإلغاء في أي وقت من المتجر."],
    ["هل يأخذ ProHost عمولة على الحجوزات؟", "لا. ProHost لا يأخذ عمولة ولا يعالج المدفوعات بينك وبين المهني، وتتفقان على الدفع مباشرة."],
  ];
  const ld = [ORG, WEBSITE,
    { "@type": "WebPage", "@id": `${url}#page`, url, name: AR.title, description: AR.description, inLanguage: "ar", isPartOf: { "@id": `${SITE}/#site` } },
    { "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }];
  const rooms = [
    ["medical", "عيادات للايجار بالساعة أو بالدوام", "للأطباء وأطباء الأسنان وأخصائيي التغذية والعلاج الفيزيائي: غرف عيادات داخل مراكز طبية وعيادات خاصة."],
    ["therapy", "غرف علاج نفسي واستشارات", "للمعالجين النفسيين والمستشارين والمدرّبين: غرف هادئة وخاصة تحجزها لساعات جلساتك فقط."],
    ["meeting", "قاعات اجتماعات ومؤتمرات", "قاعات في فنادق ومراكز أعمال ومساحات عمل مشتركة، بالساعة أو باليوم أو حسب عدد المشاركين."],
    ["classroom", "قاعات تدريب وصفوف", "للمدرّبين ومراكز الدورات: صفوف متاحة في المساء وعطلة نهاية الأسبوع، مع تسعير حسب عدد المتدرّبين."],
    ["cowork", "مساحات عمل مشتركة (كووركينغ)", "للمستقلين والعاملين عن بُعد والشركات الناشئة: مقعد ليوم واحد أو مكتب ثابت بالشهر، مع إنترنت وكهرباء احتياطية."],
    ["office", "مكاتب خاصة ومكاتب مشتركة", "للمستقلين والاستشاريين والفرق الصغيرة: مكتب باليوم أو مقعد بالشهر من دون عقد طويل."],
  ];
  const html = `${head({ lang: "ar", dir: "rtl", title: AR.title, description: AR.description, keywords: AR.keywords, canonical: url, image: `${SITE}/img/og-hero.jpg`, imageAlt: "ProHost: تأجير العيادات والمكاتب والقاعات بالساعة", ld,
    alternates: [["ar", url], ["en", `${SITE}/`], ["x-default", `${SITE}/`]], extraHead: `\n<link rel="stylesheet" href="/home3d.css?v=${HOME3D_VERSION}">` })}
<body class="rtl">
${header(true)}
<main>
<section class="hero"><div class="wrap hero-grid">
  <div>
    <span class="eyebrow">للمهنيين ولأصحاب المساحات</span>
    <h1>عيادة أو مكتب أو قاعة… <em>بالساعة</em> أو بالدوام أو بالشهر</h1>
    <p class="lead">ProHost تطبيق لحجز وتأجير مساحات العمل: عيادات، غرف علاج نفسي، مكاتب، مساحات عمل مشتركة، وقاعات اجتماعات وتدريب. احجز الوقت الذي تحتاجه فقط، أو اعرض غرفك الفارغة واربح منها.</p>
    <div class="ctas">
      ${storeBadges("/get?utm_source=website&amp;utm_medium=hero&amp;utm_campaign=seo_ar", true)}
      <a class="btn btn-outline" href="#hosts">لأصحاب المساحات</a>
    </div>
    <ul class="ticks"><li>مجاني للمهنيين</li><li>أرقام هاتف موثّقة</li><li>توفّر مباشر من دون حجز مزدوج</li></ul>
  </div>
  <div class="hero-visual b3-panel" data-building>
    <!-- /home3d.js puts the interactive 3D building here (the same one as the English home page); without JS the photo stays. -->
    <img class="hero-img" src="/img/clinic.jpg" alt="غرفة عيادة للايجار بالساعة عبر ProHost" width="640" height="800" loading="lazy">
  </div>
</div></section>

<section id="rooms"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">ماذا تجد على ProHost</span><h2>مساحات عمل لكل مهنة</h2></div>
  <div class="cards3">${rooms.map(([img, t, d]) => `<article class="rcard"><img src="/img/${img}.jpg" alt="${esc(t)}" width="640" height="800" loading="lazy"><div><h3>${t}</h3><p>${d}</p></div></article>`).join("")}</div>
</div></section>

<section id="how" class="white"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">كيف يعمل</span><h2>من البحث إلى الحجز المؤكد بثلاث خطوات</h2></div>
  <ol class="steps"><li><h3>ابحث على الخريطة</h3><p>افتح ProHost وفلتر حسب نوع المساحة والغرفة وطريقة التسعير، وشاهد ما هو متاح في منطقتك.</p></li>
    <li><h3>اختر أوقاتك</h3><p>افتح الغرفة، تحقق من التوفّر المباشر، واختر الأيام والساعات. يظهر المجموع قبل الإرسال.</p></li>
    <li><h3>احصل على التأكيد</h3><p>يقبل صاحب المساحة طلبك في التطبيق. تابعه في «إيجاراتي» وتواصل عبر واتساب وأضف تذكيرات الدفع.</p></li></ol>
  <div class="modes"><b>طرق الإيجار:</b> <span class="chip">بالساعة</span><span class="chip">بالدوام</span><span class="chip">باليوم</span><span class="chip">بالشهر</span><span class="chip">حسب عدد المشاركين</span></div>
</div></section>

<section id="hosts"><div class="wrap two">
  <div><span class="eyebrow">لأصحاب المساحات</span><h2 class="h2s">غرفك فارغة جزءاً من الأسبوع؟ أجّرها.</h2>
    <p class="muted">مراكز طبية وعيادات خاصة وعيادات علاج نفسي ومساحات عمل مشتركة ومراكز تدريب وفنادق ومكاتب تعرض غرفها على ProHost لتملأ الساعات الفارغة مع مهنيين موثّقين. خمس طرق للتأجير لكل غرفة، صندوق طلبات واحد، توفّر مباشر يمنع الحجز المزدوج، وتغيير الأسعار في أي وقت مع إشعار المستأجرين تلقائياً.</p>
    <a class="btn btn-orange" style="margin-top:1rem" href="/get?utm_source=website&amp;utm_medium=hosts_ar&amp;utm_campaign=seo_ar">اعرض مساحتك مع ProHost Premium</a></div>
  <div><span class="eyebrow">الموقع</span><h2 class="h2s">مساحات قريبة منك</h2>
    <p class="muted">تظهر كل مساحة على خريطة مباشرة، فتبحث في منطقتك وتفلتر حسب نوع المساحة وطريقة التسعير، وترى الغرف المتاحة الآن.</p>
    <p class="fine" style="margin-top:.8rem">يتغيّر التوفّر يومياً. افتح الخريطة في التطبيق لترى المساحات المعروضة قربك الآن.</p></div>
</div></section>

<section id="refer" style="padding-block:2.5rem">
  <div class="wrap">
    <div style="background:#E3F4EA;color:#14532F;border:1px solid #BFE3CD;border-radius:24px;padding:clamp(1.3rem,4vw,2.4rem);display:flex;flex-wrap:wrap;gap:1.4rem;align-items:center;justify-content:space-between">
      <div style="flex:1 1 20rem"><span class="eyebrow" style="color:#1E7A46">برنامج حوافز ProHost</span><h2 style="font-size:clamp(1.6rem,3vw,2.2rem);margin:.4rem 0;color:#14532F">اكسب المال من إحالاتك</h2><p>شارك كودك مع من قد يفيده ProHost. تكسب عندما يدفع ثمن اشتراك. النتائج غير مضمونة.</p></div>
      <div style="flex:1 1 20rem"><ol style="display:flex;flex-wrap:wrap;gap:.6rem;list-style:none;margin:0 0 1rem;padding:0"><li style="background:#fff;border-radius:14px;padding:.7rem .4rem;font-weight:700;flex:1 1 5rem;text-align:center">شارك كودك</li><li style="background:#fff;border-radius:14px;padding:.7rem .4rem;font-weight:700;flex:1 1 5rem;text-align:center">يشتركون</li><li style="background:#fff;border-radius:14px;padding:.7rem .4rem;font-weight:700;flex:1 1 5rem;text-align:center">تكسب</li></ol>
        <a class="btn" style="background:#1E7A46;color:#fff" href="/refer?lang=ar&amp;utm_source=website">قدّم طلب انضمام</a></div>
    </div>
  </div>
</section>

<section id="faq" class="white"><div class="wrap">
  <div class="sec-head center"><span class="eyebrow">أسئلة شائعة</span><h2>أسئلة وأجوبة</h2></div>
  <div class="faq">${faq.map(([q, a], i) => `<details${i ? "" : " open"}><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
</div></section>

<section><div class="wrap"><div class="final"><div><h2>حمّل ProHost اليوم</h2><p>مجاني للتنزيل ومجاني للحجز، على Google Play وApp Store. ولأصحاب المساحات: ProHost Premium باشتراك شهري أو سنوي.</p></div>
  <a class="btn btn-white" href="/get?utm_source=website&amp;utm_medium=final&amp;utm_campaign=seo_ar">حمّل التطبيق</a></div></div></section>
</main>
${footer(true)}
<script src="/home3d.js?v=${HOME3D_VERSION}" defer></script>
</body>
</html>
`;
  fs.writeFileSync(path.join(PUB, "ar.html"), html);
}

/** /partner: the strategic-partner offer linked from the introduction email. Not in the sitemap and noindex: it is shared by link. */
function partner() {
  const url = `${SITE}/partner`, title = "Become ProHost's Strategic Partner | ProHost";
  const description = "ProHost is opening one strategic partner position: a share of Google Play revenue, free listings for up to 100 accounts and your logo in the app and on our marketing.";
  const mail = "mailto:admin@pro-host.tech?subject=" + encodeURIComponent("ProHost strategic partnership");
  const perks = [
    ["13% of app revenue", "13% of all revenue that Google Play billing distributes to ProHost for ProHost Premium subscriptions, in every country."],
    ["Unlimited free listings", "Create up to 100 accounts and publish unlimited listings on all of them, with no Premium subscription to pay."],
    ["Your logo in the app", "Your logo on the ProHost splash screen and on the login screen that every user sees when opening the app."],
    ["Your logo on our marketing", "Your logo on all ProHost marketing materials in every expansion country on our list, flagged \"In partnership with\"."],
  ];
  const faq = [
    ["What does the partner invest?", "USD 24,000. In return the partner receives everything listed on this page."],
    ["How is the 13% calculated?", "On the revenue Google Play distributes to ProHost from ProHost Premium subscriptions. The written agreement sets out the calculation, the reporting and the payment dates."],
    ["Which countries are covered?", "Every expansion country on ProHost's list. We share the list with the partner and the logo appears in the marketing of each country as it launches."],
    ["How many partners are there?", "One. This is a single strategic partner position."],
    ["How do we start?", "Write to admin@pro-host.tech or use the button below. We will set up a call and send the written agreement."],
  ];
  const ld = [ORG, WEBSITE, { "@type": "WebPage", "@id": `${url}#page`, url, name: title, description, inLanguage: "en", isPartOf: { "@id": `${SITE}/#site` } }];
  const html = `${head({ lang: "en", title, description, keywords: "ProHost strategic partner, ProHost sponsor, ProHost partnership", canonical: url, image: `${SITE}/img/og/partner.jpg`, imageAlt: "ProHost strategic partner offer", ld,
    alternates: [["en", url], ["x-default", url]], robots: "noindex, follow" })}
<body>
${header(false)}
<main>
<section class="hero"><div class="wrap hero-grid">
  <div>
    <span class="eyebrow">Strategic partnership</span>
    <h1>Become ProHost's <em>strategic partner</em></h1>
    <p class="lead">We are opening one strategic partner position for the launch and expansion of ProHost. Your brand goes into the app and onto every market we enter, and you share in the revenue the app earns on Google Play.</p>
    <div class="ctas"><a class="btn btn-orange" href="#enquiry">Send a partner enquiry</a><a class="btn btn-outline" href="#package">See the package</a></div>
    <ul class="ticks"><li>One partner only</li><li>Investment: USD 24,000</li><li>Terms in a written agreement</li></ul>
  </div>
  <img class="hero-img" src="/img/meeting.jpg" alt="A meeting room listed on ProHost" width="640" height="800" fetchpriority="high">
</div></section>

<section id="package"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">The partner package</span><h2>What the partner receives for USD 24,000</h2></div>
  <div class="grid4">${perks.map(([t, d]) => `<article class="feat"><h3>${t}</h3><p>${d}</p></article>`).join("")}</div>
</div></section>

<section class="white"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">How it works</span><h2>From first call to your logo in the app</h2></div>
  <ol class="steps">
    <li><h3>Talk to us</h3><p>A short call about your goals and the countries you care about.</p></li>
    <li><h3>Sign the agreement</h3><p>The written agreement sets the revenue calculation, reporting, payment dates and brand rules.</p></li>
    <li><h3>Go live as partner</h3><p>Your logo appears in the app and in our marketing, and your accounts get free listings.</p></li>
  </ol>
</div></section>

<section id="faq"><div class="wrap">
  <div class="sec-head center"><span class="eyebrow">FAQ</span><h2>Partner questions</h2></div>
  <div class="faq">${faq.map(([q, a], i) => `<details${i ? "" : " open"}><summary>${q}</summary><p>${a}</p></details>`).join("")}</div>
</div></section>

<section id="enquiry" class="white"><div class="wrap two">
  <div><span class="eyebrow">Partner enquiry</span><h2 class="h2s">Tell us about your company</h2>
    <p class="muted">Your message goes straight to the ProHost team. We reply by email and set up a call. Terms are confirmed in a written agreement.</p>
    <p class="fine" style="margin-top:.8rem">Prefer email? Write to <a href="${mail}">admin@pro-host.tech</a>.</p></div>
  <form class="pform" id="partnerForm" novalidate>
    <div class="row2"><div><label for="pf_name">Name *</label><input id="pf_name" name="name" autocomplete="name" required maxlength="100"></div>
      <div><label for="pf_email">Work email *</label><input id="pf_email" name="email" type="email" autocomplete="email" required maxlength="254"></div></div>
    <div class="row2"><div><label for="pf_org">Company *</label><input id="pf_org" name="organization" autocomplete="organization" required maxlength="120"></div>
      <div><label for="pf_phone">Phone / WhatsApp</label><input id="pf_phone" name="phone" type="tel" autocomplete="tel" maxlength="40"></div></div>
    <div class="row2"><div><label for="pf_role">Your company is a…</label><select id="pf_role" name="role"><option>Hotel</option><option>Medical center</option><option>Clinic</option><option>Training center</option><option>Coworking / business center</option><option>Property owner</option><option selected>Other</option></select></div>
      <div><label for="pf_time">When do you want to start?</label><select id="pf_time" name="timeline"><option>As soon as possible</option><option>This quarter</option><option>Within 6 months</option><option>Just exploring</option></select></div></div>
    <label for="pf_mk">Countries you are interested in</label><input id="pf_mk" name="markets" maxlength="200" placeholder="For example: UAE, Saudi Arabia, Egypt">
    <label for="pf_msg">Message *</label><textarea id="pf_msg" name="message" required maxlength="4000" placeholder="Tell us about your company and why ProHost is a fit."></textarea>
    <div class="hp" aria-hidden="true"><label for="pf_web">Website</label><input id="pf_web" name="website" tabindex="-1" autocomplete="off"></div>
    <label class="check"><input type="checkbox" id="pf_ok" required> I understand the partnership terms are confirmed in a written agreement.</label>
    <button class="btn btn-orange" type="submit" style="width:100%;margin-top:1rem">Send partner enquiry</button>
    <p class="status" id="pf_status" role="status" aria-live="polite"></p>
  </form>
</div></section>

<section><div class="wrap"><div class="final"><div><h2>Interested in being our partner?</h2><p>Send the form above and we will set up a call.</p></div>
  <a class="btn btn-white" href="#enquiry">Send a partner enquiry</a></div></div></section>
</main>
${footer(false)}
<script>
(function () {
  var BASE = "https://europe-west1-prohost-f766f.cloudfunctions.net/", form = document.getElementById("partnerForm"), st = document.getElementById("pf_status");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = {}; new FormData(form).forEach(function (v, k) { d[k] = typeof v === "string" ? v.trim() : v; });
    d.topic = "partner";
    function bad(t) { st.className = "status err"; st.textContent = t; }
    if (!d.name || !d.organization || !d.message) return bad("Please add your name, company and a short message.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email || "")) return bad("Please enter a valid email address.");
    if (!document.getElementById("pf_ok").checked) return bad("Please tick the box to confirm.");
    var btn = form.querySelector("button[type=submit]"); btn.disabled = true; st.className = "status"; st.textContent = "Sending…";
    fetch(BASE + "websiteContact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: d }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { if (!j || j.error || !j.result) throw new Error((j && j.error && j.error.message) || "Something went wrong. Please email admin@pro-host.tech."); st.className = "status ok"; st.textContent = "Thank you! Your enquiry reached our team. We will reply by email shortly."; form.reset(); })
      .catch(function (err) { bad(err.message); })
      .then(function () { btn.disabled = false; });
  });
})();
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(PUB, "partner.html"), html);
}

/**
 * /list-your-office (1.0.46): the Instagram story's intake form for practitioners (psychologists, life coaches, therapists…)
 * who want to rent out their own office by the hour. noindex, not in the sitemap; English with an Arabic toggle (?lang=ar or
 * an Arabic browser). Posts websiteOfficeLead (functions/src/website/officeLeads.ts): address book tag insta-leads-story,
 * the IG Automations sheet's Leads tab, and an admin push + email.
 */
function listYourOffice() {
  const url = `${SITE}/list-your-office`, title = "List your office by the hour | ProHost";
  const description = "Psychologists, life coaches and therapists: rent your office by the hour between your own sessions and grow your revenue with ProHost.";
  const T = {
    eyebrow: ["For practitioners with their own office", "للمختصّين الذين يملكون مكتبًا"],
    h1: ["Your office sits empty between sessions?", "مكتبك فارغ بين جلساتك؟"],
    lead: ["Psychologists, life coaches, therapists and other practitioners: list your office on ProHost and rent it by the hour to verified professionals. You choose the hours and the price.", "أخصائيون نفسيون، مدرّبو حياة، معالجون وغيرهم: اعرض مكتبك على ProHost وأجّره بالساعة لمختصّين موثّقين. أنت تختار الساعات والسعر."],
    t1: ["Rent by the hour, shift or day", "تأجير بالساعة أو بالدوام أو باليوم"],
    t2: ["Requests come to you on WhatsApp", "تصلك الطلبات على واتساب"],
    t3: ["Turn empty hours into revenue", "حوّل الساعات الفارغة إلى دخل"],
    formTitle: ["Interested? Leave your details", "مهتم؟ اترك بياناتك"],
    formSub: ["Our team will contact you on WhatsApp to set up your listing.", "سيتواصل معك فريقنا على واتساب لإعداد إعلانك."],
    name: ["Full name *", "الاسم الكامل *"],
    email: ["Email *", "البريد الإلكتروني *"],
    wa: ["WhatsApp number *", "رقم واتساب *"],
    waHint: ["With the country code, e.g. +961 70 123 456", "مع رمز الدولة، مثل ‎+961 70 123 456"],
    prof: ["You are a…", "أنت…"],
    city: ["City", "المدينة"],
    msg: ["Anything to add? (optional)", "هل تودّ إضافة شيء؟ (اختياري)"],
    ok: ["I agree that ProHost contacts me by WhatsApp or email about listing my office.", "أوافق على أن يتواصل معي ProHost عبر واتساب أو البريد الإلكتروني بخصوص عرض مكتبي."],
    send: ["Send my details", "أرسل بياناتي"],
    how: ["How it works", "كيف يعمل"],
    s1: ["Leave your details", "اترك بياناتك"], s1d: ["Takes 30 seconds.", "يستغرق 30 ثانية."],
    s2: ["We set up your listing", "نُعدّ إعلانك"], s2d: ["Photos, hours and prices, with you on WhatsApp.", "الصور والساعات والأسعار، معك على واتساب."],
    s3: ["Professionals book your hours", "المختصّون يحجزون ساعاتك"], s3d: ["You accept each request in the ProHost app.", "تقبل كل طلب من تطبيق ProHost."],
  };
  const tx = (k) => `<span data-t="${k}">${T[k][0]}</span>`;
  const profs = [["Psychologist", "أخصائي نفسي"], ["Life coach", "مدرّب حياة"], ["Therapist", "معالج"], ["Nutritionist", "أخصائي تغذية"], ["Physiotherapist", "معالج فيزيائي"], ["Other", "غير ذلك"]];
  const html = `${head({ lang: "en", title, description, keywords: "list your office, rent office by the hour, therapy room rental, ProHost", canonical: url, image: `${SITE}/img/og-hero.jpg`, imageAlt: "ProHost: list your office by the hour", ld: [ORG, WEBSITE],
    alternates: [["en", url], ["x-default", url]], robots: "noindex, follow" })}
<body>
${header(false)}
<main>
<section class="hero"><div class="wrap hero-grid">
  <div>
    <span class="eyebrow">${tx("eyebrow")}</span>
    <h1>${tx("h1")}</h1>
    <p class="lead">${tx("lead")}</p>
    <ul class="ticks"><li>${tx("t1")}</li><li>${tx("t2")}</li><li>${tx("t3")}</li></ul>
    <p class="fine"><button type="button" class="btn btn-outline" id="langBtn" style="padding:.45rem .9rem">العربية</button></p>
  </div>
  <form class="pform" id="officeForm" novalidate>
    <h2 class="h2s" style="margin:0">${tx("formTitle")}</h2>
    <p class="muted" style="margin:0 0 .3rem">${tx("formSub")}</p>
    <label for="of_name">${tx("name")}</label><input id="of_name" name="name" autocomplete="name" required maxlength="100">
    <label for="of_email">${tx("email")}</label><input id="of_email" name="email" type="email" autocomplete="email" required maxlength="254" dir="ltr">
    <label for="of_wa">${tx("wa")}</label><input id="of_wa" name="whatsapp" type="tel" autocomplete="tel" required maxlength="24" dir="ltr" placeholder="+961 70 123 456">
    <span class="fine" style="font-size:.8rem">${tx("waHint")}</span>
    <div class="row2"><div><label for="of_prof">${tx("prof")}</label><select id="of_prof" name="profession">${profs.map(([en, ar]) => `<option value="${en}" data-ar="${ar}">${en}</option>`).join("")}</select></div>
      <div><label for="of_city">${tx("city")}</label><input id="of_city" name="city" autocomplete="address-level2" maxlength="80"></div></div>
    <label for="of_msg">${tx("msg")}</label><textarea id="of_msg" name="message" maxlength="600" style="min-height:80px"></textarea>
    <div class="hp" aria-hidden="true"><label for="of_web">Website</label><input id="of_web" name="website" tabindex="-1" autocomplete="off"></div>
    <label class="check"><input type="checkbox" id="of_ok" required> ${tx("ok")}</label>
    <button class="btn btn-orange" type="submit" style="width:100%;margin-top:1rem">${tx("send")}</button>
    <p class="status" id="of_status" role="status" aria-live="polite"></p>
  </form>
</div></section>

<section class="white"><div class="wrap">
  <div class="sec-head"><span class="eyebrow">${tx("how")}</span></div>
  <ol class="steps">
    <li><h3>${tx("s1")}</h3><p>${tx("s1d")}</p></li>
    <li><h3>${tx("s2")}</h3><p>${tx("s2d")}</p></li>
    <li><h3>${tx("s3")}</h3><p>${tx("s3d")}</p></li>
  </ol>
</div></section>
</main>
${footer(false)}
<script>
(function () {
  var T = ${JSON.stringify(Object.fromEntries(Object.entries(T).map(([k, v]) => [k, v[1]])))};
  var EN = {}, lang = "en";
  var MSG = { en: { need: "Please add your name.", email: "Please enter a valid email address.", wa: "Please enter your WhatsApp number with the country code, e.g. +961 70 123 456.", ok: "Please tick the box so we may contact you.", sending: "Sending…", done: "Thank you! We received your details and will message you on WhatsApp soon.", fail: "Something went wrong. Please email admin@pro-host.tech." },
    ar: { need: "يرجى إضافة اسمك.", email: "يرجى إدخال بريد إلكتروني صحيح.", wa: "يرجى إدخال رقم واتساب مع رمز الدولة، مثل ‎+961 70 123 456.", ok: "يرجى تحديد المربع لنتمكّن من التواصل معك.", sending: "جارٍ الإرسال…", done: "شكرًا! وصلتنا بياناتك وسنراسلك على واتساب قريبًا.", fail: "حدث خطأ. يرجى مراسلتنا على admin@pro-host.tech." } };
  var nodes = document.querySelectorAll("[data-t]");
  nodes.forEach(function (n) { EN[n.getAttribute("data-t")] = n.textContent; });
  function setLang(l) {
    lang = l;
    document.documentElement.lang = l; document.documentElement.dir = l === "ar" ? "rtl" : "ltr";
    nodes.forEach(function (n) { var k = n.getAttribute("data-t"); n.textContent = l === "ar" ? T[k] : EN[k]; });
    document.querySelectorAll("#of_prof option").forEach(function (o) { o.textContent = l === "ar" ? o.getAttribute("data-ar") : o.value; });
    document.getElementById("langBtn").textContent = l === "ar" ? "English" : "العربية";
  }
  document.getElementById("langBtn").addEventListener("click", function () { setLang(lang === "ar" ? "en" : "ar"); });
  var qs = new URLSearchParams(location.search);
  if (qs.get("lang") === "ar" || (!qs.get("lang") && /^ar/i.test(navigator.language || ""))) setLang("ar");
  var BASE = "https://europe-west1-prohost-f766f.cloudfunctions.net/", form = document.getElementById("officeForm"), st = document.getElementById("of_status");
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var m = MSG[lang], d = {}; new FormData(form).forEach(function (v, k) { d[k] = typeof v === "string" ? v.trim() : v; });
    d.consent = document.getElementById("of_ok").checked; d.lang = lang;
    ["utm_source", "utm_medium", "utm_campaign"].forEach(function (k) { if (qs.get(k)) d[k] = qs.get(k); });
    if (!d.utm_source) { d.utm_source = "instagram"; d.utm_medium = "story"; }
    function bad(t) { st.className = "status err"; st.textContent = t; }
    if (!d.name) return bad(m.need);
    if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(d.email || "")) return bad(m.email);
    if (!/^(\\+|00)[1-9][\\d\\s().-]{7,20}$/.test(d.whatsapp || "")) return bad(m.wa);
    if (!d.consent) return bad(m.ok);
    var btn = form.querySelector("button[type=submit]"); btn.disabled = true; st.className = "status"; st.textContent = m.sending;
    fetch(BASE + "websiteOfficeLead", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: d }) })
      .then(function (r) { return r.json().catch(function () { return {}; }); })
      .then(function (j) { if (!j || j.error || !j.result) throw new Error((j && j.error && j.error.message) || m.fail); st.className = "status ok"; st.textContent = m.done; form.reset(); })
      .catch(function (err) { bad(err.message); })
      .then(function () { btn.disabled = false; });
  });
})();
</script>
</body>
</html>
`;
  fs.writeFileSync(path.join(PUB, "list-your-office.html"), html);
}

PAGES.forEach(page);
arabic();
partner();
listYourOffice();
// A retired slug must not linger as a static file: firebase.json 301-redirects it to the new page.
Object.keys(LEGACY_SLUGS).forEach((old) => { const f = path.join(PUB, `${old}.html`); if (fs.existsSync(f)) { fs.unlinkSync(f); console.log(`removed retired page ${old}.html`); } });
console.log(`built ${PAGES.length} English pages + /ar + /partner + /list-your-office`);
module.exports = { PAGES, LEGACY_SLUGS };
