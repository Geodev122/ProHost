/* pro-host.tech/refer: a request to join the incentive program, the same steps from the app, the website and any link in a post or an ad.
   Conditions > form > code sent to the email > the request, filled in, read and signed here > its status. The request, its text and its
   signing live in the sales console (repo Geodev122/social-agent, docs/JOIN_REQUESTS.md); this page only shows and sends. The address
   may carry "#<43 characters>" (an emailed link to one's own request) or "#app=<43 characters>" (the app: the form opens filled in);
   both leave the address bar at once, and nothing here is kept after the tab is closed. No analytics and no third-party script. */
(function () {
  "use strict";
  var API = "https://europe-west1-social-agent-999.cloudfunctions.net/salesJoin";
  var T = {
    ar: {
      other: "English", title: "اكسب المال من إحالاتك", lead: "هذا هو برنامج حوافز ProHost. اقرأ كيف يعمل، ثم قدّم طلبك.",
      s1: "شارك كودك", s2: "يشتركون", s3: "تكسب",
      points: [["كود ورابط خاصان بك", "إذا قُبل طلبك، تحصل على كود ورابط شخصيين تشاركهما مع من قد يفيده ProHost."], ["العمولة على الدفعات الفعلية فقط", "تكسب عندما يدفع من انضم بكودك أو رابطك ثمن اشتراك. التنزيل والتسجيل والفترات المجانية لا تُحتسب."],
        ["النتائج غير مضمونة", "لا مبلغ موعود. وقد لا يكسب بعض المنتسبين شيئًا."], ["تبقى مستقلًا", "تنضم كمنتسب مستقل، لا كموظف لدى ProHost."], ["مشاركة صادقة", "لا حسابات وهمية، ولا مال أو هدايا مقابل التنزيل أو التقييم أو المراجعات."],
        ["ماذا يحدث بعد ذلك", "تملأ طلبك وتوقّعه هنا. يراجعه ProHost، وله أن يقبله أو يرفضه. وإذا قبله، تتابع دورة قصيرة عبر الإنترنت قبل أن تبدأ."]],
      apply: "قدّم طلب انضمام", back: "هل بدأت طلبًا من قبل؟ اكتب البريد نفسه، فتعود إلى طلبك.",
      steps: ["معلوماتك", "بريدك", "اقرأ ووقّع", "الجواب"],
      form: "معلوماتك", formLead: "اكتبها كما هي على هويتك. تنتقل تلقائيًا إلى طلبك.", fromApp: "عبّأنا ما نعرفه من حسابك في التطبيق. راجعه وأكمل الباقي.",
      name: "الاسم كما في الهوية", id: "رقم الهوية", address: "العنوان", phone: "الهاتف", email: "البريد الإلكتروني", emailHint: "يصلك عليه رمز الآن، ثم كل الخطوات التالية.", emailKnown: "تصلك عليه كل الخطوات التالية.", addressHint: "المدينة، الشارع، البناية، الطابق",
      keep: "لا يرى هذه المعلومات سوى صاحب البرنامج، ولا تُستعمل إلا لطلبك ولانتسابك. والطلب الذي لا توقّعه يُحذف بعد 30 يومًا.", privacy: "سياسة الخصوصية", go: "متابعة", save: "احفظ", cancel: "إلغاء", required: "هذه الخانة مطلوبة.",
      code: "أكّد بريدك", codeLead: "أرسلنا رمزًا من 6 أرقام إلى", codeLabel: "الرمز", confirm: "تأكيد", again: "أرسل رمزًا جديدًا", sent: "أرسلنا رمزًا جديدًا.", change: "غيّر البريد", spam: "لم يصل؟ انظر أيضًا في البريد غير المرغوب فيه.",
      read: "اقرأ طلبك ووقّعه", number: "رقم طلبك", edit: "عدّل معلوماتك", pdf: "افتح الطلب كملف PDF", arabicOnly: "", page: "صفحة", of: "من", draft: "نسخة تجريبية للفحص: النص لم يُعتمد بعد.",
      ini: "ضع أحرفك الأولى على هذه الصفحة", iniTitle: "ارسم أحرفك الأولى", iniLead: "مرة واحدة فقط. بعدها تكفي كبسة على كل صفحة.", iniHint: "أحرفك الأولى هنا", use: "استعملها", redo: "امسح", redraw: "أعد رسم أحرفك الأولى",
      sign: "توقيعك", signHint: "وقّع هنا بإصبعك", signed: "يظهر توقيعك هنا", owner: "يُوقَّع عند قبول الطلب", dateLater: "تاريخ الإرسال",
      ident: "صور هويتك", identWhy: "نطلبها لنتأكد أن الطلب باسمك. لا يراها سوى صاحب البرنامج، وإذا لم يُقبل طلبك تُحذف بعد 30 يومًا.", national: "الهوية", passport: "جواز السفر", side_front: "وجه الهوية", side_back: "ظهر الهوية", side_passport: "صفحة الصورة في الجواز",
      camera: "صوّر", choose: "اختر صورة", retake: "صوّر من جديد", rechoose: "اختر غيرها", checking: "نفحص وضوح الصورة…", sending: "نرسل الصورة…", clear: "واضحة ووصلت", arrived: "وصلت", anyway: "كل الأحرف ظاهرة، أرسلها كما هي", identHint: "ضع الورقة وحدها على سطح داكن، واملأ بها الإطار، من دون فلاش.",
      why_blurred: "الصورة غير واضحة. ثبّت الهاتف، انتظر لحظة، وصوّر من جديد.", why_dark: "الصورة معتمة. اقترب من الضوء وصوّر من جديد.", why_glare: "على الورقة لمعة ضوء. غيّر مكانها قليلًا وصوّر من جديد.", why_empty: "لا نرى كتابة واضحة في الصورة. املأ الإطار بالورقة وصوّر من جديد.", why_small: "الصورة صغيرة. قرّب الكاميرا وصوّر من جديد.", why_file: "لم نستطع فتح هذا الملف. اختر صورة JPG أو PNG.", leftId: "بقيت صورة:",
      policyOpen: "افتح سياسة الخصوصية", policyDay: "آخر تحديث:", policyGone: "لا يمكن فتح سياسة الخصوصية الآن. حدّث الصفحة بعد قليل.", policyFirst: "ضع علامة الموافقة على سياسة الخصوصية أولًا، ثم أضف صورك.", leftPolicy: "بقيت موافقتك على سياسة الخصوصية",
      where: "الموقع (اختياري)", whereLead: "يمكنك أن تضيف مكانك الآن إلى سجل التوقيع. يسألك هاتفك أولًا.", addWhere: "أضف موقعي", whereOk: "أُضيف موقعك، بدقة", meter: "مترًا", whereNo: "لم يسمح الجهاز بالموقع. يمكنك المتابعة من دونه.", dropWhere: "أزله", finding: "نحدّد موقعك…",
      submit: "وقّع وأرسل الطلب", submitting: "نرسل طلبك…", leftPages: "بقي أن تضع أحرفك الأولى على صفحة", leftSign: "بقي توقيعك", leftAgree: "بقيت موافقتك", leftNone: "كل شيء جاهز", nextBtn: "التالي",
      doneTitle: "وصل طلبك", doneLead: "أرسلنا إليك رسالة فيها رابط هذه الصفحة. لا تحتاج إلى شيء الآن.", acceptedTitle: "مبروك، قُبل طلبك!", acceptedLead: "رابط الدورة في بريدك. ابدأ متى شئت.", openTitle: "مبروك، حسابك مفتوح!", openLead: "وصلتك على بريدك رسالة فيها التطبيق وكلمة المرور وكودك ورابطك.", declinedTitle: "لم يُقبل طلبك", declinedLead: "لا يمكننا ضمّك إلى برنامج الحوافز في الوقت الحالي. إذا كان لديك سؤال، راسلنا على admin@pro-host.tech.",
      way: [["طلبك موقّع ومُرسَل", ""], ["جواب صاحب البرنامج", "يصلك على بريدك."], ["الدورة", "قصيرة، عبر الإنترنت، من دون تطبيق."], ["حسابك وكودك ورابطك", "تصلك كلها في رسالة واحدة بعد نجاحك."]], accountOpen: "وصلتك على بريدك مع شهادتك.",
      copy: "نزّل نسختك الموقّعة", print: "بصمة التوقيع", printLead: "رقم خاص بتوقيعك وحده. أي تغيير في السجل يغيّره.",
      closed: "لا نستقبل طلبات جديدة حاليًا", closedLead: "عد إلى هذه الصفحة لاحقًا.", gone: "هذا الرابط لم يعد يعمل", goneLead: "اكتب بريدك من جديد في النموذج، فتعود إلى طلبك.", start: "إلى أول الصفحة", offline: "تعذّر الاتصال. تأكّد من الإنترنت وحاول من جديد.", wait: "لحظة…"
    },
    en: {
      other: "العربية", title: "Make money by referring", lead: "This is the ProHost incentive program. Read how it works, then apply.",
      s1: "Share your code", s2: "They subscribe", s3: "You earn",
      points: [["Your own code and link", "If you're accepted, you get a personal code and link to share with people who could use ProHost."], ["Paid on real payments only", "You earn when someone who joined with your code or link pays for a subscription. Downloads, sign-ups and free periods earn nothing."],
        ["Results aren't guaranteed", "No amount is promised. Some members may earn nothing."], ["You stay independent", "You join as an independent member, not as an employee of ProHost."], ["Honest sharing", "No fake accounts, and no payments or gifts for downloads, ratings or reviews."],
        ["What happens next", "You fill in and sign your request here. ProHost reviews it and can accept or decline it. If it's accepted, you take a short online course before you start."]],
      apply: "Apply to join", back: "Started a request before? Enter the same email to go back to it.",
      steps: ["Your details", "Your email", "Read and sign", "The answer"],
      form: "Your details", formLead: "Write them as they are on your ID. They go into your request automatically.", fromApp: "We filled in what we know from your account in the app. Check it and add the rest.",
      name: "Name as on your ID", id: "ID number", address: "Address", phone: "Phone", email: "Email", emailHint: "You get a code there now, then every next step.", emailKnown: "You get every next step there.", addressHint: "City, street, building, floor",
      keep: "Only the program's owner sees these details, and they're used only for your request and your membership. A request you don't sign is deleted after 30 days.", privacy: "Privacy Policy", go: "Continue", save: "Save", cancel: "Cancel", required: "This field is needed.",
      code: "Confirm your email", codeLead: "We sent a 6-digit code to", codeLabel: "Code", confirm: "Confirm", again: "Send a new code", sent: "We sent a new code.", change: "Change the email", spam: "Didn't get it? Look in your spam folder too.",
      read: "Read and sign your request", number: "Your request number", edit: "Edit your details", pdf: "Open the request as a PDF", arabicOnly: "The request and its conditions are in Arabic, and the Arabic text is what you sign. If you don't read Arabic, have someone you trust read it with you first.", page: "Page", of: "of", draft: "Test copy: this text isn't approved yet.",
      ini: "Put your initials on this page", iniTitle: "Draw your initials", iniLead: "Only once. After that, one press on each page is enough.", iniHint: "Your initials here", use: "Use them", redo: "Clear", redraw: "Draw your initials again",
      sign: "Your signature", signHint: "Sign here with your finger", signed: "Your signature shows here", owner: "Signed when the request is accepted", dateLater: "The day you send it",
      ident: "Pictures of your ID", identWhy: "We ask for them to make sure the request is in your name. Only the program's owner sees them, and if your request isn't accepted they're deleted after 30 days.", national: "National ID", passport: "Passport", side_front: "Front of the ID", side_back: "Back of the ID", side_passport: "The passport's photo page",
      camera: "Take a picture", choose: "Choose a picture", retake: "Retake", rechoose: "Another one", checking: "Checking how clear it is…", sending: "Sending the picture…", clear: "Clear, and received", arrived: "Received", anyway: "I can read every letter, send it as it is", identHint: "Put the paper alone on a dark surface, fill the frame with it, no flash.",
      why_blurred: "The picture is blurred. Hold the phone still for a moment and take it again.", why_dark: "The picture is too dark. Move closer to the light and take it again.", why_glare: "There's a bright reflection on the paper. Move it a little and take it again.", why_empty: "We can't see clear writing in the picture. Fill the frame with the paper and take it again.", why_small: "The picture is small. Move closer and take it again.", why_file: "We couldn't open this file. Choose a JPG or PNG picture.", leftId: "Still to do, a picture:",
      policyOpen: "Open the Privacy Policy", policyDay: "Last updated:", policyGone: "The Privacy Policy can't be opened right now. Refresh the page in a while.", policyFirst: "Tick the box for the Privacy Policy first, then add your pictures.", leftPolicy: "Still to do: agree to the Privacy Policy",
      where: "Location (optional)", whereLead: "You can add where you are now to the signing record. Your phone asks you first.", addWhere: "Add my location", whereOk: "Your location is added, within", meter: "m", whereNo: "Your device didn't allow the location. You can go on without it.", dropWhere: "Remove it", finding: "Finding your location…",
      submit: "Sign and send the request", submitting: "Sending your request…", leftPages: "Still to do: your initials on page", leftSign: "Still to do: your signature", leftAgree: "Still to do: your agreement", leftNone: "Everything is ready", nextBtn: "Next",
      doneTitle: "We have your request", doneLead: "We emailed you the link to this page. There's nothing you need to do now.", acceptedTitle: "Congratulations, you're accepted!", acceptedLead: "The course's link is in your email. Start whenever you like.", openTitle: "Congratulations, your account is open!", openLead: "One email has the app, your password, your code and your link.", declinedTitle: "Your request wasn't accepted", declinedLead: "We can't add you to the incentive program for now. If you have a question, write to admin@pro-host.tech.",
      way: [["Your request is signed and sent", ""], ["The owner's answer", "You get it by email."], ["The course", "Short, online, no app needed."], ["Your account, code and link", "They come in one email after you pass."]], accountOpen: "They're in your email, with your certificate.",
      copy: "Download your signed copy", print: "Signature fingerprint", printLead: "A number that belongs to your signature alone. Any change to the record changes it.",
      closed: "We aren't taking new requests right now", closedLead: "Come back to this page later.", gone: "This link no longer works", goneLead: "Enter your email again in the form to go back to your request.", start: "Back to the start", offline: "Couldn't connect. Check your internet and try again.", wait: "One moment…"
    }
  };
  var ICON = {
    front: '<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><circle cx="8" cy="10.800" r="2"/><path d="M4.800 16.200c.5-1.700 1.700-2.500 3.200-2.500s2.700.8 3.200 2.500M14 9.500h5M14 12.500h5M14 15.500h3"/>', back: '<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><path d="M5.500 9h13M5.500 12h9M5.500 15.800h13" />', pass: '<rect x="4.500" y="2.500" width="15" height="19" rx="2"/><circle cx="12" cy="9.500" r="3.200"/><path d="M8 16.500h8M8 18.700h5"/>', done: '<path d="M5 12.500l4.500 4.500L19 7.500"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/>', card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6.5 15h4"/>', coin: '<circle cx="12" cy="12" r="9.2"/><path d="M14.8 8.6c-.6-.9-1.6-1.3-2.8-1.3-1.6 0-2.8.8-2.8 2.2 0 3.1 5.8 1.6 5.8 4.8 0 1.5-1.3 2.4-3 2.4-1.4 0-2.5-.5-3.1-1.5M12 5.6v12.8"/>',
    link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.600l-1 1"/><path d="M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1-1"/>', info: '<circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.500M12 7.500v.1"/>', person: '<circle cx="12" cy="8" r="3.800"/><path d="M4.500 20c.7-3.700 3.700-5.500 7.500-5.500s6.800 1.800 7.500 5.500"/>', thumb: '<path d="M7 10.500v9.500H3.500v-9.500zM7 11l4-7.500c1.600 0 2.500 1 2.200 2.700L12.600 9.500h5.600c1.500 0 2.500 1.300 2.100 2.700l-1.700 6c-.3 1.100-1.200 1.800-2.300 1.800H7"/>', school: '<path d="M2 9l10-4.500L22 9l-10 4.500zM6 11v5c3.500 2.700 8.500 2.700 12 0v-5M22 9v5.500"/>'
  };
  var POINT_ICONS = ["link", "card", "info", "person", "thumb", "school"];

  var main = document.getElementById("main"), stepsBar = document.getElementById("steps"), nextBar = document.getElementById("next"), langButton = document.getElementById("lang");
  var store = { get: function (k) { try { return sessionStorage.getItem(k) || ""; } catch (e) { return ""; } }, set: function (k, v) { try { if (v) sessionStorage.setItem(k, v); else sessionStorage.removeItem(k); } catch (e) { /* private mode: the tab works, a refresh starts again */ } } };
  var q = new URLSearchParams(location.search), hash = location.hash.slice(1), isToken = function (x) { return /^[A-Za-z0-9_-]{43}$/.test(x || ""); };
  var hp = new URLSearchParams(hash), pass = isToken(hp.get("app")) ? hp.get("app") : "";
  if (pass) { store.set("t", ""); store.set("pass", pass); } else pass = store.get("pass");
  if (isToken(hash)) store.set("t", hash);
  if (hash) history.replaceState(null, "", location.pathname + location.search);
  var S = { lang: pick(hp.get("lang")) || pick(q.get("lang")) || pick(store.get("lang")) || (/^ar/i.test(navigator.language || "ar") ? "ar" : "en"), t: store.get("t"), view: null, draft: {}, screen: "", initials: null, pages: {}, signature: null, agree: false, where: null, busy: false, idKind: "", ids: {} };
  function pick(x) { return x === "ar" || x === "en" ? x : ""; }
  function w(k) { return T[S.lang][k]; }

  /* "instagram / ad", from the link's own tags, the page it was pressed on, or the app this opened in: a name, never an address. */
  function source() {
    var tags = ["utm_source", "utm_medium", "utm_campaign"].map(function (k) { return q.get(k) || ""; }).filter(Boolean);
    if (tags.length) return tags.join(" / ").slice(0, 80);
    if (q.get("s")) return q.get("s").slice(0, 80);
    var from = (navigator.userAgent || "") + " " + (document.referrer || "");
    var m = /instagram|tiktok|musical_ly|linkedin|snapchat|twitter|t\.co\/|youtube|whatsapp|fban|fbav|facebook|google/i.exec(from), n = m ? m[0].toLowerCase() : "";
    return { musical_ly: "tiktok", fban: "facebook", fbav: "facebook", "t.co/": "twitter" }[n] || (n === "google" ? "" : n);
  }

  function call(op, data) {
    var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 60000);
    return fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, signal: stop.signal, body: JSON.stringify({ data: Object.assign({ op: op }, S.t ? { t: S.t } : {}, data || {}) }) })
      .then(function (r) { return r.json(); }, function () { throw { text: w("offline") }; })
      .then(function (r) {
        clearTimeout(timer);
        if (r && r.error) throw { text: own(r.error.message), status: r.error.status };
        return (r && r.result) || {};
      }, function (e) { clearTimeout(timer); throw e && e.text ? e : { text: w("offline") }; });
  }
  /* The server answers in both languages, "عربي · English". */
  function own(m) { var p = String(m || "").split(" · "); return p.length === 2 ? p[S.lang === "ar" ? 0 : 1] : /^(internal|not.found)$/i.test(m) || !m ? w("offline") : m; }

  function h(tag, attrs) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === "on") Object.keys(v).forEach(function (ev) { e.addEventListener(ev, v[ev]); });
      else if (k === "text") e.textContent = v;
      else if (k in e && (k === "value" || k === "checked" || k === "disabled")) e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    });
    for (var i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(function (c) { if (c !== null && c !== undefined && c !== "") e.append(c); });
    return e;
  }
  function icon(name) { var s = document.createElementNS("http://www.w3.org/2000/svg", "svg"); s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true"); s.innerHTML = ICON[name]; return s; }
  function show(step, parts, keep) {
    main.replaceChildren.apply(main, [].concat(parts).filter(Boolean));
    nextBar.hidden = true;
    stepsBar.hidden = step === null;
    if (step !== null) stepsBar.replaceChildren.apply(stepsBar, w("steps").map(function (s, i) { return h("li", { class: i === step ? "on" : i < step ? "done" : "", "aria-current": i === step ? "step" : null, text: s }); }));
    if (!keep) window.scrollTo(0, 0);
  }
  function busy(button, text, work) {
    if (S.busy) return;
    var before = button.textContent, old = main.querySelector(".alert");
    if (old) old.remove();
    S.busy = true; button.disabled = true; button.textContent = text || w("wait");
    return work().catch(function (e) {
      button.disabled = false; button.textContent = before;
      var a = h("div", { class: "alert", role: "alert", text: (e && e.text) || w("offline") });
      button.parentNode.insertBefore(a, button);
      a.scrollIntoView({ block: "center" });
    }).then(function () { S.busy = false; });
  }

  // ---- 1. The short conditions: the same words and order as the app's sheet --------------------------------------------------------
  function conditions() {
    S.screen = "conditions";
    show(null, [h("h1", { text: w("title") }), h("p", { class: "lead", text: w("lead") }),
      h("ul", { class: "three" }, ["share", "card", "coin"].map(function (n, i) { return h("li", {}, icon(n), w("s" + (i + 1))); })),
      h("div", { class: "card" }, w("points").map(function (p, i) { return h("div", { class: "point" }, icon(POINT_ICONS[i]), h("div", {}, h("b", { text: p[0] }), h("p", { text: p[1] }))); })),
      h("button", { class: "btn", type: "button", id: "apply", text: w("apply"), on: { click: form } }), h("p", { class: "fine", text: w("back") })]);
  }

  // ---- 2. The five fields of the request's own table ------------------------------------------------------------------------------
  var FIELDS = [["name", "name", "text", "name", ""], ["id_number", "id", "text", "off", "ltr"], ["address", "address", "text", "street-address", ""], ["phone", "phone", "tel", "tel", "ltr"], ["email", "email", "email", "email", "ltr"]];
  function fields(values, locked) {
    return FIELDS.map(function (f) {
      var id = "f-" + f[0], hint = { email: w(pass && S.fromApp ? "emailKnown" : "emailHint"), address: w("addressHint") }[f[0]];
      if (f[0] === locked) return null;
      return h("div", { class: "field" }, h("label", { for: id, text: w(f[1]) }),
        h("input", { id: id, name: f[0], type: f[2], autocomplete: f[3], class: f[4], maxlength: f[0] === "email" ? 254 : 120, value: values[f[0]] || "", required: true, on: { input: function (e) { S.draft[f[0]] = e.target.value; mark(e.target, ""); } } }),
        hint ? h("small", { text: hint }) : null);
    });
  }
  function mark(input, text) {
    var box = input.parentNode, old = box.querySelector(".err");
    if (old) old.remove();
    box.classList.toggle("bad", !!text);
    if (text) box.append(h("p", { class: "err", role: "alert", text: text }));
  }
  function read(root) {
    var out = {}, first = null;
    root.querySelectorAll(".field input").forEach(function (i) { out[i.name] = i.value.trim(); mark(i, out[i.name] ? "" : w("required")); if (!out[i.name] && !first) first = i; });
    if (first) { first.focus(); return null; }
    return out;
  }
  function form() {
    S.screen = "form";
    var robot = h("input", { type: "text", name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" });
    var f = h("form", { class: "card", novalidate: true, on: { submit: function (e) {
      e.preventDefault();
      var d = read(f);
      if (!d) return;
      S.draft = d;
      busy(f.querySelector(".btn"), null, function () {
        S.t = "";
        return call("start", { details: d, website: robot.value, lang: S.lang, source: source(), via: pass ? "app" : "web", pass: pass || null }).then(opened);
      });
    } } }, fields(S.draft), h("div", { class: "hp" }, robot), h("button", { class: "btn", type: "submit", text: w("go") }),
      h("p", { class: "fine" }, w("keep") + " ", h("a", { href: POLICY(), target: "_blank", rel: "noopener", text: w("privacy") })));
    show(0, [h("h1", { text: w("form") }), h("p", { class: "lead", text: w("formLead") }), pass && S.fromApp ? h("div", { class: "note", text: w("fromApp") }) : null, f]);
  }
  function opened(v) {
    if (v.t) { S.t = v.t; store.set("t", v.t); }
    S.view = v;
    route();
  }

  // ---- 3. The code that proves the email ------------------------------------------------------------------------------------------
  function code() {
    S.screen = "code";
    var input = h("input", { id: "code", type: "text", inputmode: "numeric", autocomplete: "one-time-code", maxlength: 6, on: { input: function () { if (input.value.replace(/\s/g, "").length === 6) f.requestSubmit(); } } });
    var said = h("p", { class: "fine", role: "status" });
    var f = h("form", { class: "card", novalidate: true, on: { submit: function (e) {
      e.preventDefault();
      if (!input.value.trim()) { input.focus(); return; }
      busy(f.querySelector(".btn"), null, function () { return call("code", { code: input.value }).then(opened).catch(function (er) { input.value = ""; input.focus(); throw er; }); });
    } } }, h("div", { class: "field" }, h("label", { for: "code", text: w("codeLabel") }), input), h("button", { class: "btn", type: "submit", text: w("confirm") }),
      h("div", { class: "row" }, h("button", { class: "link", type: "button", text: w("again"), on: { click: function (e) { busy(e.target, null, function () { return call("again").then(function () { code(); main.querySelector("[role=status]").textContent = w("sent"); }); }); } } }),
        h("button", { class: "link", type: "button", text: w("change"), on: { click: function () { S.draft = Object.assign({}, S.view.details, S.draft); S.t = ""; store.set("t", ""); form(); } } })), h("p", { class: "fine", text: w("spam") }), said);
    show(1, [h("h1", { text: w("code") }), h("p", { class: "lead" }, w("codeLead") + " ", h("b", { dir: "ltr", text: S.view.email })), f]);
    input.focus();
  }

  // ---- 4. The request itself: read, initials on each page of the conditions, signature ----------------------------------------------
  // A price stays on one line with its dollar sign.
  function segments(list) { return list.map(function (s) { var t = s[0].replace(/(\d) \$/g, "$1\u00a0$$"); return s[1] ? h("b", { text: t }) : t; }); }
  function block(b, d) {
    if (b.t === "table") return h("div", { class: "wide" }, table(b.rows, d));
    if (b.t === "h1" || b.t === "h2") return h(b.t, {}, segments(b.s).map(function (x) { return x.textContent || x; }));
    var m = /^(.{1,3}\))\s*$/.exec(b.s[0][0]);
    return m ? h("p", { class: "cl" }, h("span", { text: m[1] }), h("span", {}, segments(b.s.slice(1)))) : h("p", {}, segments(b.s));
  }
  // The request's own three tables are known by their words, so a text may have others before or after them, and a row may hold two details.
  var LABELS = { "الاسم كما في الهوية": "name", "رقم الهوية": "id_number", "العنوان": "address", "الهاتف": "phone", "البريد الإلكتروني": "email" };
  function lines(text) { return text.split("\n").map(function (l) { var m = /^(صاحب البرنامج:)(.*)$/.exec(l); return m ? h("p", {}, h("b", { text: m[1] }), m[2]) : h("p", { text: l }); }); }
  function table(rows, d) {
    var first = rows[0][0];
    if (LABELS[first]) {
      var pairs = [];
      rows.forEach(function (r) { for (var i = 0; i < r.length; i += 2) pairs.push(r[i]); });
      return h("table", {}, pairs.map(function (k) { return h("tr", {}, h("td", { class: "k", text: k }), h("td", {}, h("bdi", { text: d[LABELS[k]] }))); }));
    }
    if (/^توقيع مقد/.test(first)) return h("table", {}, h("tr", {}, h("td", {}, h("b", { text: first }), h("span", { class: "later", id: "sign-here" }, signature())), h("td", {}, h("b", { text: rows[0][1] }), h("span", { class: "later", text: T.ar.dateLater }))));
    if (rows.some(function (r) { return /^توقيع صاحب/.test(r[0]); })) return h("table", rows.length > 1 ? { class: "owner" } : {}, rows.map(function (r, n) {
      if (r.length === 1) return h("tr", {}, h("td", { colspan: "2", class: n ? "" : "head" }, lines(r[0])));
      return h("tr", {}, r.map(function (c, i) { return h("td", {}, h("b", { text: c }), i ? null : h("span", { class: "later", text: T.ar.owner })); }));
    }));
    return h("table", { class: "plain" }, rows.map(function (r, i) { return h("tr", {}, r.map(function (c) { return h("td", i === 0 ? { class: "k", style: "width:auto" } : {}, c); })); }));
  }
  function signature() { return S.signature ? h("img", { src: S.signature.url, alt: w("sign") }) : T.ar.signed; }

  function request() {
    S.screen = "request";
    var v = S.view, p = v.paper, by = {};
    p.text.forEach(function (b) { (by[b.p] = by[b.p] || []).push(b); });
    var sheets = Object.keys(by).map(function (n) {
      return h("section", { class: "sheet", lang: "ar", id: "page-" + n }, h("div", { class: "pg" }, h("span", { text: "رقم الطلب: " }, h("bdi", { text: v.number })), h("span", { text: "صفحة " + n + " من " + p.pages })),
        by[n].map(function (b) { return block(b, v.details); }), p.initials.indexOf(Number(n)) >= 0 ? initialsRow(Number(n)) : null);
    });
    var p1 = pad(w("signHint"), function (img) { S.signature = img; var at = document.getElementById("sign-here"); if (at) at.replaceChildren(signature()); left(); });
    if (S.signature) p1.load(S.signature.strokes);
    var agree = h("input", { type: "checkbox", id: "agree", checked: S.agree, on: { change: function (e) { S.agree = e.target.checked; left(); } } });
    var send = h("button", { class: "btn", type: "button", id: "send", text: w("submit"), on: { click: submit } });
    show(2, [h("h1", { text: w("read") }), p.draft ? h("div", { class: "note", text: w("draft") }) : null, w("arabicOnly") ? h("div", { class: "note", text: w("arabicOnly") }) : null,
      h("div", { class: "card num" }, h("div", {}, h("span", { class: "fine", text: w("number") }), h("br"), h("b", { text: v.number })), h("div", {}, h("button", { class: "link", type: "button", id: "edit", text: w("edit"), on: { click: edit } }), h("br"), h("button", { class: "link", type: "button", id: "pdf", text: w("pdf"), on: { click: file } })))].concat(sheets, [
      h("section", { class: "card", id: "privacy" }, policyBox()),
      h("section", { class: "card", id: "ident" }, identBox()),
      h("section", { class: "card", id: "sign" }, h("div", { class: "row" }, h("h2", { text: w("sign") }), h("button", { class: "link", type: "button", text: w("redo"), on: { click: function () { p1.clear(); } } })), p1.el),
      h("section", { class: "card", id: "where" }, whereBox()),
      h("section", { class: "card", id: "agreebox" }, h("label", { class: "check", for: "agree" }, agree, h("span", { text: v.consent[S.lang] })), h("p", { class: "fine", text: v.record[S.lang] })), send]), true);
    left();
  }
  function initialsRow(n) {
    var ok = !!S.pages[n];
    return h("div", { class: "ini" + (ok ? " ok" : ""), id: "ini-" + n, dir: S.lang === "ar" ? "rtl" : "ltr" }, h("button", { type: "button", "aria-pressed": String(ok), "aria-label": w("ini"), on: { click: function () { initial(n); } } }, ok ? h("img", { src: S.initials.url, alt: "" }) : w("ini")), ok ? h("span", { class: "tick", "aria-hidden": "true", text: "✓" }) : null);
  }
  function initial(n) {
    if (!S.initials) return drawInitials(function () { initial(n); });
    S.pages[n] = Date.now();
    document.getElementById("ini-" + n).replaceWith(initialsRow(n));
    left();
  }
  function drawInitials(then) {
    var use = h("button", { class: "btn", type: "button", id: "use", disabled: true, text: w("use"), on: { click: function () { S.initials = drawn; box.close(); then(); } } }), drawn = null;
    var p = pad(w("iniHint"), function (img) { drawn = img; use.disabled = !img; });
    var box = h("dialog", { "aria-labelledby": "ini-title", on: { close: function () { box.remove(); } } }, h("h2", { id: "ini-title", text: w("iniTitle") }), h("p", { class: "lead", text: w("iniLead") }), p.el,
      h("div", { class: "row", style: "margin:.4rem 0 .6rem" }, h("button", { class: "link", type: "button", text: w("redo"), on: { click: function () { p.clear(); } } }), h("button", { class: "link", type: "button", text: w("cancel"), on: { click: function () { box.close(); } } })), use);
    document.body.append(box);
    if (box.showModal) box.showModal(); else box.setAttribute("open", "");
    p.size();
  }

  /* A box to sign in: the strokes are kept as fractions of the box, so turning the phone keeps the drawing; out comes a trimmed PNG. */
  function pad(hint, changed) {
    var c = h("canvas", { role: "img", "aria-label": hint }), el = h("div", { class: "pad" }, c, h("span", { text: hint })), strokes = [], cur = null, g = c.getContext("2d");
    function size() { var r = el.getBoundingClientRect(), k = Math.max(2, window.devicePixelRatio || 1); if (!r.width) return; c.width = r.width * k; c.height = r.height * k; paint(g, strokes, c.width, c.height, 2.6 * k); }
    function at(e) { var r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; }
    function done() { var img = image(strokes, el); el.classList.toggle("ok", !!img); changed(img); }
    c.addEventListener("pointerdown", function (e) { e.preventDefault(); if (!c.width || Math.abs(c.width / c.height - el.clientWidth / el.clientHeight) > .05) size(); cur = [at(e)]; strokes.push(cur); try { c.setPointerCapture(e.pointerId); } catch (x) { /* fine */ } });
    c.addEventListener("pointermove", function (e) { if (!cur) return; (e.getCoalescedEvents ? e.getCoalescedEvents().concat(e) : [e]).forEach(function (x) { cur.push(at(x)); }); size(); });
    ["pointerup", "pointercancel"].forEach(function (n) { c.addEventListener(n, function () { if (!cur) return; cur = null; done(); }); });
    new ResizeObserver(size).observe(el);
    return { el: el, size: size, clear: function () { strokes = []; size(); done(); }, load: function (s) { strokes = s; size(); el.classList.add("ok"); } };
  }
  function paint(g, strokes, W, H, line) {
    g.clearRect(0, 0, W, H); g.strokeStyle = g.fillStyle = "#14295E"; g.lineWidth = line; g.lineCap = g.lineJoin = "round";
    strokes.forEach(function (s) {
      var p = s.map(function (q) { return [q[0] * W, q[1] * H]; });
      g.beginPath();
      if (p.length < 3) { g.arc(p[0][0], p[0][1], line * .7, 0, 7); g.fill(); return; }
      g.moveTo(p[0][0], p[0][1]);
      for (var i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2);
      g.lineTo(p[p.length - 1][0], p[p.length - 1][1]); g.stroke();
    });
  }
  /* null when there is next to nothing in the box: a touch by mistake is no signature. */
  function image(strokes, el) {
    var all = [].concat.apply([], strokes), W = 900, H = Math.round(900 * el.clientHeight / el.clientWidth);
    if (!all.length) return null;
    var xs = all.map(function (p) { return p[0] * W; }), ys = all.map(function (p) { return p[1] * H; });
    var x0 = Math.max(0, Math.min.apply(0, xs) - 14), y0 = Math.max(0, Math.min.apply(0, ys) - 14), x1 = Math.min(W, Math.max.apply(0, xs) + 14), y1 = Math.min(H, Math.max.apply(0, ys) + 14);
    if (Math.max(x1 - x0, y1 - y0) < 100 || all.length < 8) return null;
    var full = document.createElement("canvas"), cut = document.createElement("canvas");
    full.width = W; full.height = H; paint(full.getContext("2d"), strokes, W, H, 5.5);
    cut.width = x1 - x0; cut.height = y1 - y0; cut.getContext("2d").drawImage(full, -x0, -y0);
    return { url: cut.toDataURL("image/png"), strokes: strokes };
  }

  // ---- The Privacy Policy: agreed to before any picture of an ID; the box starts empty, and the server keeps the time and the policy's date --------
  function POLICY() { return S.lang === "ar" ? "/privacy-ar" : "/privacy"; }
  function agreedPolicy() { return S.view.privacy.agreed; }
  function policyBox(err) {
    var p = S.view.privacy, sent = !!(S.view.ident && S.view.ident.sides.length);
    var day = p.version ? (S.lang === "ar" ? p.day : new Date(p.version + "T12:00:00Z").toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })) : "";
    var box = h("input", { type: "checkbox", id: "policy", checked: p.agreed, disabled: !p.version || (p.agreed && sent), on: { change: function (e) {
      var on = e.target.checked;
      e.target.disabled = true;
      call("privacy", { agree: on, version: p.version, lang: S.lang }).then(function (v) { S.view = v; redrawPolicy(); }, function (x) { redrawPolicy(x.text); });
    } } });
    return [h("h2", { text: w("privacy") }), h("p", { class: "lead" }, h("a", { href: POLICY(), target: "_blank", rel: "noopener", id: "policy-link", text: w("policyOpen") }), day ? h("span", { class: "fine", text: " · " + w("policyDay") + " " + day }) : null),
      h("label", { class: "check", for: "policy" }, box, h("span", { text: p.sentence[S.lang] })), err || !p.version ? h("p", { class: "err", role: "alert", text: err || w("policyGone") }) : null].filter(Boolean);
  }
  function redrawPolicy(err) { var b = document.getElementById("privacy"); if (b) { b.replaceChildren.apply(b, policyBox(err)); redrawIdent(); } }

  // ---- The identity pictures: the passport, or the two sides of the ID. Checked on the phone (idcheck.js), made smaller, and sent once clear ------
  var SIDES = { national: ["front", "back"], passport: ["passport"] }, TOUCH = window.matchMedia && matchMedia("(pointer: coarse)").matches;
  function idKind() { return S.idKind || (S.view.ident && S.view.ident.kind) || ""; }
  function arrived(side) { var i = S.view.ident; return !!i && i.kind === idKind() && i.sides.indexOf(side) >= 0; }
  function identBox() {
    var kind = agreedPolicy() ? idKind() : "";
    return [h("h2", { text: w("ident") }), h("p", { class: "lead", text: w("identWhy") }),
      h("div", { class: "pick", role: "radiogroup", "aria-label": w("ident") }, ["national", "passport"].map(function (k) { return h("button", { type: "button", role: "radio", id: "kind-" + k, "aria-checked": String(k === kind), disabled: !agreedPolicy(), text: w(k), on: { click: function () { if (k !== idKind()) S.ids = {}; S.idKind = k; redrawIdent(); } } }); })),
      agreedPolicy() ? null : h("p", { class: "fine", text: w("policyFirst") }), kind ? h("p", { class: "fine", text: w("identHint") }) : null, kind ? h("div", { class: "slots" }, SIDES[kind].map(slot)) : null].filter(Boolean);
  }
  function redrawIdent() { var b = document.getElementById("ident"); if (b) { b.replaceChildren.apply(b, identBox()); left(); } }
  function slot(side) {
    var x = S.ids[side] || {}, ok = !x.doing && !x.why && arrived(side), again = !!x.url || ok;
    var input = function (camera) { return h("input", { type: "file", accept: "image/*", capture: camera ? "environment" : null, tabindex: "-1", "aria-hidden": "true", on: { change: function (e) { var f = e.target.files[0]; e.target.value = ""; if (f) picked(side, f); } } }); };
    var one = input(true), two = input(false);
    var press = function (text, el, soft) { return h("button", { class: "btn" + (soft ? " soft" : ""), type: "button", disabled: !!x.doing, text: text, on: { click: function () { el.click(); } } }); };
    return h("div", { class: "slot" + (ok ? " ok" : x.why || x.error ? " bad" : ""), id: "id-" + side, "aria-busy": String(!!x.doing) },
      h("div", { class: "row" }, h("b", { text: w("side_" + side) }), ok ? h("span", { class: "tick", text: "✓ " + (x.clear ? w("clear") : w("arrived")) }) : null),
      h("div", { class: "frame " + side }, x.url ? h("img", { src: x.url, alt: w("side_" + side) }) : icon(ok ? "done" : side === "passport" ? "pass" : side)),
      x.doing ? h("p", { class: "fine", role: "status", text: w(x.doing) }) : x.why || x.error ? h("p", { class: "err", role: "alert", text: x.error || w("why_" + x.why) }) : null,
      // A phone has two presses, its camera and its pictures; a computer only chooses.
      TOUCH ? h("div", { class: "two" }, press(w(again ? "retake" : "camera"), one, ok), press(w(again ? "rechoose" : "choose"), two, true)) : press(w(again ? "rechoose" : "choose"), two, ok), one, two,
      x.why && x.canvas && !x.doing && (x.tries > 1 || x.why === "glare") ? h("button", { class: "link", type: "button", text: w("anyway"), on: { click: function () { sendPicture(side, x.canvas, x.url, x.why, x.tries); } } }) : null);
  }
  function setSlot(side, x) { var old = (S.ids[side] || {}).url; if (old && old !== x.url) URL.revokeObjectURL(old); S.ids[side] = x; redrawIdent(); }
  function picked(side, f) {
    var tries = ((S.ids[side] || {}).tries || 0) + 1, url = URL.createObjectURL(f), img = new Image(), kind = idKind();
    setSlot(side, { url: url, doing: "checking", tries: tries });
    img.onerror = function () { setSlot(side, { why: "file", tries: tries - 1 }); };
    img.onload = function () {
      // Upright, as the phone says it was held, and no bigger than it needs to be. What the phone writes beside a picture (place, time) stays behind.
      var W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, 2200 / Math.max(W, H)), c = document.createElement("canvas");
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      var g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
      setTimeout(function () {
        if (kind !== idKind() || (S.ids[side] || {}).url !== url) return;
        var why = Math.min(c.width, c.height) < 500 || Math.max(c.width, c.height) < 800 ? "small" : IdCheck.why(IdCheck.canvas(c));
        if (why) setSlot(side, { url: url, why: why, tries: tries, canvas: why === "small" ? null : c }); else sendPicture(side, c, url, "", tries);
      }, 30);
    };
    img.src = url;
  }
  function sendPicture(side, c, url, why, tries) {
    var kind = idKind();
    setSlot(side, { url: url, doing: "sending", tries: tries });
    jpeg(c, .88).then(function (data) { return call("ident", { kind: kind, side: side, data: data, check: why || "clear" }); }).then(function (v) {
      S.view.ident = v.ident;
      var tick = document.getElementById("policy"); if (tick) tick.disabled = true; // a picture arrived on that agreement
      if ((S.ids[side] || {}).url === url) setSlot(side, { url: url, clear: !why, tries: 0 });
    }, function (e) { if ((S.ids[side] || {}).url === url) setSlot(side, { url: url, error: e.text || w("offline"), tries: tries }); });
  }
  function jpeg(c, quality) {
    return new Promise(function (ok, no) {
      c.toBlob(function (b) {
        if (!b) return no({ text: w("why_file") });
        if (b.size > 1900000 && quality > .4) return ok(jpeg(c, quality - .14));
        var r = new FileReader(); r.onload = function () { ok(r.result.split(",")[1]); }; r.onerror = function () { no({ text: w("why_file") }); }; r.readAsDataURL(b);
      }, "image/jpeg", quality);
    });
  }

  function whereBox(text) {
    var head = [h("h2", { text: w("where") })];
    if (S.where) return head.concat(h("p", { class: "fine", role: "status", text: w("whereOk") + " " + Math.round(S.where.accuracy) + " " + w("meter") }), h("button", { class: "link", type: "button", text: w("dropWhere"), on: { click: function () { S.where = null; redrawWhere(); } } }));
    return head.concat(h("p", { class: "lead", role: text ? "status" : null, text: text || w("whereLead") }), h("button", { class: "btn soft", type: "button", id: "addwhere", text: w("addWhere"), on: { click: function (e) {
      if (!navigator.geolocation) return redrawWhere(w("whereNo"));
      e.target.disabled = true; e.target.textContent = w("finding");
      navigator.geolocation.getCurrentPosition(function (g) { S.where = { lat: g.coords.latitude, lng: g.coords.longitude, accuracy: g.coords.accuracy }; redrawWhere(); }, function () { redrawWhere(w("whereNo")); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    } } }));
  }
  function redrawWhere(text) { var b = document.getElementById("where"); if (b) b.replaceChildren.apply(b, whereBox(text)); }

  /* What is still missing, always in sight, and one press that goes there. */
  function missing() {
    var n = S.view.paper.initials.filter(function (x) { return !S.pages[x]; })[0];
    var side = idKind() ? SIDES[idKind()].filter(function (x) { return !arrived(x) || (S.ids[x] || {}).doing; })[0] : null;
    return n ? [w("leftPages") + " " + n, "ini-" + n] : !agreedPolicy() ? [w("leftPolicy"), "privacy"] : !idKind() ? [w("leftId") + " " + w("national") + " / " + w("passport"), "ident"] : side ? [w("leftId") + " " + w("side_" + side), "id-" + side] : !S.signature ? [w("leftSign"), "sign"] : !S.agree ? [w("leftAgree"), "agreebox"] : null;
  }
  function left() {
    var m = missing();
    nextBar.hidden = false;
    nextBar.replaceChildren(h("div", {}, h("p", { role: "status", text: m ? m[0] : w("leftNone") }), h("button", { class: "btn", type: "button", id: "nextbtn", text: w("nextBtn"), on: { click: goNext } })));
    if (!m) nextBar.hidden = true;
  }
  /* First to the top of the page that waits, to read it; then, from there, to its box for the initials. */
  function goNext() {
    var x = missing(), at = document.getElementById(x ? x[1] : "send"), page = at.closest(".sheet");
    if (page && page.getBoundingClientRect().top > innerHeight * .5) window.scrollTo(0, page.getBoundingClientRect().top + window.scrollY - 76); else at.scrollIntoView({ block: "center" });
  }
  function submit(e) {
    var m = missing();
    if (m) { document.getElementById(m[1]).scrollIntoView({ block: "center" }); return; }
    var data = function (i) { return i.url.split(",")[1]; }, zone = "";
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (x) { /* an old phone: the record says nothing about it */ }
    busy(e.target, w("submitting"), function () {
      return call("sign", { sha256: S.view.paper.sha256, details: S.view.details, signature: data(S.signature), initials: data(S.initials), agree: true, at: Date.now(), zone: zone, location: S.where,
        pages: S.view.paper.initials.map(function (n) { return { page: n, at: S.pages[n] }; }) }).then(function (v) { S.signature = S.initials = S.where = null; S.pages = {}; S.ids = {}; opened(v); });
    });
  }
  function edit() {
    var box = h("dialog", { "aria-label": w("edit"), on: { close: function () { box.remove(); } } });
    var f = h("form", { novalidate: true, on: { submit: function (e) {
      e.preventDefault();
      var d = read(f);
      if (d) busy(f.querySelector(".btn"), null, function () { return call("edit", { details: d }).then(function (v) { box.close(); opened(v); }); });
    } } }, h("h2", { text: w("edit"), style: "margin-bottom:.6rem" }), fields(S.view.details, "email"), h("button", { class: "btn", type: "submit", text: w("save") }), h("button", { class: "btn soft", type: "button", text: w("cancel"), on: { click: function () { box.close(); } } }));
    box.append(f); document.body.append(box);
    if (box.showModal) box.showModal(); else box.setAttribute("open", "");
  }
  function file(e) {
    busy(e.target, null, function () {
      return call("file").then(function (r) {
        var b = atob(r.data), a = new Uint8Array(b.length);
        for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
        var url = URL.createObjectURL(new Blob([a], { type: "application/pdf" })), link = h("a", { href: url, download: r.name });
        document.body.append(link); link.click(); link.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
        e.target.disabled = false; e.target.textContent = e.target.id === "pdf" ? w("pdf") : w("copy");
      });
    });
  }

  // ---- 5. Where the request stands ------------------------------------------------------------------------------------------------
  function status() {
    S.screen = "status";
    var v = S.view, yes = v.state === "accepted", nope = v.state === "declined", c = v.course || {}, way = w("way");
    var at = nope ? 1 : !yes ? 1 : !c.passed ? 2 : c.account ? 4 : 3, k = at === 4 ? "open" : yes ? "accepted" : nope ? "declined" : "done";
    show(3, [h("h1", { text: w(k + "Title") }), h("p", { class: "lead", text: w(k + "Lead") }),
      h("div", { class: "card num" }, h("div", {}, h("span", { class: "fine", text: w("number") }), h("br"), h("b", { text: v.number })), h("button", { class: "link", type: "button", id: "copy", text: w("copy"), on: { click: file } })),
      nope ? null : h("div", { class: "card" }, h("ol", { class: "way" }, way.map(function (x, i) { return h("li", { class: i < at ? "done" : i === at ? "now" : "" }, h("b", { text: x[0] }), i === 3 && at === 4 ? h("p", { text: w("accountOpen") }) : x[1] && i >= at ? h("p", { text: x[1] }) : null); }))),
      v.fingerprint ? h("div", { class: "card" }, h("b", { text: w("print") }), h("p", { class: "print", text: v.fingerprint }), h("p", { class: "fine", text: w("printLead") })) : null]);
  }
  function notice(a, b, button) { S.screen = "notice"; show(null, [h("h1", { text: w(a) }), h("p", { class: "lead", text: w(b) }), button ? h("button", { class: "btn", type: "button", text: w("start"), on: { click: function () { S.t = ""; store.set("t", ""); S.view = null; boot(); } } }) : null]); }

  function route() { ({ started: code, open: request, submitted: status, accepted: status, declined: status }[S.view.state] || conditions)(); }
  function words() {
    document.documentElement.lang = S.lang; document.documentElement.dir = S.lang === "ar" ? "rtl" : "ltr";
    document.title = w("title") + " · ProHost";
    langButton.textContent = w("other"); langButton.lang = S.lang === "ar" ? "en" : "ar";
  }
  langButton.addEventListener("click", function () {
    S.lang = S.lang === "ar" ? "en" : "ar"; store.set("lang", S.lang); words();
    ({ conditions: conditions, form: form, code: code, request: request, status: status }[S.screen] || boot)();
  });

  function boot() {
    words();
    show(null, h("p", { class: "wait", role: "status", text: w("wait") }));
    if (S.t) return call("open").then(opened, function (e) { if (e.status) { S.t = ""; store.set("t", ""); notice("gone", "goneLead", true); } else fail(e); });
    return call("info").then(function (r) {
      if (!r.open) return notice("closed", "closedLead");
      if (!pass) return conditions();
      // From the app: its own sheet just showed the conditions, so the form opens, with what the account already says.
      return call("pass", { pass: pass }).then(function (x) { S.draft = x.details || {}; S.fromApp = Object.keys(S.draft).some(function (k) { return S.draft[k]; }); if (!S.fromApp) { pass = ""; store.set("pass", ""); return conditions(); } form(); });
    }).catch(fail);
  }
  function fail(e) { show(null, [h("div", { class: "alert", role: "alert", text: e.text || w("offline") }), h("button", { class: "btn soft", type: "button", text: S.lang === "ar" ? "حاول من جديد" : "Try again", on: { click: boot } })]); }
  boot();
})();
