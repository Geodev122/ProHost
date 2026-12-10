(() => {
  const DATA = JSON.parse(document.getElementById("data").textContent);
  const ALL = DATA.feed;
  const byId = Object.fromEntries(ALL.map((x) => [x.id, x]));
  const ROW = byId.rd_triptych;
  const state = { approvals: {}, posted: {}, filter: "all", db: null, canWrite: false, dbState: "connecting", busy: {}, confirmBulk: false };

  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const day = (iso) => { const d = new Date(iso + "T12:00:00Z"); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} Dec`; };
  const LANG = { en: "English", ar: "Arabic" };
  const title = (it) => it.kind === "ad" ? `Boost ad · ${LANG[it.lang]}` : "Grid row · three posts";
  const label = (it) => "#" + it.order;

  function h(tag, attrs, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    return el;
  }
  const statusOf = (id) => (state.approvals[id] && state.approvals[id].status) || "waiting";
  const setOf = () => (state.approvals[ROW.id] && state.approvals[ROW.id].set) || "en";
  const PILL = { waiting: "Waiting for approval", approved: "Approved", changes: "Changes asked" };

  // ---------- intro
  document.getElementById("intro").append(h("strong", { text: "3 items" }),
    " for @prohost.app: the boost ad with English narration, the same ad with Lebanese Arabic narration, and one row of three grid posts (English or Arabic set). All start Fri 11 Dec; Red December ends Thu 31 Dec.");

  // ---------- grid set picker (saved with the grid row's approval) and the profile preview
  function setButtons() {
    return ["en", "ar"].map((l) => h("button", { type: "button", "aria-pressed": String(setOf() === l), disabled: !!state.busy[ROW.id],
      onclick: () => chooseSet(l) }, LANG[l] + " set"));
  }
  function renderSets() {
    document.getElementById("setpick").replaceChildren(h("span", { class: "lab", text: "Set to post:" }), ...setButtons());
    const box = cards[ROW.id] && cards[ROW.id].sets;
    if (box) box.replaceChildren(h("span", { class: "lab", text: "Set to post:" }), ...setButtons());
  }
  function renderTiles() {
    const row = [...ROW.sets[setOf()]].reverse();   // the files are in grid order: 01 on the left, 03 on the right
    document.getElementById("tiles").replaceChildren(
      ...row.map((t) => h("a", { class: "tile new", href: "#" + ROW.id, "aria-label": `New post ${t.n}, ${t.role.toLowerCase()}, ${t.pos}` },
        h("img", { src: t.img, alt: "", loading: "lazy" }), h("span", { class: "n", text: "post " + (4 - Number(t.n)) }))),
      ...["01", "02", "03", "04", "05", "06"].map((k) => h("div", { class: "tile live" }, h("img", { src: `media/live${k}.jpg`, alt: "", loading: "lazy" }), h("span", { class: "n", text: "live" }))));
  }

  // ---------- calendar (one row per item; each row has its own Posted mark, db posted/<key>)
  const ROWS = DATA.schedule.map((r) => ({ ...r, item: byId[r.feed] }));
  const SCHED = new Set(ROWS.map((r) => r.key || r.date));
  function postedCell(r) {
    const k = r.key || r.date, p = state.posted[k] || {}, ok = statusOf(r.item.id) === "approved";
    const box = h("input", { type: "checkbox", "aria-label": `Posted: ${title(r.item)}` });
    box.checked = !!p.done; box.disabled = !state.db || !state.canWrite || (!ok && !p.done) || !!state.busy["day:" + k];
    box.addEventListener("change", () => setPosted(k, box.checked));
    return h("label", { class: "posted", title: ok || p.done ? "" : "Approve it first" }, box, p.done ? "Posted" : ok ? "Posted?" : "approve first");
  }
  function renderCal() {
    document.querySelector("#cal tbody").replaceChildren(...ROWS.map((r) => h("tr", {},
      h("td", { class: "date", text: day(r.date) }),
      h("td", {}, h("a", { href: "#" + r.item.id }, `${label(r.item)} ${title(r.item)}`),
        r.item === ROW ? h("div", { class: "note", text: `${LANG[setOf()]} set` }) : null),
      h("td", {}, r.item.kind === "ad" ? "Boost, paid (Ads Manager)" : "Post tiles 3, 2, 1"),
      h("td", {}, h("span", { class: "mono", text: r.bio || "" }), h("div", { class: "note", text: r.linkLabel === "Ad link" ? "the ad's button" : "first link in your bio" })),
      h("td", {}, postedCell(r)))));
  }

  // ---------- scroller and copy helpers
  function strip(figs) {
    const sc = h("div", { class: "strip", tabindex: "0", "aria-label": "Previews, scroll sideways" }, figs);
    const go = (dir) => { const step = Math.max(180, sc.clientWidth * 0.8); sc.scrollBy({ left: dir * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
    sc.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { go(1); e.preventDefault(); } if (e.key === "ArrowLeft") { go(-1); e.preventDefault(); } });
    return h("div", { class: "strip-wrap" }, sc,
      h("div", { class: "nav" }, h("button", { type: "button", "aria-label": "Previous preview", onclick: () => go(-1) }, "‹"),
        h("button", { type: "button", "aria-label": "Next preview", onclick: () => go(1) }, "›")));
  }
  const fig = (cls, media, cap) => h("figure", { class: cls }, media, cap ? h("figcaption", { text: cap }) : null);

  async function copyText(text, btn, area) {
    const done = btn.nextElementSibling;
    try { await navigator.clipboard.writeText(text); done.textContent = "Copied"; }
    catch { const r = document.createRange(); r.selectNodeContents(area); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done.textContent = "Selected: copy it with your keyboard or long-press"; }
    setTimeout(() => (done.textContent = ""), 3500);
  }
  function copyRow(text, area, what) {
    const btn = h("button", { type: "button", class: "btn small", onclick: () => copyText(text, btn, area) }, what);
    return h("div", { class: "copyrow" }, btn, h("span", { class: "copied", "aria-live": "polite" }));
  }
  let downloads = null;
  async function saveFile(url, filename, btn, where) {
    const msg = btn.nextElementSibling;
    if (!downloads) { msg.textContent = `Saving isn't available here; the file is in the repository: ${where}.`; return; }
    try { await downloads.save({ filename, data: await (await fetch(url)).blob() }); msg.textContent = "Saved"; }
    catch (e) { msg.textContent = e && e.code === "declined" ? "Not saved" : `Couldn't save it here; it is in ${where}.`; }
  }
  function saveRow(url, filename, where, what) {
    const btn = h("button", { type: "button", class: "btn small", onclick: () => saveFile(url, filename, btn, where) }, what);
    return h("div", { class: "copyrow" }, btn, h("span", { class: "copied", "aria-live": "polite" }));
  }

  // ---------- cards
  const cards = {};
  const rowEl = (name, ...dd) => h("div", { class: "row" }, h("dt", { text: name }), h("dd", {}, ...dd));
  const dirOf = (l) => (l === "ar" ? "rtl" : "ltr");

  function adCard(it) {
    const figs = [
      fig("tall", h("img", { src: it.cover, alt: `Grid-look cover of the ${LANG[it.lang]} ad`, loading: "lazy", width: 170, height: 302 }), "Cover (grid look)"),
      fig("tall", h("video", { src: it.video, poster: it.cover, controls: true, preload: "none", playsinline: true, width: 170, height: 302 }), `Preview · ${it.seconds} s · tap for sound`),
      fig("wide", h("img", { src: it.frames, alt: "Four frames from the ad", loading: "lazy", height: 302 }), "Hook, empty week, the code, end card"),
    ];
    const area = h("pre", { class: "caption", dir: dirOf(it.lang), lang: it.lang, text: it.caption });
    const linkArea = h("div", { class: "linkline", text: it.adLink });
    const rows = [
      rowEl("Run from", h("span", { class: "date", text: `${day(it.dates[0])} until 31 Dec at the latest` })),
      rowEl("How", h("div", { class: "paid", text: "It's paid, so only you can start it. Ads Manager › Create › Engagement or Traffic › Instagram placements; upload this video so the ad doesn't need a post on your grid. Or post it as a Reel and press Boost; then post it before the grid row so the row stays on top." })),
      rowEl("Item id", h("span", { class: "mono", text: it.id })),
      rowEl("Primary text", area, copyRow(it.captionFull, area, "Copy text and hashtags")),
      rowEl("Hashtags", h("div", { class: "tags", dir: dirOf(it.lang), lang: it.lang, text: it.hashtags })),
      rowEl("Headline", h("span", { dir: dirOf(it.lang), lang: it.lang, text: it.headline })),
      rowEl("Button", h("span", { text: it.button }), linkArea, copyRow(it.adLink, linkArea, "Copy the link"),
        h("p", { class: "note", text: "The link names this ad, so your landing-page visits show which language worked." })),
      rowEl("Alt text", h("p", { class: "alt", text: it.alt }), h("p", { class: "note", text: "Only if you post it as a Reel: Advanced settings › Accessibility." })),
      rowEl("Cover", saveRow(it.coverFull, `prohost-red-december-ad-cover-${it.lang}.jpg`, it.coverFile, "Save the cover (1080×1920)")),
      rowEl("Hook", h("span", { dir: dirOf(it.lang), lang: it.lang, text: it.hook })),
      h("details", {}, h("summary", { text: `Same text in ${it.translationLang}, for reference` }),
        h("pre", { class: "caption", dir: it.lang === "ar" ? "ltr" : "rtl", lang: it.lang === "ar" ? "en" : "ar", text: it.translation })),
      rowEl("File", h("span", { class: "mono", text: it.file }), h("p", { class: "note", text: it.info })),
      rowEl("For", it.audience),
    ];
    return shell(it, strip(figs), rows);
  }

  function rowCard(it) {
    const figs = ["en", "ar"].map((l) => h("figure", { class: "row3" },
      ...[...it.sets[l]].reverse().map((t) => h("img", { src: t.img, alt: `${LANG[l]} post ${t.n}: ${t.role.toLowerCase()} (${t.pos})`, width: 136, height: 170 })),
      h("figcaption", { text: `${LANG[l]} set, as the row reads on the grid` })));
    const sets = h("div", { class: "setpick", role: "group", "aria-label": "Grid set" });
    const tiles = h("div", { class: "list" });
    const rows = [
      rowEl("Post on", h("span", { class: "date", text: `${day(it.dates[0])}, evening` })),
      rowEl("Set", sets),
      rowEl("Order", h("p", { class: "note", text: "Post file 03 first, then 02, then 01, as three separate single-image posts, a minute or two apart. The first one ends up on the right of the row. Don't pin anything above them, and don't post anything else in between." })),
      rowEl("Item id", h("span", { class: "mono", text: it.id })),
      rowEl("Captions", tiles),
      rowEl("Bio link", h("div", { class: "linkline", text: it.bioLink }), h("p", { class: "note", text: "Make it the first link in your bio that evening (Edit profile › Links)." })),
      rowEl("For", it.audience),
    ];
    const c = shell(it, strip(figs), rows);
    cards[it.id].sets = sets; cards[it.id].tiles = tiles;
    return c;
  }
  function renderTileCaps() {
    const c = cards[ROW.id], l = setOf();
    c.tiles.replaceChildren(...ROW.sets[l].map((t, i) => {
      const area = h("pre", { class: "caption", dir: dirOf(l), lang: l, text: t.caption });
      const alt = h("p", { class: "alt", dir: dirOf(l), lang: l, text: t.alt });
      return h("div", { class: "tilecap" },
        h("h4", {}, `${i + 1}. Post file ${t.n} `, h("span", { text: `· ${t.role.toLowerCase()} · ends up ${t.pos}` })),
        area, copyRow(t.caption, area, "Copy caption"),
        alt, copyRow(t.alt, alt, "Copy alt text"),
        saveRow(t.full, `prohost-red-december-${l}-${t.n}.jpg`, t.file, "Save the image (1080×1350)"));
    }));
  }

  function shell(it, media, rows) {
    const pill = h("span", { class: "pill waiting", text: PILL.waiting });
    const decide = h("div", { class: "decide" });
    const el = h("article", { class: "item", id: it.id, "aria-labelledby": it.id + "-t" },
      h("div", { class: "item-head" }, h("span", { class: "order", text: label(it) }),
        h("h3", { id: it.id + "-t" }, title(it), h("span", { class: "sub", text: day(it.dates[0]) })), pill),
      media, h("dl", { class: "body" }, rows), decide);
    cards[it.id] = { el, pill, decide, it, noteOpen: false, err: "" };
    return el;
  }

  function renderDecide(id) {
    const c = cards[id], a = state.approvals[id] || {}, st = statusOf(id);
    c.pill.className = "pill " + st; c.pill.textContent = PILL[st];
    c.el.dataset.status = st;
    const when = a.updatedAt ? new Date(a.updatedAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
    const what = c.it === ROW ? ` Post the ${LANG[setOf()]} set on ${day(c.it.dates[0])}.` : ` Boost it from ${day(c.it.dates[0])}.`;
    const kids = [];
    if (st === "approved") kids.push(h("div", { class: "state", text: `Approved${when ? " · " + when : ""}.${what}` }));
    else if (st === "changes") kids.push(h("div", { class: "state" }, `Changes asked${when ? " · " + when : ""}: `, h("b", { text: a.note || "(no note)" })));
    else kids.push(h("div", { class: "state", text: "Waiting for your approval." }));
    if (!state.db) {
      kids.push(h("div", { class: "state", text: state.dbState === "connecting" ? "Connecting…" : "Approvals can't be saved in this view. Open the page in claude.ai while signed in, or reply in the chat with the item ids you approve." }));
    } else if (!state.canWrite) {
      kids.push(h("div", { class: "state", text: "Only the page's owner and editors can approve." }));
    } else {
      const busy = !!state.busy[id];
      const acts = h("div", { class: "acts" });
      if (st !== "approved") acts.append(h("button", { type: "button", class: "btn primary", disabled: busy, onclick: () => write(id, { status: "approved", note: "" }) }, c.it === ROW ? `Approve the ${LANG[setOf()]} set` : "Approve"));
      acts.append(h("button", { type: "button", class: "btn", disabled: busy, "aria-expanded": String(c.noteOpen), onclick: () => { c.noteOpen = !c.noteOpen; renderDecide(id); } }, st === "changes" ? "Edit the note" : "Ask for changes"));
      if (st !== "waiting") acts.append(h("button", { type: "button", class: "btn ghost", disabled: busy, onclick: () => write(id, { status: "waiting", note: "" }) }, "Back to waiting"));
      kids.push(acts);
      if (c.noteOpen) {
        const ta = h("textarea", { id: "note-" + id, "aria-label": "What should change?", placeholder: "What should change? For example: shorter text, another hook, a different date." });
        ta.value = a.note || "";
        kids.push(ta, h("div", { class: "acts" },
          h("button", { type: "button", class: "btn primary", disabled: busy, onclick: () => { const v = ta.value.trim(); if (!v) { ta.focus(); return; } c.noteOpen = false; write(id, { status: "changes", note: v.slice(0, 2000) }); } }, "Save the note"),
          h("button", { type: "button", class: "btn ghost", onclick: () => { c.noteOpen = false; renderDecide(id); } }, "Cancel")));
      }
    }
    if (c.err) kids.push(h("div", { class: "err", role: "alert", text: c.err }));
    c.decide.replaceChildren(...kids);
  }

  function renderTally() {
    const n = { approved: 0, changes: 0, waiting: 0 };
    for (const it of ALL) n[statusOf(it.id)]++;
    document.getElementById("tally").replaceChildren(
      h("span", { class: "t" }, h("i", { class: "dot warn" }), `${n.waiting} waiting`),
      h("span", { class: "t" }, h("i", { class: "dot ok" }), `${n.approved} approved`),
      h("span", { class: "t" }, h("i", { class: "dot bad" }), `${n.changes} changes asked`));
    const pct = (k) => (100 * n[k]) / ALL.length + "%";
    document.getElementById("bar").replaceChildren(h("i", { class: "ok", style: `width:${pct("approved")}` }), h("i", { class: "bad", style: `width:${pct("changes")}` }), h("i", { class: "warn", style: `width:${pct("waiting")}` }));
    const box = document.getElementById("bulk");
    if (!state.db || !state.canWrite || !n.waiting) { box.replaceChildren(); state.confirmBulk = false; return; }
    if (!state.confirmBulk) { box.replaceChildren(h("button", { type: "button", class: "btn", onclick: () => { state.confirmBulk = true; renderTally(); } }, `Approve all ${n.waiting} waiting`)); return; }
    box.replaceChildren(h("span", { class: "confirm" }, `Approve all ${n.waiting}${statusOf(ROW.id) === "waiting" ? ` (grid row: ${LANG[setOf()]} set)` : ""}?`,
      h("button", { type: "button", class: "btn primary small", onclick: approveAll }, "Yes, approve"),
      h("button", { type: "button", class: "btn ghost small", onclick: () => { state.confirmBulk = false; renderTally(); } }, "Cancel")));
  }

  function applyFilter() {
    for (const b of document.querySelectorAll("[data-filter]")) b.setAttribute("aria-pressed", String(b.dataset.filter === state.filter));
    for (const id in cards) cards[id].el.hidden = state.filter !== "all" && statusOf(id) !== state.filter;
  }
  function renderAll() { for (const id in cards) renderDecide(id); renderTally(); renderSets(); renderTiles(); renderTileCaps(); applyFilter(); renderCal(); }

  // ---------- writes (approvals/<id>: status, note, set for the grid row, updatedAt; posted/<key>: done, at)
  async function write(id, patch) {
    if (!state.db || state.busy[id]) return;
    const prev = state.approvals[id] || {};
    const next = { status: prev.status || "waiting", note: prev.note || "", ...(id === ROW.id ? { set: setOf() } : {}), ...patch, updatedAt: new Date().toISOString() };
    state.busy[id] = true; cards[id].err = ""; state.approvals[id] = next; renderAll();
    try { await state.db.doc("approvals/" + id).set(next); calSync(["ig-review", ...keysOf(id)]); }
    catch (e) {
      state.approvals[id] = prev;
      cards[id].err = e && e.code === "invalid_argument" ? "This view can't save approvals." : "Couldn't save. Check the connection and try again.";
      if (e && e.code === "invalid_argument") state.canWrite = false;
    } finally { state.busy[id] = false; renderAll(); }
  }
  function chooseSet(l) {
    if (l === setOf()) return;
    if (state.db && state.canWrite) write(ROW.id, { set: l });
    else { state.approvals[ROW.id] = { ...(state.approvals[ROW.id] || {}), set: l }; renderAll(); }
  }
  async function approveAll() {
    state.confirmBulk = false;
    for (const id of ALL.map((x) => x.id).filter((id) => statusOf(id) === "waiting")) await write(id, { status: "approved", note: "" });
  }
  async function setPosted(key, done) {
    if (!state.db || state.busy["day:" + key]) return;
    const prev = state.posted[key], next = { done, at: new Date().toISOString() };
    state.busy["day:" + key] = true; state.posted[key] = next; renderAll();
    try { await state.db.doc("posted/" + key).set(next); calSync(["ig-" + key], done ? key : null); }
    catch { state.posted[key] = prev; calMsg("Couldn't save that Posted mark. Check the connection and try again."); }
    finally { state.busy["day:" + key] = false; renderAll(); }
  }

  // ---------- Google Calendar tasks (tools/tasksync): each decision or Posted mark updates its task at once;
  // a Posted item is also reported to the content desk, which explains it to the social agent.
  const DESK = "trig_01PcC2pkKyfR6yWYZNNdMqoN";
  const TS = window.TaskSync;
  let mcp = null, calBusy = false, calQueue = null;
  const keysOf = (id) => DATA.schedule.filter((d) => d.feed === id).map((d) => "ig-" + (d.key || d.date));
  const calMsg = (t) => { document.getElementById("calmsg").textContent = t; };
  function calError(e) {
    const c = e && e.code;
    if (c === "server_not_connected" || c === "needs_reauth") return "Google Calendar isn't connected for this page: claude.ai › Settings › Connectors.";
    if (c === "not_in_manifest" || c === "approval_required") return "Calendar updates are off for this page: press the button to allow them.";
    return "Couldn't update the Calendar just now; press the button to try again.";
  }
  function reportFor(key) {
    const rep = TS.instagramReport(DATA, state.approvals, state.posted, key);
    if (!rep) return null;
    const l = setOf();   // the grid row went out in one language: report that set's captions only
    rep.items = rep.items.map((x) => x.id !== ROW.id ? x : { ...x, language: l, caption: ROW.sets[l].map((t) => `Post ${t.n} (${t.pos}): ${t.caption}`).join("\n\n") });
    return rep;
  }
  async function calSync(keys, reportKey) {
    if (!mcp || !TS || !state.db || !state.canWrite) return;
    if (calBusy) { calQueue = Array.from(new Set([...(calQueue || []), ...(keys || [])])); return; }
    calBusy = true; document.getElementById("calbtn").disabled = true;
    const tasks = TS.instagramTasks(DATA, state.approvals, state.posted).filter((t) => !keys || keys.includes(t.key));
    let changed = 0;
    try {
      for (const t of tasks) { const r = await TS.sync(mcp, state.db, t); if (r.action === "create" || r.action === "update") changed++; }
      calMsg(changed ? `Calendar updated (${changed} task${changed === 1 ? "" : "s"}) at ${TS.beirutStamp()}.` : "Calendar tasks are up to date.");
      const rep = reportKey && reportFor(reportKey);
      if (rep && await TS.report(mcp, DESK, rep)) calMsg(document.getElementById("calmsg").textContent + " The AI agent is being told what went out.");
    } catch (e) { calMsg(calError(e)); }
    finally {
      calBusy = false; document.getElementById("calbtn").disabled = false;
      if (calQueue) { const q = calQueue; calQueue = null; calSync(q); }
    }
  }
  document.getElementById("calbtn").addEventListener("click", () => calSync(null));

  // ---------- build
  document.getElementById("feed").replaceChildren(...ALL.filter((x) => x.kind === "ad").map(adCard));
  document.getElementById("row").replaceChildren(rowCard(ROW));
  for (const b of document.querySelectorAll("[data-filter]")) b.addEventListener("click", () => { state.filter = b.dataset.filter; applyFilter(); });
  renderAll();

  // ---------- capabilities
  const sync = document.getElementById("syncnote");
  (async () => {
    const claude = window.claude;
    if (!claude || !claude.use) { state.dbState = "none"; sync.textContent = "Approvals can't be saved in this view: open it in claude.ai while signed in."; renderAll(); return; }
    claude.use("downloads").then((d) => (downloads = d)).catch(() => {});
    const db = await claude.use("db").catch(() => null);
    if (!db) { state.dbState = "none"; sync.textContent = "Approvals can't be saved in this view: open it in claude.ai while signed in."; renderAll(); return; }
    const user = await claude.use("user").catch(() => null);
    let can = null;
    try { can = user ? await user.canEdit() : null; } catch { can = null; }
    state.db = db; state.canWrite = can !== false; state.dbState = "ok";
    let firstLoad = true;
    claude.use("mcp").then((m) => {
      mcp = m; if (!m || !state.canWrite) return;
      document.getElementById("calbtn").hidden = false;
      calMsg("Your Google Calendar tasks follow these decisions.");
    }).catch(() => {});
    db.collection("posted").onSnapshot((snap) => {
      const next = {};
      for (const d of snap.docs) if (SCHED.has(d.id)) next[d.id] = d.data();
      for (const k in state.busy) if (state.busy[k] && k.startsWith("day:")) next[k.slice(4)] = state.posted[k.slice(4)];
      state.posted = next; renderAll();
    }, () => {});
    const timer = setTimeout(() => { sync.textContent = "Saved approvals can't be reached yet; what you see may be out of date."; }, 10000);
    db.collection("approvals").onSnapshot((snap) => {
      const next = {};
      for (const d of snap.docs) { const v = d.data(); if (v && byId[d.id]) next[d.id] = v; }   // the cancelled plan's decisions stay in the db as history
      for (const id in state.busy) if (state.busy[id] && state.approvals[id]) next[id] = state.approvals[id];
      state.approvals = next;
      if (!snap.metadata.fromCache) { clearTimeout(timer); sync.textContent = state.canWrite ? "Your decisions are saved here and Claude can read them." : "Read-only: only the owner and editors can approve.";
        if (firstLoad) { firstLoad = false; setTimeout(async () => { try { const pm = await claude.use("permissions"); if (mcp && pm && await pm.state("mcp") === "granted") calSync(null); } catch {} }, 1500); } }
      renderAll();
    }, (e) => {
      clearTimeout(timer);
      sync.textContent = e && e.code === "revoked" ? "This view can no longer save approvals." : "Saved approvals couldn't be loaded.";
      state.db = null; state.dbState = "none"; renderAll();
    });
    renderAll();
  })();
})();
