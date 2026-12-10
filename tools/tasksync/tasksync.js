/**
 * TaskSync (5 Dec 2026): keeps the owner's content pages (ProHost on LinkedIn, ProHost on Instagram) in step with his
 * Google Calendar tasks, written in the Tasks system's rollover format (see the Task Snooze artifact
 * https://claude.ai/artifact/UgKnYzBwpNZyjcXFTDSuCK and its daily rollover). A page calls `sync(mcp, db, task)` after a
 * tick: the page talks to Google Calendar directly through the artifact `mcp` capability, as the owner, so the task
 * changes at once. It also reports what went out to the content desk (`report`), which feeds the social agent.
 *
 * The pure half (title, describe, signature, plan, the task and report builders) runs in Node for the tests
 * (tools/tasksync/tasksync.test.js) and for seeding; plan.py and the Instagram approval build inline this whole file.
 * The page is the source of truth for the plan; the owner's Calendar is the source of truth for dates (rollover and
 * postpone move them) and for a task he closed there. Never write approvals or ticks for the owner.
 */
(function (root) {
  "use strict";
  const CAL = "Google Calendar";
  const REMOTE = "Claude Code Remote";
  const SNOOZE = "https://claude.ai/artifact/UgKnYzBwpNZyjcXFTDSuCK#t-";
  const LINKEDIN_PAGE = "https://claude.ai/artifact/CwRooQ2drJBLTLhw44c29t";
  const INSTAGRAM_PAGE = "https://claude.ai/artifact/K3Asx3isdMY76LLzzdcZD8";
  const MARK = "Sync key: ";
  const PRIORITIES = ["URGENT", "HIGH", "NORMAL", "LOW"];

  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isDate = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const isTime = (s) => typeof s === "string" && /^\d{2}:\d{2}$/.test(s);

  /** Today's date in Beirut, YYYY-MM-DD. */
  function beirutToday(now) {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Beirut", year: "numeric", month: "2-digit", day: "2-digit" }).format(now || new Date());
  }
  /** "5 Dec, 14:32" in Beirut, for the "updated" line. */
  function beirutStamp(now) {
    const f = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Beirut", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false });
    return f.format(now || new Date()).replace(" at ", ", ");
  }
  /** "Mon 7 Dec" for a YYYY-MM-DD date. */
  function dayName(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getUTCDay()] + " " + d + " " +
      ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  }
  function addMinutes(date, time, minutes) {
    const [h, m] = time.split(":").map(Number);
    const t = h * 60 + m + minutes;
    const pad = (n) => String(n).padStart(2, "0");
    return `${date}T${pad(Math.floor(t / 60) % 24)}:${pad(t % 60)}:00`;
  }

  /** The event title. A done task starts with ✅, as the Tasks system expects. */
  function title(t) {
    return (t.done ? "✅ " : "") + (t.category || "PROHOST") + " | " + t.title;
  }

  /**
   * The event description (HTML, <br> line breaks) in the rollover format: header, original due, category, what to do,
   * the live status from the page, links, the one-tap snooze link (needs the event id) and the sync key line. Anything a
   * helper appends after the sync key line (e.g. "🤖 Claude result") is kept by `plan`.
   */
  function describe(t, eventId, opts) {
    const o = opts || {};
    const today = o.today || beirutToday();
    const pr = PRIORITIES.includes(t.priority) ? t.priority : "NORMAL";
    const head = "🔁 ROLLOVER-TASK | Status: " + (t.done ? `DONE (${t.doneOn || today})` : "OPEN") + " | Priority: " + pr +
      (isDate(t.deadline) ? ` | FIXED-DEADLINE: ${t.deadline} (do not roll past it)` : "");
    const out = [head, "Original due: " + (isDate(t.due) ? t.due : "none stated") + (t.dueNote ? ` (${esc(t.dueNote)})` : ""),
      "Category: " + esc(t.category || "PROHOST"), ""];
    out.push("<b>What to do:</b> " + esc(t.what));
    if (t.now && t.now.length) {
      out.push("", `<b>Now${o.stamp ? ` (from the page, ${esc(o.stamp)})` : ""}:</b>`);
      for (const line of t.now) out.push("• " + esc(line));
    }
    if (t.links && t.links.length) {
      out.push("", "<b>Links:</b>");
      for (const [label, url] of t.links) out.push("• " + esc(label) + ": " + (/^https:\/\//.test(url) ? esc(url) : ""));
    }
    if (eventId) out.push("", "⏩ <b>Done / Postpone / Reschedule (one tap):</b> " + SNOOZE + esc(eventId));
    out.push("", isDate(t.deadline) ? "When done, add ✅ at the start of the title." :
      "If NOT done, this event moves forward to the next working day. When done, add ✅ at the start of the title.");
    out.push("", `<i>${MARK}${esc(t.key)} · kept in step with ${esc(t.source || "the page")}: change it there, not here.</i>`);
    return out.join("<br>");
  }

  /** What a helper appended after our sync key line (kept on every update). */
  function tailOf(desc) {
    const s = String(desc || "");
    const i = s.indexOf(MARK);
    if (i < 0) return "";
    const end = s.indexOf("<br>", i);
    return end < 0 ? "" : s.slice(end);
  }

  /** A short, stable fingerprint of what the page would write (no time stamps), so unchanged tasks cost no calls. */
  function signature(t) {
    const s = JSON.stringify([t.title, t.category, t.priority, t.due, t.time, t.deadline, t.what, t.now || [], t.links || [], !!t.done]);
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /** Where a new or re-planned task starts: its plan date, never in the past. */
  function startOf(t, today) {
    const date = isDate(t.due) && t.due > today ? t.due : today;
    const time = isTime(t.time) ? t.time : "10:00";
    return { startTime: `${date}T${time}:00`, endTime: addMinutes(date, time, t.minutes || 30) };
  }

  /**
   * Decides one sync (pure). `stored` is the page's cal/<key> doc ({eventId, sig, planDue, done, gone}) or null; `ev` the
   * event as Google returns it (or null). Returns {action: "skip"|"gone"|"create"|"update", ...}.
   * - unchanged since the last write: skip (no calls);
   * - the owner deleted the event: gone (never re-created);
   * - the owner closed it in Calendar (✅) and the page has not changed its done state: it stays done;
   * - the page re-planned the date: the event moves to the new date (never into the past); otherwise the Calendar date stays.
   */
  function plan(t, stored, ev, opts) {
    const o = opts || {};
    const today = o.today || beirutToday(o.now);
    const st = stored || {};
    const sig = signature(t);
    if (st.gone) return { action: "gone" };
    if (st.eventId && st.sig === sig && !o.force) return { action: "skip" };
    if (st.eventId && ev && ev.status === "cancelled") return { action: "gone" };
    const calDone = !!(ev && /^\s*✅/.test(ev.summary || ""));
    let done = !!t.done;
    if (!done && calDone && !st.done) done = true;
    const tt = Object.assign({}, t, { done });
    const tail = ev ? tailOf(ev.description) : "";
    const record = { sig, planDue: t.due || null, done };
    if (!ev) return { action: "create", summary: title(tt), task: tt, tail: "", record, ...startOf(t, today) };
    const moved = st.planDue && t.due && st.planDue !== t.due;
    return { action: "update", eventId: ev.id, summary: title(tt), task: tt, tail, record, ...(moved ? startOf(t, today) : {}) };
  }

  const isNotFound = (e) => !!e && (e.code === "tool_error" || e.code === "server_not_found") && /not ?found|404|deleted/i.test(JSON.stringify(e.result || e.message || ""));
  const payloadOf = (r) => (r && r.payload && typeof r.payload === "object" ? (r.payload.event || r.payload) : {});

  /**
   * Browser: keeps one task in step. `db` is the page's artifact db (docs cal/<key>), `mcp` the artifact mcp namespace.
   * Rejects with the McpError when Google Calendar refuses; the caller shows it.
   */
  async function sync(mcp, db, t, opts) {
    const o = opts || {};
    const ref = db.doc("cal/" + t.key);
    const snap = await ref.get();
    const stored = snap.exists ? snap.data() : null;
    const quick = plan(t, stored, null, o);
    if (quick.action === "skip" || quick.action === "gone") return quick;
    let ev = null;
    if (stored && stored.eventId) {
      try { ev = payloadOf(await mcp.callTool(CAL, "get_event", { eventId: stored.eventId }, { cache: false })); }
      catch (e) { if (!isNotFound(e)) throw e; await ref.set(Object.assign({}, stored, { gone: true, at: Date.now() })); return { action: "gone" }; }
      if (!ev.id) ev = Object.assign({ id: stored.eventId }, ev);
    }
    const p = plan(t, stored, ev, o);
    if (p.action === "gone") { await ref.set(Object.assign({}, stored, { gone: true, at: Date.now() })); return p; }
    const stamp = beirutStamp(o.now);
    if (p.action === "create") {
      const made = payloadOf(await mcp.callTool(CAL, "create_event", {
        summary: p.summary, startTime: p.startTime, endTime: p.endTime, description: describe(p.task, null, { stamp }),
        availability: "AVAILABILITY_FREE", colorId: t.priority === "URGENT" ? "11" : "9",
        overrideReminders: [{ method: "popup", minutes: 30 }], notificationLevel: "NONE",
      }, { cache: false }));
      if (!made.id) throw { code: "upstream_error", message: "Google Calendar did not return the new event's id" };
      await ref.set(Object.assign({ eventId: made.id, at: Date.now() }, p.record, { sig: "" }));
      await mcp.callTool(CAL, "update_event", { eventId: made.id, description: describe(p.task, made.id, { stamp }), notificationLevel: "NONE" }, { cache: false });
      await ref.set(Object.assign({ eventId: made.id, at: Date.now() }, p.record));
      return { action: "create", eventId: made.id };
    }
    const input = { eventId: p.eventId, summary: p.summary, description: describe(p.task, p.eventId, { stamp }) + p.tail, notificationLevel: "NONE" };
    if (p.startTime) { input.startTime = p.startTime; input.endTime = p.endTime; }
    await mcp.callTool(CAL, "update_event", input, { cache: false });
    await ref.set(Object.assign({ eventId: p.eventId, at: Date.now() }, p.record));
    return { action: "update", eventId: p.eventId };
  }

  /** Browser: tells the content desk what went out (it explains it to the social agent). Best effort; never throws. */
  async function report(mcp, triggerId, item) {
    if (!mcp || !triggerId) return false;
    try {
      await mcp.callTool(REMOTE, "fire_trigger", { trigger_id: triggerId, text: "CONTENT REPORT v1\n" + JSON.stringify(item) }, { cache: false });
      return true;
    } catch (e) { return false; }
  }

  // ---------- task and report builders (pure)

  const firstLine = (s, n) => { const l = String(s || "").split("\n").find((x) => x.trim()) || ""; return l.length > n ? l.slice(0, n - 1).trimEnd() + "…" : l; };
  const done = (ticks, id) => !!(ticks && ticks[id] && ticks[id].done);
  const tickedOn = (ticks, id, today) => (ticks && ticks[id] && typeof ticks[id].at === "string" ? ticks[id].at.slice(0, 10) : today);

  /** ProHost on LinkedIn: the Page setup, the founder post and one task per planned post. */
  function linkedinTasks(P, ticks, opts) {
    const today = (opts && opts.today) || beirutToday();
    const src = "the ProHost on LinkedIn page";
    const fields = P.page.fields;
    const open = fields.filter((f) => !done(ticks, f.id));
    const tasks = [{
      key: "li-setup", source: src, category: "PROHOST", priority: "HIGH", due: "2026-12-06", time: "11:00", minutes: 45,
      title: open.length ? `LinkedIn: finish the ProHost Page (${fields.length - open.length} of ${fields.length} done)` : "LinkedIn: ProHost Page complete",
      what: "Fill in the ProHost LinkedIn Page from the kit: every field has its text and image ready to copy. Tick each one on the page as you finish it.",
      now: open.length ? ["Still open: " + open.map((f) => f.label).join(", ") + "."] : ["Every Page item is ticked."],
      links: [["ProHost on LinkedIn (kit, ticks)", LINKEDIN_PAGE + "#setup"]],
      done: !open.length, doneOn: open.length ? null : today,
    }];
    const F = P.founder;
    const p1Live = done(ticks, "P1-live");
    tasks.push({
      key: "li-founder", source: src, category: "PROHOST", priority: "NORMAL", due: F.date, time: F.time, minutes: 30,
      title: "LinkedIn: founder post on your personal profile",
      what: "Publish the founder post from your own profile (not the Page), English and Arabic text on the page. Only once the Page is complete and P1 is live and featured.",
      now: [open.length || !p1Live ? `Wait: ${open.length ? `${open.length} Page item${open.length === 1 ? "" : "s"} still open` : "the Page is complete"}${p1Live ? "" : "; P1 is not live yet"}.` : "Ready: the Page is complete and P1 is live."],
      links: [["Founder post text", LINKEDIN_PAGE + "#founder"]],
      done: done(ticks, "F"), doneOn: done(ticks, "F") ? tickedOn(ticks, "F", today) : null,
    });
    for (const p of P.posts) {
      const sch = done(ticks, p.id), live = done(ticks, p.id + "-live");
      const name = p.title || firstLine(p.caption, 60);
      tasks.push({
        key: "li-" + p.id, source: src, category: "PROHOST", priority: "NORMAL", due: p.date, time: p.time, minutes: 30,
        title: `LinkedIn ${p.id} (${p.kind}): ${name}`,
        what: `Post ${p.id} from the ProHost Page on ${dayName(p.date)} at ${p.time} (or schedule it ahead in LinkedIn): media, caption${p.alt ? ", alt text" : ""}${p.title ? " and document title" : ""} are on the page. Then tick Scheduled, and Live once it is out.`,
        now: [live ? "Live." : sch ? `Scheduled in LinkedIn for ${dayName(p.date)} ${p.time}. Tick Live on the page once it is out.` : "Not scheduled yet."],
        links: [[`${p.id} on the page`, LINKEDIN_PAGE + "#" + p.id]],
        done: sch || live, doneOn: sch || live ? tickedOn(ticks, live ? p.id + "-live" : p.id, today) : null,
      });
    }
    return tasks;
  }

  /** What the content desk tells the social agent about one LinkedIn post (or null when it has not gone out or been scheduled). */
  function linkedinReport(P, id, ticks) {
    const p = P.posts.find((x) => x.id === id);
    if (!p) return null;
    const live = done(ticks, p.id + "-live"), sch = done(ticks, p.id);
    if (!live && !sch) return null;
    return { platform: "linkedin", id: "li-" + p.id, status: live ? "live" : "scheduled", liveFrom: p.date, kind: p.kind,
      title: p.title || firstLine(p.caption, 80), audience: p.audience, language: "en", caption: p.caption, link: p.link };
  }

  /** ProHost on Instagram: the review task and one task per posting day, from the owner's approvals (never set here) and
   * his Posted marks (`posted` = db docs posted/<date>). */
  function instagramTasks(items, approvals, posted, opts) {
    const today = (opts && opts.today) || beirutToday();
    const src = "the ProHost on Instagram page";
    const all = [].concat(items.feed, items.stories);
    const byId = Object.fromEntries(all.map((x) => [x.id, x]));
    const st = (id) => (approvals && approvals[id]) || {};
    const status = (id) => st(id).status || "waiting";
    const waiting = all.filter((x) => status(x.id) === "waiting"), changes = all.filter((x) => status(x.id) === "changes");
    const approved = all.filter((x) => status(x.id) === "approved");
    const tasks = [{
      key: "ig-review", source: src, category: "PROHOST", priority: "HIGH", due: items.reviewDue || "2026-12-06", time: "09:30", minutes: 30,
      title: waiting.length ? `Instagram: review ${items.reviewLabel || "the December posts"} (${waiting.length} of ${all.length} waiting)`
        : `Instagram: ${items.reviewLabel || "the December posts"} reviewed`,
      what: "Open the approval page and mark each post and Story Approved or Changes. Only your own clicks count: nothing goes out without your approval.",
      now: [`${approved.length} approved, ${waiting.length} waiting, ${changes.length} with changes asked.`]
        .concat(changes.map((x) => `Changes asked on ${x.id}${st(x.id).note ? `: ${String(st(x.id).note).slice(0, 140)}` : ""}.`)),
      links: [["ProHost on Instagram (approvals)", INSTAGRAM_PAGE]],
      done: !waiting.length && !changes.length, doneOn: today,
    }];
    for (const day of items.schedule) {
      const f = day.feed ? byId[day.feed] : null;
      const stories = (day.stories || []).map((id) => byId[id]).filter(Boolean);
      const parts = (f ? [f] : []).concat(stories);
      if (!parts.length) continue;
      const ds = dayStatus(parts.map((x) => status(x.id)));
      // A plan can hold several items on one date: each schedule row then names its own `key` (defaults to the date).
      const dk = day.key || day.date;
      const p = (posted && posted[dk]) || {};
      const isPosted = !!p.done;
      const now = [isPosted ? `Posted (marked on the page${typeof p.at === "string" ? ` ${p.at.slice(0, 10)}` : ""}).` :
        ds === "approved" ? (f && f.selfOnly ? `Approved by you: ${f.selfOnly}, then press Posted on the page.`
          : `Approved by you: post it on the day${f ? ` from the Instagram app, or tell Claude "publish ${f.id}"` : " from the Instagram app"}, then press Posted on the page.`) :
        ds === "changes" ? "You asked for changes on part of this day. Claude reworks it before the date." :
        "Waiting for your approval on the page."];
      for (const x of parts) now.push(`${x.id}: ${status(x.id)}${st(x.id).note ? ` (${String(st(x.id).note).slice(0, 100)})` : ""}.`);
      const what = f ? `${f.verb || "Post the " + f.kind} ${f.id}${stories.length ? ` and the Story ${stories.map((x) => x.id).join(", ")}` : ""}`
        : `Post the Story ${stories.map((x) => x.id).join(" and ")}`;
      tasks.push({
        key: "ig-" + dk, source: src, category: "PROHOST", priority: ds === "approved" ? "HIGH" : "NORMAL", due: day.date, time: "18:00", minutes: 30,
        title: `Instagram ${dayName(day.date)}: ${f ? `${f.kindName || f.kind} "${f.conceptName}" (${String(f.lang).toUpperCase()})` : "Stories (Red December reminder)"}` +
          (ds === "approved" ? "" : ds === "changes" ? " · changes asked" : " · needs approval"),
        // An ad row names its own link line (`linkLabel`, e.g. "Ad link"); a feed day keeps the bio link.
        what: `${what} on ${dayName(day.date)}, only what you approved. ${day.linkLabel || "Bio link that day"}: ${day.bio || "unchanged"}. Then press Posted for this day on the page.`,
        now, links: [[`${dayName(day.date)} on the page`, INSTAGRAM_PAGE + "#cal-h"]],
        done: isPosted, doneOn: isPosted ? (typeof p.at === "string" ? p.at.slice(0, 10) : today) : null,
      });
    }
    return tasks;
  }
  function dayStatus(list) {
    if (list.some((s) => s === "changes")) return "changes";
    return list.every((s) => s === "approved") ? "approved" : "waiting";
  }

  /** What the content desk tells the social agent about one Instagram day the owner marked Posted (or null). */
  function instagramReport(items, approvals, posted, date) {   // date: the schedule row's key (its date unless it names one)
    const day = items.schedule.find((d) => (d.key || d.date) === date);
    if (!day || !(posted && posted[date] && posted[date].done)) return null;
    const all = [].concat(items.feed, items.stories);
    const byId = Object.fromEntries(all.map((x) => [x.id, x]));
    const ok = (id) => byId[id] && ((approvals && approvals[id]) || {}).status === "approved";
    const one = (x) => ({ id: x.id, kind: x.kind, title: x.conceptName || x.id, audience: x.audience || "", language: x.lang || "", hook: x.hook || "",
      caption: x.captionFull || x.caption || "", link: x.bioLink || "" });
    const parts = [].concat(day.feed && ok(day.feed) ? [byId[day.feed]] : [], (day.stories || []).filter(ok).map((id) => byId[id]));
    if (!parts.length) return null;
    return { platform: "instagram", id: "ig-" + date, status: "live", liveFrom: day.date, bio: day.bio || "", items: parts.map(one) };
  }

  const api = { CAL, REMOTE, SNOOZE, MARK, beirutToday, beirutStamp, dayName, title, describe, tailOf, signature, startOf, plan, sync, report,
    linkedinTasks, linkedinReport, instagramTasks, instagramReport };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.TaskSync = api;
})(typeof window !== "undefined" ? window : globalThis);
