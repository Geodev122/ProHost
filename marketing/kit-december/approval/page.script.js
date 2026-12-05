(() => {
  const DATA = JSON.parse(document.getElementById("data").textContent);
  const FEED = DATA.feed, STORIES = DATA.stories, ALL = [...FEED, ...STORIES];
  const byId = Object.fromEntries(ALL.map((x) => [x.id, x]));
  const state = { approvals: {}, posted: {}, filter: "all", db: null, canWrite: false, dbState: "connecting", busy: {}, confirmBulk: false };

  const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const day = (iso) => { const d = new Date(iso + "T12:00:00Z"); return `${DOW[d.getUTCDay()]} ${d.getUTCDate()} Dec`; };
  const LANG = { en: "English", ar: "Arabic" };
  const KIND = { reel: "Reel", post: "Feed video", story: "Story", "story-image": "Story" };
  const title = (it) => it.kind === "story-image" ? `Story · ${LANG[it.lang]} · List your office`
    : `${KIND[it.kind]} ${it.concept} · ${LANG[it.lang]} · ${it.conceptName}`;
  const shortTitle = (it) => it.kind === "story-image" ? `Story · ${it.lang.toUpperCase()} · List your office`
    : `${KIND[it.kind]} ${it.concept} · ${it.lang.toUpperCase()}`;
  const label = (it) => (typeof it.order === "number" ? "#" + it.order : it.order);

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
  const coverOf = (id) => (state.approvals[id] && state.approvals[id].cover) || "grid";
  const PILL = { waiting: "Waiting for approval", approved: "Approved", changes: "Changes asked" };

  // ---------- intro
  const nFeed = FEED.length, nStory = STORIES.length;
  document.getElementById("intro").append(
    h("strong", { text: `${ALL.length} items` }),
    ` for @prohost.app: ${nFeed} feed videos and ${nStory} Stories, in English and Lebanese Arabic, from ${day(FEED[0].dates[0])} to Thu 31 Dec. Each one is marked waiting until you approve it.`);

  // ---------- grid preview
  document.getElementById("gridlede").textContent =
    "The newest tile on your profile is a paper one, so #1 gets a navy grid-look cover and the covers alternate from there. " +
    "Each tile shows the cover you pick below; the faded tiles are already live.";
  function renderTiles() {
    const box = document.getElementById("tiles");
    box.replaceChildren(
      ...[...FEED].reverse().map((it) => h("a", { class: "tile", href: "#" + it.id, "aria-label": `${label(it)} ${title(it)}` },
        h("img", { src: coverOf(it.id) === "kit" ? it.kitCover : it.gridCover, alt: "", loading: "lazy" }),
        h("span", { class: "n", text: label(it) }))),
      ...["01", "02", "03", "04", "05"].map((k) => h("div", { class: "tile live" }, h("img", { src: `media/live${k}.jpg`, alt: "", loading: "lazy" }), h("span", { class: "n", text: "live" }))));
  }

  // ---------- calendar
  function link(it) { return h("a", { href: "#" + it.id }, `${label(it)} ${shortTitle(it)}`); }
  const rows = DATA.schedule.map((r) => ({ date: r.date, feed: r.feed ? byId[r.feed] : null, stories: r.stories.map((s) => byId[s]), bio: r.bio }));
  for (const s of STORIES.filter((x) => x.kind === "story-image")) rows.push({ date: s.dates[0], feed: null, stories: [s], bio: null });
  rows.sort((a, b) => a.date.localeCompare(b.date));
  const SCHED = new Set(DATA.schedule.map((r) => r.date));
  // Posted: one mark per planned day (db posted/<date>), only once every item of that day is approved by the owner.
  function postedCell(r) {
    if (!SCHED.has(r.date) || !r.stories.every((s) => s.kind === "story") ) return h("span", { class: "note", text: "" });
    const parts = (r.feed ? [r.feed] : []).concat(r.stories);
    const p = state.posted[r.date] || {}, ok = parts.every((x) => statusOf(x.id) === "approved");
    const box = h("input", { type: "checkbox", "data-day": r.date, "aria-label": "Posted on " + day(r.date) });
    box.checked = !!p.done; box.disabled = !state.db || !state.canWrite || (!ok && !p.done) || !!state.busy["day:" + r.date];
    box.addEventListener("change", () => setPosted(r.date, box.checked));
    return h("label", { class: "posted", title: ok || p.done ? "" : "Approve every item of this day first" }, box, p.done ? "Posted" : ok ? "Posted?" : "approve first");
  }
  function renderCal() {
    document.querySelector("#cal tbody").replaceChildren(...rows.map((r) => h("tr", {},
      h("td", { class: "date", text: day(r.date) }),
      h("td", {}, r.feed ? link(r.feed) : h("span", { class: "note", text: "Stories only" })),
      h("td", {}, ...r.stories.flatMap((s, i) => (i ? [h("br"), link(s)] : [link(s)]))),
      h("td", {}, r.bio ? h("span", { class: "mono", text: r.bio }) : h("span", { class: "note", text: r.feed ? "" : "keep the last one" })),
      h("td", {}, postedCell(r)))));
  }

  // ---------- scroller helpers
  function strip(figs) {
    const sc = h("div", { class: "strip", tabindex: "0", "aria-label": "Previews, scroll sideways" }, figs);
    const go = (dir) => { const step = Math.max(180, sc.clientWidth * 0.8); sc.scrollBy({ left: dir * step, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
    sc.addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { go(1); e.preventDefault(); } if (e.key === "ArrowLeft") { go(-1); e.preventDefault(); } });
    return h("div", { class: "strip-wrap" }, sc,
      h("div", { class: "nav" }, h("button", { type: "button", "aria-label": "Previous preview", onclick: () => go(-1) }, "‹"),
        h("button", { type: "button", "aria-label": "Next preview", onclick: () => go(1) }, "›")));
  }
  const fig = (cls, media, cap, extra) => h("figure", { class: cls }, media, extra, cap ? h("figcaption", { text: cap }) : null);
  const video = (it) => h("video", { src: it.video, poster: it.kitCover, controls: true, preload: "none", playsinline: true, width: 170, height: 302 });

  async function copyText(text, btn, area) {
    const done = btn.nextElementSibling;
    try { await navigator.clipboard.writeText(text); done.textContent = "Copied"; }
    catch { const r = document.createRange(); r.selectNodeContents(area); const s = getSelection(); s.removeAllRanges(); s.addRange(r); done.textContent = "Selected: copy it with your keyboard or long-press"; }
    setTimeout(() => (done.textContent = ""), 3500);
  }

  let downloads = null;
  async function saveCover(it, btn) {
    const msg = btn.nextElementSibling;
    if (!downloads) { msg.textContent = "Saving isn't available here; the cover is in the repository under marketing/kit-december/grid-covers/."; return; }
    try {
      const blob = await (await fetch(it.gridCoverFull)).blob();
      await downloads.save({ filename: `prohost-grid-cover-${it.concept}-${it.lang}.jpg`, data: blob });
      msg.textContent = "Saved";
    } catch (e) {
      msg.textContent = e && e.code === "declined" ? "Not saved" : "Couldn't save it here; the cover is in marketing/kit-december/grid-covers/.";
    }
  }

  // ---------- cards
  const cards = {};
  function rowEl(name, ...dd) { return h("div", { class: "row" }, h("dt", { text: name }), h("dd", {}, ...dd)); }

  function card(it) {
    const isFeed = it.kind === "reel" || it.kind === "post", isAr = it.lang === "ar";
    const figs = [];
    if (isFeed) {
      for (const [key, src, text] of [["grid", it.gridCover, `Grid-look cover (${it.gridTheme === "dark" ? "navy" : "paper"})`], ["kit", it.kitCover, "Kit cover (hook frame)"]]) {
        const input = h("input", { type: "radio", name: "cover-" + it.id, value: key, onchange: () => setCover(it.id, key) });
        figs.push(fig("tall cover-" + key, h("img", { src, alt: `${text} for ${title(it)}`, loading: "lazy", width: 170, height: 302 }), null,
          h("label", { class: "pick" }, input, text)));
      }
      figs.push(fig("tall", video(it), `Preview · ${it.seconds} s · tap for sound`));
      figs.push(fig("wide", h("img", { src: it.frames, alt: "Four frames from the video", loading: "lazy", height: 302 }), "Key frames: start, middle, end card"));
    } else if (it.kind === "story") {
      figs.push(fig("tall", video(it), `Preview · ${it.seconds} s · tap for sound`));
      figs.push(fig("wide", h("img", { src: it.frames, alt: "Four frames from the Story", loading: "lazy", height: 302 }), "Key frames: start, middle, end card"));
    } else {
      figs.push(fig("tall", h("img", { src: it.image, alt: "The Story image", loading: "lazy", width: 170, height: 302 }), "Image Story (1080×1920)"));
    }

    const rowsEls = [];
    const dates = it.dates.map(day).join(" · ");
    rowsEls.push(rowEl("Post on", h("span", { class: "date", text: typeof it.order === "number" ? `${label(it)} in the feed · ${dates}` : dates })));
    rowsEls.push(rowEl("Item id", h("span", { class: "mono", text: it.id }),
      h("p", { class: "note", text: it.inCaptionsJson ? "In marketing/social/captions.json (marked manual: it needs the app for the link sticker)."
        : "Proposed id. The December kit isn't in captions.json yet because it was made to be posted by hand; it goes there if you want it published through the API." })));
    if (isFeed) {
      const area = h("pre", { class: "caption", dir: isAr ? "rtl" : "ltr", lang: it.lang, text: it.caption });
      const btn = h("button", { type: "button", class: "btn small", onclick: () => copyText(it.captionFull, btn, area) }, "Copy caption and hashtags");
      rowsEls.push(rowEl("Caption", area, h("div", { class: "copyrow" }, btn, h("span", { class: "copied", "aria-live": "polite" }))));
      rowsEls.push(rowEl("Hashtags", h("div", { class: "tags", dir: isAr ? "rtl" : "ltr", lang: it.lang, text: it.hashtags })));
      rowsEls.push(rowEl("Alt text", h("p", { class: "note", text: "None. Instagram's API takes alt text for photos only; this is a video, and its on-screen text reads with the sound off." })));
      rowsEls.push(rowEl("Bio link", h("div", { class: "linkline", text: it.bioLink }), h("p", { class: "note", text: "Set it as the first bio link that day (Edit profile › Links) so each video is counted on its own." })));
      const sbtn = h("button", { type: "button", class: "btn small", onclick: () => saveCover(it, sbtn) }, "Save the grid cover (1080×1920)");
      rowsEls.push(rowEl("Cover", h("p", { class: "note", text: `The grid-look cover keeps the profile's navy and paper rhythm (this slot is ${it.gridTheme === "dark" ? "navy" : "paper"}). The kit cover is the video's first frame. In the app: Edit cover › Add from camera roll.` }),
        h("div", { class: "copyrow" }, sbtn, h("span", { class: "copied", "aria-live": "polite" }))));
      rowsEls.push(rowEl("Hook", h("span", { dir: isAr ? "rtl" : "ltr", lang: it.lang, text: it.hook })));
      rowsEls.push(h("details", {}, h("summary", { text: `Same caption in ${it.translationLang}, for reference` }),
        h("pre", { class: "caption", dir: isAr ? "ltr" : "rtl", lang: isAr ? "en" : "ar", text: it.translation })));
    } else {
      rowsEls.push(rowEl("Caption", h("p", { class: "note", text: "Stories have no caption." })));
      rowsEls.push(rowEl("Alt text", h("p", { class: "note", text: "None. Stories have no alt-text field." })));
      rowsEls.push(rowEl("Link sticker", h("div", { class: "linkline", text: it.link }),
        it.sticker ? h("p", { class: "note" }, "Sticker text: ", h("b", { dir: isAr ? "rtl" : "ltr", lang: it.lang, text: it.sticker })) : null));
      if (it.hook) rowsEls.push(rowEl("Hook", h("span", { dir: isAr ? "rtl" : "ltr", lang: it.lang, text: it.hook })));
    }
    rowsEls.push(rowEl("File", h("span", { class: "mono", text: it.file }), it.info ? h("p", { class: "note", text: it.info }) : null));
    if (it.audience) rowsEls.push(rowEl("For", it.audience));

    const pill = h("span", { class: "pill waiting", text: PILL.waiting });
    const decide = h("div", { class: "decide" });
    const el = h("article", { class: "item", id: it.id, "aria-labelledby": it.id + "-t" },
      h("div", { class: "item-head" }, h("span", { class: "order", text: label(it) }),
        h("h3", { id: it.id + "-t" }, title(it), h("span", { class: "sub", text: it.dates.map(day).join(" · ") })), pill),
      strip(figs), h("dl", { class: "body" }, rowsEls), decide);
    cards[it.id] = { el, pill, decide, it, noteOpen: false, err: "" };
    return el;
  }

  function renderDecide(id) {
    const c = cards[id], a = state.approvals[id] || {}, st = statusOf(id);
    c.pill.className = "pill " + st; c.pill.textContent = PILL[st];
    c.el.dataset.status = st;
    if (c.it.kind === "reel" || c.it.kind === "post") {
      for (const r of c.el.querySelectorAll(`input[name="cover-${id}"]`)) { r.checked = r.value === coverOf(id); r.closest("figure").classList.toggle("chosen", r.checked); }
    }
    const when = a.updatedAt ? new Date(a.updatedAt).toLocaleString([], { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";
    const kids = [];
    if (st === "approved") kids.push(h("div", { class: "state", text: `Approved${when ? " · " + when : ""}. Post it on ${c.it.dates.map(day).join(", ")}.` }));
    else if (st === "changes") kids.push(h("div", { class: "state" }, `Changes asked${when ? " · " + when : ""}: `, h("b", { text: a.note || "(no note)" })));
    else kids.push(h("div", { class: "state", text: "Waiting for your approval." }));

    if (!state.db) {
      kids.push(h("div", { class: "state", text: state.dbState === "connecting" ? "Connecting…" : "Approvals can't be saved in this view. Open the page in claude.ai while signed in, or reply in the chat with the item ids you approve." }));
    } else if (!state.canWrite) {
      kids.push(h("div", { class: "state", text: "Only the page's owner and editors can approve." }));
    } else {
      const busy = !!state.busy[id];
      const acts = h("div", { class: "acts" });
      if (st !== "approved") acts.append(h("button", { type: "button", class: "btn primary", disabled: busy, onclick: () => write(id, { status: "approved", note: "" }) }, "Approve"));
      acts.append(h("button", { type: "button", class: "btn", disabled: busy, "aria-expanded": String(c.noteOpen), onclick: () => { c.noteOpen = !c.noteOpen; renderDecide(id); } }, st === "changes" ? "Edit the note" : "Ask for changes"));
      if (st !== "waiting") acts.append(h("button", { type: "button", class: "btn ghost", disabled: busy, onclick: () => write(id, { status: "waiting", note: "" }) }, "Back to waiting"));
      kids.push(acts);
      if (c.noteOpen) {
        const ta = h("textarea", { id: "note-" + id, "aria-label": "What should change?", placeholder: "What should change? For example: shorter caption, other cover, different date." });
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
    renderBulk(n.waiting);
  }

  function renderBulk(waiting) {
    const box = document.getElementById("bulk");
    if (!state.db || !state.canWrite || !waiting) { box.replaceChildren(); state.confirmBulk = false; return; }
    if (!state.confirmBulk) { box.replaceChildren(h("button", { type: "button", class: "btn", onclick: () => { state.confirmBulk = true; renderTally(); } }, `Approve all ${waiting} waiting`)); return; }
    box.replaceChildren(h("span", { class: "confirm" }, `Approve all ${waiting}?`,
      h("button", { type: "button", class: "btn primary small", onclick: approveAll }, "Yes, approve"),
      h("button", { type: "button", class: "btn ghost small", onclick: () => { state.confirmBulk = false; renderTally(); } }, "Cancel")));
  }

  function applyFilter() {
    for (const b of document.querySelectorAll("[data-filter]")) b.setAttribute("aria-pressed", String(b.dataset.filter === state.filter));
    for (const id in cards) cards[id].el.hidden = state.filter !== "all" && statusOf(id) !== state.filter;
  }
  function renderAll() { for (const id in cards) renderDecide(id); renderTally(); renderTiles(); applyFilter(); renderCal(); }

  // ---------- writes
  async function write(id, patch) {
    if (!state.db || state.busy[id]) return;
    const prev = state.approvals[id] || {};
    const next = { status: prev.status || "waiting", note: prev.note || "", cover: prev.cover || "grid", ...patch, updatedAt: new Date().toISOString() };
    state.busy[id] = true; cards[id].err = ""; state.approvals[id] = next; renderAll();
    try { await state.db.doc("approvals/" + id).set(next); if (patch.status) calSync(["ig-review", ...daysOf(id)]); }
    catch (e) {
      state.approvals[id] = prev;
      cards[id].err = e && e.code === "invalid_argument" ? "This view can't save approvals." : "Couldn't save. Check the connection and try again.";
      if (e && e.code === "invalid_argument") state.canWrite = false;
    } finally { state.busy[id] = false; renderAll(); }
  }
  function setCover(id, cover) { if (state.db && state.canWrite) write(id, { cover }); else { state.approvals[id] = { ...(state.approvals[id] || {}), cover }; renderAll(); } }
  async function approveAll() {
    state.confirmBulk = false;
    const ids = ALL.map((x) => x.id).filter((id) => statusOf(id) === "waiting");
    for (const id of ids) await write(id, { status: "approved", note: "" });
  }

  async function setPosted(date, done) {
    if (!state.db || state.busy["day:" + date]) return;
    const prev = state.posted[date], next = { done, at: new Date().toISOString() };
    state.busy["day:" + date] = true; state.posted[date] = next; renderAll();
    try { await state.db.doc("posted/" + date).set(next); calSync(["ig-" + date], done ? date : null); }
    catch { state.posted[date] = prev; calMsg("Couldn't save that Posted mark. Check the connection and try again."); }
    finally { state.busy["day:" + date] = false; renderAll(); }
  }

  // ---------- Google Calendar tasks (tools/tasksync): each decision or Posted mark updates its task at once;
  // a Posted day is also reported to the content desk, which explains it to the social agent.
  const DESK = "trig_01PcC2pkKyfR6yWYZNNdMqoN";
  const TS = window.TaskSync;
  let mcp = null, calBusy = false, calQueue = null;
  const daysOf = (id) => DATA.schedule.filter((d) => d.feed === id || (d.stories || []).includes(id)).map((d) => "ig-" + d.date);
  const calMsg = (t) => { document.getElementById("calmsg").textContent = t; };
  function calError(e) {
    const c = e && e.code;
    if (c === "server_not_connected" || c === "needs_reauth") return "Google Calendar isn't connected for this page: claude.ai › Settings › Connectors.";
    if (c === "not_in_manifest" || c === "approval_required") return "Calendar updates are off for this page: press the button to allow them.";
    return "Couldn't update the Calendar just now; press the button to try again.";
  }
  async function calSync(keys, reportDate) {
    if (!mcp || !TS || !state.db || !state.canWrite) return;
    if (calBusy) { calQueue = Array.from(new Set([...(calQueue || []), ...(keys || [])])); return; }
    calBusy = true; document.getElementById("calbtn").disabled = true;
    const tasks = TS.instagramTasks(DATA, state.approvals, state.posted).filter((t) => !keys || keys.includes(t.key));
    let changed = 0;
    try {
      for (const t of tasks) { const r = await TS.sync(mcp, state.db, t); if (r.action === "create" || r.action === "update") changed++; }
      calMsg(changed ? `Calendar updated (${changed} task${changed === 1 ? "" : "s"}) at ${TS.beirutStamp()}.` : "Calendar tasks are up to date.");
      const rep = reportDate && TS.instagramReport(DATA, state.approvals, state.posted, reportDate);
      if (rep && await TS.report(mcp, DESK, rep)) calMsg(document.getElementById("calmsg").textContent + " The AI agent is being told what went out.");
    } catch (e) { calMsg(calError(e)); }
    finally {
      calBusy = false; document.getElementById("calbtn").disabled = false;
      if (calQueue) { const q = calQueue; calQueue = null; calSync(q); }
    }
  }
  document.getElementById("calbtn").addEventListener("click", () => calSync(null));

  // ---------- build
  document.getElementById("feed").replaceChildren(...FEED.map(card));
  document.getElementById("stories").replaceChildren(...STORIES.map(card));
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
      for (const d of snap.docs) { const v = d.data(); if (v && byId[d.id]) next[d.id] = v; }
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
