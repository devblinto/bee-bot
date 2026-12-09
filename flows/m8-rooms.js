// M8 Rooms: F8.1 Create a room, F8.2 Talk in a room (approved 2026-11-14).
// Decisions: Q6 bots reply only when @mentioned or as the default answerer · Q27 Add bot · Q28 approvals show in the room
// Q29 two mentions answer in turn · Q30 Rename and Delete room · Q31 removing the default answerer falls back to Nobody
// Q32 the last bot can be removed · Q33 the sidebar row names the room. Runs are simulated.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  const room = (id) => S.roomData[id];
  const listNames = (ids) => { const n = ids.map(name); return n.length <= 1 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1]; };

  /* ---------- seed (matches F8.2 1) ---------- */
  const seed = () => {
    BBData.rooms.length = 0;
    BBData.rooms.push({ id: "research", name: "Research desk" }, { id: "site", name: "Site launch", unread: true });
    S.roomData = {
      research: { members: ["ada", "max", "juno"], def: "max", msgs: [
        { t: "you", time: "10:31", text: "@Max can you tighten the summary in the release notes?" },
        { t: "bot", bot: "max", time: "10:32", text: "Done. I cut it from five sentences to three and kept the numbers. It’s in docs/release-notes/2.4.md." },
        { t: "you", time: "10:34", text: "@Ada does that match what the tests cover?" },
        { t: "bot", bot: "ada", time: "10:35", text: "Yes. Every fix in the summary has a test, except the Privacy link one, which I added this morning." },
        { t: "event", icon: "Add", text: "Juno joined the room · 10:36" },
        { t: "you", time: "10:37", text: "Is the date in the changelog right?" },
        { t: "bot", bot: "max", time: "10:37", text: "Yes, it says 14 November, which matches the release tag." },
      ] },
      site: { members: ["ada", "juno"], def: null, msgs: [
        { t: "you", time: "9:12", text: "@Juno is the launch page ready for review?" },
        { t: "bot", bot: "juno", time: "9:14", text: "Yes. The page builds, and every link works. I left the hero copy for you to approve." },
      ] },
    };
    S.rq = {}; S.mention = null; S.roomDrafts = {}; S.dialog = null;
  };
  seed();

  /* ---------- the bots' simulated room work ---------- */
  const SCRIPTS = {
    ada: { steps: [["Read file", "Read", "docs/release-notes/2.4.md", "", "1s"], ["Search", "Searched for", "Privacy link", "", "1s"], ["Terminal", "Ran", "npx vitest run", "exit 0", "6s"]],
      reply: "I checked the release notes against the tests. Every fix listed has a passing test." },
    max: { steps: [["Read file", "Read", "docs/release-notes/2.4.md", "", "1s"], ["Edit file", "Edited", "docs/release-notes/2.4.md", "+4 −6", "2s"]],
      reply: "Done. I tightened it and kept every number." },
    juno: { steps: [["Read file", "Read", "docs/release-notes/2.4.md", "", "1s"], ["Edit file", "Edited", "posts/2.4-announcement.md", "+28", "3s"]],
      reply: "Here’s a first draft of the announcement in posts/2.4-announcement.md. It’s three short paragraphs." },
  };
  const script = (id) => SCRIPTS[id] || { steps: [["Thinking", "Thought for 2s", "", "", "2s"]], reply: "Done. Tell me if you want it changed." };
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const busy = (rid) => (S.rq[rid] || []).length > 0;

  // S.rq[room] is the answer queue: [{bot, entry}] — the first one works, the rest show "Queued · after X" (Q29)
  function enqueue(rid, bots) {
    const q = S.rq[rid] = S.rq[rid] || [];
    const r = room(rid);
    for (const b of bots) {
      const after = q.length ? q[q.length - 1].bot : null;
      const entry = { t: "bot", bot: b, time: BB.now(), text: "", log: null, queued: after };
      r.msgs.push(entry); q.push({ bot: b, entry });
    }
    if (q.length === bots.length) startNext(rid);
  }
  function startNext(rid) {
    const q = S.rq[rid]; if (!q || !q.length) return;
    const job = q[0], sc = script(job.bot), e = job.entry;
    e.queued = null; e.time = BB.now();
    e.log = { state: "working", steps: [], open: true }; job.started = Date.now(); job.i = 0;
    BB.say(`${name(job.bot)} is working in ${roomName(rid)}`);
    job.timer = setInterval(() => {
      if (job.i < sc.steps.length) { e.log.steps.push(sc.steps[job.i++]); BB.render(); return; }
      clearInterval(job.timer);
      e.log = { state: "done", open: false, steps: sc.steps, summary: `Worked ${Math.max(1, Math.round((Date.now() - job.started) / 1000))}s · ${sc.steps.length} steps` };
      let n = 0; e.streaming = true;
      job.timer = setInterval(() => {
        n = Math.min(sc.reply.length, n + 7); e.text = sc.reply.slice(0, n);
        if (n >= sc.reply.length) { clearInterval(job.timer); e.streaming = false; q.shift(); BB.say(`${name(job.bot)} answered in ${roomName(rid)}`); startNext(rid); }
        BB.render();
      }, 40);
      BB.render();
    }, 1200);
    BB.render();
  }
  function stopRoom(rid) {
    const q = S.rq[rid]; if (!q || !q.length) return;
    for (const job of q) { clearInterval(job.timer); const e = job.entry;
      if (job.started) e.log = { state: "interrupted", open: false, steps: e.log.steps, summary: `Interrupted after ${Math.max(1, Math.round((Date.now() - job.started) / 1000))}s · ${e.log.steps.length} step${e.log.steps.length === 1 ? "" : "s"}` };
      else { const r = room(rid); r.msgs.splice(r.msgs.indexOf(e), 1); } }
    S.rq[rid] = []; BB.say("Interrupted"); BB.render();
  }
  const roomName = (rid) => (BBData.rooms.find((x) => x.id === rid) || { name: "the room" }).name;

  /* ---------- sidebar status: "Working · in Research desk" (Q33) ---------- */
  const baseBots = BB.botsView;
  BB.botsView = () => baseBots().map((b) => {
    const it = BB.blocked().find((i) => i.bot === b.id && i.room);
    if (it) return { ...b, status: "waiting", detail: `in ${roomName(it.room)}`, time: it.age || "now" };
    if (b.status === "waiting" || b.status === "paused" || b.status === "offline") return b;  // waiting on you elsewhere wins
    for (const [rid, q] of Object.entries(S.rq || {})) {
      const k = (q || []).findIndex((j) => j.bot === b.id);
      if (k === 0) return { ...b, status: "working", detail: `in ${roomName(rid)}`, time: "now" };
      if (k > 0) return { ...b, status: "queued", detail: `in ${roomName(rid)}`, time: "now" };
    }
    return b;
  });
  BB.STATUS.queued = BB.STATUS.queued || { word: "Queued", icon: "History" };

  /* ---------- transcript ---------- */
  const mentionHtml = (text, members) => esc(text).replace(/@([A-Za-z]+)/g, (m, n) => BBData.bots.some((b) => b.name === n) ? `<span class="mention">@${n}</span>` : m);
  const stepHtml = ([ic, verb, target, extra, time]) => `<li class="step">${icon(ic)}<span class="sx">${esc(verb)}${target ? ` <code>${esc(target)}</code>` : ""}${extra ? ` <span class="caption">· ${esc(extra)}</span>` : ""}</span><span class="caption">${esc(time)}</span></li>`;
  function logHtml(log, rid, idx) {
    if (!log) return "";
    if (log.state === "working") { const job = (S.rq[rid] || [])[0]; const s = job && job.started ? Math.max(1, Math.round((Date.now() - job.started) / 1000)) : 1; const cur = log.steps[log.steps.length - 1];
      return `<div class="worklog live">${icon("Working", "spin")}<span>Working · <span data-room-time>${fmt(s)}</span> · ${log.steps.length} step${log.steps.length === 1 ? "" : "s"}${cur ? ` <span class="now">· ${esc(cur[1])} ${esc(cur[2])}</span>` : ""}</span></div><ul class="steps">${log.steps.map(stepHtml).join("")}</ul>`; }
    if (log.state === "interrupted") return `<div class="worklog">${icon("Stop")}<span>${esc(log.summary)}</span></div>`;
    return `<button class="worklog" data-act="rtoglog" data-arg="${idx}" aria-expanded="${!!log.open}">${icon(log.open ? "Chevron down" : "Chevron right")}<span>${esc(log.summary)}</span></button>${log.open ? `<ul class="steps">${log.steps.map(stepHtml).join("")}</ul>` : ""}`;
  }
  function entryHtml(e, i, rid) {
    if (e.t === "you") return `<div class="msg you"><div class="msg-head">${BB.youAvatar(24)}<span class="who">You</span><span class="caption">${e.time}</span></div><div class="msg-body">${mentionHtml(e.text)}</div></div>`;
    if (e.t === "bot" && e.queued) return `<div class="queued-row">${BB.avatar(e.bot, 24)}<span class="who">${esc(name(e.bot))}</span>${BB.statusLine({ status: "queued" })}<span class="caption">· after ${esc(name(e.queued))}</span></div>`;
    if (e.t === "bot") return `<div class="msg"><div class="msg-head">${BB.avatar(e.bot, 24)}<span class="who">${esc(name(e.bot))}</span><span class="caption">${e.time}</span></div>
      <div class="msg-body">${logHtml(e.log, rid, i)}${e.text ? `<div class="md">${BB.md(e.text)}${e.streaming ? '<span class="caret" aria-hidden="true"></span>' : ""}</div>` : ""}${e.card ? BB.cardHtml(e.card) : ""}</div></div>`;
    if (e.t === "event") return `<div class="event-row">${icon(e.icon || "Info", "ic-12")}<span>${esc(e.text)}</span>${e.action ? `<button class="btn secondary s" data-act="${e.action.act}" data-arg="${e.action.arg}">${esc(e.action.label)}</button>` : ""}</div>`;
    if (e.t === "marker") return BB.markerHtml(e);
    return "";
  }

  /* ---------- header: name, members, default answerer, members popover, ⋯ menu ---------- */
  const statusOf = (id) => BB.botsView().find((b) => b.id === id) || { status: "done" };
  const memberRow = (id, rid, type, hl) => { const b = statusOf(id), r = room(rid);
    return `<div class="member-row${hl ? " hl" : ""}" ${type === "mention" ? `role="option" id="mn-${id}" aria-selected="${!!hl}" data-act="mpick" data-arg="${id}"` : ""}>${BB.avatar(id, 20)}
      <span class="mr-tx"><span class="mr-name">${esc(name(id))}</span>${type === "member" && r.def === id ? '<span class="caption">Answers by default</span>' : ""}</span>
      ${type !== "pick" ? BB.statusLine(b) : ""}
      ${type === "member" ? `<button class="btn ghost s" data-act="rremove" data-arg="${id}" aria-label="Remove ${esc(name(id))} from ${esc(roomName(rid))}">Remove</button>` : ""}
      ${type === "add" ? "" : ""}</div>`; };
  function membersPop(rid) {
    const r = room(rid);
    if (S.menu === "raddbot") {
      const others = BBData.bots.map((b) => b.id).filter((id) => !r.members.includes(id));
      return `<div class="menu-pop right room-pop" role="dialog" aria-label="Add to this room"><div class="rp-head">Add to this room</div>
        ${others.length ? others.map((id) => `<button class="member-row" data-act="radd" data-arg="${id}">${BB.avatar(id, 20)}<span class="mr-tx"><span class="mr-name">${esc(name(id))}</span></span>${BB.statusLine(statusOf(id))}</button>`).join("") : '<div class="rp-empty caption">Every bot is already here</div>'}</div>`;
    }
    return `<div class="menu-pop right room-pop" role="dialog" aria-label="Room members"><div class="rp-head">Room members <span class="caption">${r.members.length}</span></div>
      ${r.members.map((id) => memberRow(id, rid, "member")).join("")}
      <button class="btn ghost s rp-add" data-act="raddmenu" data-key="radd-btn">${icon("Add")}Add bot</button>
      <div class="menu-sep"></div>
      <label class="field rp-def"><span class="flabel">Answers when nobody is @mentioned</span><span class="select"><select id="r-def" data-key="r-def">
        <option value="" ${r.def ? "" : "selected"}>Nobody, ask me</option>${r.members.map((id) => `<option value="${id}" ${r.def === id ? "selected" : ""}>${esc(name(id))}</option>`).join("")}</select>${icon("Chevron down")}</span></label></div>`;
  }
  function header(rid) {
    const r = room(rid), defLabel = r.def ? `${name(r.def)} answers by default` : "Nobody answers by default";
    const open = S.menu === "rmembers" || S.menu === "raddbot";
    const opts = S.menu === "roptions" ? `<div class="menu-pop right" role="menu" aria-label="Room options">
      <button class="menu-item" role="menuitem" data-act="rrename">${icon("Edit file")}<span class="tx"><span>Rename</span></span></button>
      <button class="menu-item danger" role="menuitem" data-act="rdelete">${icon("Delete")}<span class="tx"><span>Delete room</span></span></button></div>` : "";
    return `<header class="page-head">${BB.narrowStart()}<h1>${esc(roomName(rid))}</h1>
      ${r.members.length ? `<span class="av-stack" aria-label="In this room: ${esc(listNames(r.members))}">${r.members.map((id) => BB.avatar(id, 20)).join("")}</span>
      <button class="btn ghost s def-btn" data-act="rmembers" data-key="def-btn" aria-haspopup="true">${esc(defLabel)}${icon("Chevron down", "ic-12")}</button>` : ""}
      <span class="spacer"></span>
      <span class="bot-menu-wrap"><button class="icon-btn" data-act="rmembers" aria-label="Room members" data-tip="Room members" data-tip-pos="below" aria-haspopup="true" aria-expanded="${open}" ${open ? 'aria-pressed="true"' : ""} data-key="rmembers">${icon("Room")}</button>${open ? membersPop(rid) : ""}</span>
      <span class="bot-menu-wrap"><button class="icon-btn" data-act="roptions" aria-label="Room options" data-tip="Room options" data-tip-pos="below" aria-haspopup="true" aria-expanded="${S.menu === "roptions"}" ${S.menu === "roptions" ? 'aria-pressed="true"' : ""} data-key="roptions">${icon("More")}</button>${opts}</span></header>`;
  }

  /* ---------- composer with @mention menu ---------- */
  const mentionMatches = (rid) => { const r = room(rid), q = (S.mention && S.mention.q || "").toLowerCase(); return r.members.filter((id) => name(id).toLowerCase().startsWith(q)); };
  function composer(rid) {
    const r = room(rid), none = !r.members.length, draft = S.roomDrafts[rid] || "", working = busy(rid);
    let menu = "";
    if (S.mention && !none) { const list = mentionMatches(rid); S.mention.i = Math.min(S.mention.i, Math.max(0, list.length - 1));
      menu = `<div class="menu-pop mention-pop" role="listbox" id="mention-list" aria-label="In this room"><div class="menu-sec">In this room</div>
        ${list.length ? list.map((id, k) => memberRow(id, rid, "mention", k === S.mention.i)).join("") : `<div class="rp-empty caption">No bot called “${esc(S.mention.q)}” in this room</div>`}</div>`; }
    return `<div class="composer-area"><div class="column" style="position:relative">${menu}<div class="composer${none ? " disabled" : ""}">
      <label class="sr-only" for="rmsg">Message ${esc(roomName(rid))}</label><textarea id="rmsg" data-key="rmsg-${rid}" rows="1" role="combobox" aria-expanded="${!!S.mention}" aria-controls="mention-list" ${S.mention && mentionMatches(rid).length ? `aria-activedescendant="mn-${mentionMatches(rid)[S.mention.i]}"` : ""}
        placeholder="${none ? "Add a bot to this room to send a message" : "Message the room · @ to mention a bot"}" ${none ? "disabled" : ""}>${esc(draft)}</textarea>
      <div class="bar"><span class="spacer"></span>${working ? `<button class="send stop" data-act="rstop" aria-label="Stop (Esc)" data-tip="Stop (Esc)" data-key="rstop">${icon("Stop")}</button>`
        : `<button class="send${draft.trim() ? " ready" : ""}" data-act="rsend" aria-label="Send" data-tip="${draft.trim() ? "Send (Enter)" : "Type a message first"}" ${draft.trim() && !none ? "" : "disabled"}>${icon("Send")}</button>`}</div></div></div></div>`;
  }

  /* ---------- the room view ---------- */
  BB.views.room = () => {
    const rid = S.view.id, r = room(rid); if (!r) return BB.views.placeholder();
    const b = BBData.rooms.find((x) => x.id === rid); if (b) b.unread = false;
    if (S.shell === "loading") return `<header class="page-head">${BB.narrowStart()}<span class="sk" style="width:140px;height:16px"></span></header><div class="scroll"></div>`;
    let body;
    if (!r.msgs.length && r.members.length) body = `<div class="empty"><span class="ring">${icon("Room", "ic-20")}</span><h2>${esc(roomName(rid))}</h2><p>${esc(listNames(r.members))} ${r.members.length === 1 ? "is" : "are"} here. @mention a bot to ask it${r.def ? `, or ${esc(name(r.def))} answers` : ""}.</p></div>`;
    else body = `<div class="column transcript">${r.msgs.map((e, i) => entryHtml(e, i, rid)).join("")}
      ${!r.members.length ? `<div class="empty in-room"><span class="ring">${icon("Room", "ic-20")}</span><h2 class="h-s">No bots in this room</h2><p>Add a bot to start talking here. The history stays.</p><button class="btn primary" data-act="rmembersadd">${icon("Add")}Add bot</button></div>` : ""}</div>`;
    return header(rid) + `<div class="scroll room-scroll" data-room="${rid}">${body}</div>` + composer(rid);
  };

  /* ---------- sending: who answers (Q6, Q29) ---------- */
  function send(rid) {
    const r = room(rid), text = (S.roomDrafts[rid] || "").trim(); if (!text || !r.members.length) return;
    r.msgs.push({ t: "you", time: BB.now(), text }); S.roomDrafts[rid] = ""; S.mention = null;
    const order = []; text.replace(/@([A-Za-z]+)/g, (m, n) => { const b = BBData.bots.find((x) => x.name === n); if (b && r.members.includes(b.id) && !order.includes(b.id)) order.push(b.id); return m; });
    let answer = order.length ? order : r.def ? [r.def] : [];
    if (!answer.length) r.msgs.push({ t: "event", icon: "Mention", text: "Nobody was asked. @mention a bot to get an answer." });
    const paused = answer.filter((id) => S.paused[id]);
    for (const id of paused) { r.msgs.push({ t: "event", icon: "Paused", text: `${name(id)} is paused. Your message waits until you resume ${name(id)}`, action: { act: "rresume", arg: `${rid}:${id}`, label: "Resume" } }); (r.waiting = r.waiting || []).push(id); }
    answer = answer.filter((id) => !S.paused[id]);
    if (answer.length) enqueue(rid, answer);
    BB.render();
  }

  /* ---------- actions ---------- */
  const closeMenus = () => { S.menu = null; };
  Object.assign(BB.acts, {
    rtoglog: (i) => { const e = room(S.view.id).msgs[+i]; e.log.open = !e.log.open; BB.render(); },
    rsend: () => send(S.view.id),
    rstop: () => stopRoom(S.view.id),
    rmembers: () => { S.menu = S.menu === "rmembers" || S.menu === "raddbot" ? null : "rmembers"; BB.render(); },
    rmembersadd: () => { S.menu = "raddbot"; BB.render(); },
    raddmenu: () => { S.menu = "raddbot"; BB.render(); },
    roptions: () => { S.menu = S.menu === "roptions" ? null : "roptions"; BB.render(); },
    radd: (id) => { const rid = S.view.id, r = room(rid); if (!r.members.includes(id)) r.members.push(id); r.msgs.push({ t: "event", icon: "Add", text: `${name(id)} joined the room · ${BB.now()}` }); S.menu = "rmembers"; BB.render(); BB.say(`${name(id)} joined ${roomName(rid)}`); },
    rremove: (id) => {
      const rid = S.view.id, r = room(rid), was = { members: [...r.members], def: r.def, n: r.msgs.length };
      r.members = r.members.filter((x) => x !== id);
      const wasDef = r.def === id; if (wasDef) r.def = null;  // Q31: falls back to Nobody
      r.msgs.push({ t: "event", icon: "Close", text: wasDef ? `${name(id)} left the room. Nobody answers by default now. · ${BB.now()}` : `${name(id)} left the room · ${BB.now()}` });
      if (!r.members.length) closeMenus();
      BB.render(); BB.say(`${name(id)} left ${roomName(rid)}`);
      BB.toast(`${name(id)} left ${roomName(rid)}`, { label: "Undo", run: () => { r.members = was.members; r.def = was.def; r.msgs.length = was.n; BB.render(); BB.say(`${name(id)} is back in ${roomName(rid)}`); } });
    },
    rresume: (arg) => { const [rid, id] = arg.split(":"); delete S.paused[id]; const r = room(rid); r.waiting = (r.waiting || []).filter((x) => x !== id);
      r.msgs = r.msgs.map((e) => e.action && e.action.arg === arg ? { ...e, action: null, text: e.text.replace(/\. Your message waits until you resume .*/, " was paused. Resumed by You") } : e);
      BB.say(`${name(id)} resumed`); enqueue(rid, [id]); BB.render(); },
    rrename: () => { closeMenus(); S.dialog = { kind: "rename", name: roomName(S.view.id), err: "" }; openDialog("rn-name"); },
    rdelete: () => { closeMenus(); S.dialog = { kind: "delete" }; openDialog("rd-cancel"); },
    newroom: () => { closeMenus(); S.drawer = false; S.dialog = { kind: "new", name: "", bots: [], def: "", errs: {} }; openDialog("nr-name"); },
    dlgclose: () => { S.dialog = null; BB.render(); const k = BB._dlgReturn && document.querySelector(`[data-key="${BB._dlgReturn}"]`); k && k.focus(); },
    nrcreate: () => {
      const d = S.dialog, nm = d.name.trim(); d.errs = {};
      if (!nm) d.errs.name = "Give the room a name.";
      else { const dup = BBData.rooms.find((x) => x.name.toLowerCase() === nm.toLowerCase()); if (dup) d.errs.name = `You already have a room called ${dup.name}`; }
      if (!d.bots.length) d.errs.bots = "Pick at least one bot";
      if (Object.keys(d.errs).length) { BB.render(); const f = document.querySelector(d.errs.name ? "#nr-name" : "[data-key='nr-bot-ada']"); f && f.focus(); BB.say(Object.values(d.errs).join(". "), true); return; }
      const id = "room" + Date.now();
      BBData.rooms.push({ id, name: nm }); S.roomData[id] = { members: BBData.bots.map((b) => b.id).filter((b) => d.bots.includes(b)), def: d.def && d.bots.includes(d.def) ? d.def : null, msgs: [] };
      S.dialog = null; BB.acts.go("room:" + id); BB.toast("Room created"); const t = document.getElementById("rmsg"); t && t.focus();
    },
    rnsave: () => {
      const d = S.dialog, nm = d.name.trim(), rid = S.view.id;
      if (!nm) d.err = "Give the room a name.";
      else { const dup = BBData.rooms.find((x) => x.id !== rid && x.name.toLowerCase() === nm.toLowerCase()); d.err = dup ? `You already have a room called ${dup.name}` : ""; }
      if (d.err) { BB.render(); document.getElementById("rn-name").focus(); return; }
      BBData.rooms.find((x) => x.id === rid).name = nm; S.dialog = null; BB.render(); BB.toast(`Renamed to ${nm}`);
    },
    rdelgo: () => { const rid = S.view.id, nm = roomName(rid); stopRoom(rid); BBData.rooms.splice(BBData.rooms.findIndex((x) => x.id === rid), 1); delete S.roomData[rid]; S.dialog = null; BB.acts.go("needs"); BB.toast(`${nm} deleted`); },
    mpick: (id) => pickMention(id),
  });
  const openDialog = (focusId) => { const a = document.activeElement; BB._dlgReturn = a && a.dataset ? a.dataset.key : null; BB.render(); const f = document.getElementById(focusId) || document.querySelector(`[data-key="${focusId}"]`); f && f.focus(); };
  function pickMention(id) {
    const rid = S.view.id, ta = document.getElementById("rmsg"); if (!ta) return;
    const pos = ta.selectionStart, before = ta.value.slice(0, pos).replace(/@([A-Za-z]*)$/, `@${name(id)} `);
    S.roomDrafts[rid] = before + ta.value.slice(pos); S.mention = null; BB.render();
    const t = document.getElementById("rmsg"); t.focus(); t.setSelectionRange(before.length, before.length);
  }

  /* ---------- dialogs: New room (F8.1), Rename, Delete (F8.2) ---------- */
  BB.overlays.room = () => "";
  const dialogHtml = () => {
    const d = S.dialog; if (!d) return "";
    if (d.kind === "delete") { const nm = esc(roomName(S.view.id));
      return `<div class="overlay" data-act="dlgclose"></div><div class="dialog s" role="alertdialog" aria-modal="true" aria-labelledby="rd-t" aria-describedby="rd-d">
        <div class="dialog-head"><h2 id="rd-t">Delete ${nm}?</h2><button class="icon-btn" data-act="dlgclose" aria-label="Close">${icon("Close")}</button></div>
        <p id="rd-d" style="margin:0">The conversation is deleted for good. Your bots and their own chats stay.</p>
        <div class="dialog-foot"><button class="btn secondary" data-act="dlgclose" data-key="rd-cancel">Cancel</button><button class="btn danger" data-act="rdelgo">Delete room</button></div></div>`; }
    if (d.kind === "rename") return `<div class="overlay" data-act="dlgclose"></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="rn-t">
        <div class="dialog-head"><h2 id="rn-t">Rename room</h2><button class="icon-btn" data-act="dlgclose" aria-label="Close">${icon("Close")}</button></div>
        <label class="field"><span class="flabel">Name</span><input id="rn-name" data-key="rn-name" class="${d.err ? "err" : ""}" value="${esc(d.name)}" placeholder="For example, Research desk" autocomplete="off" aria-invalid="${!!d.err}" ${d.err ? 'aria-describedby="rn-err"' : ""}>${d.err ? `<span class="ferr" id="rn-err">${icon("Failed", "ic-12")}${esc(d.err)}</span>` : ""}</label>
        <div class="dialog-foot"><button class="btn secondary" data-act="dlgclose">Cancel</button><button class="btn primary" data-act="rnsave">Save name</button></div></div>`;
    const e = d.errs || {};
    return `<div class="overlay" data-act="dlgclose"></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="nr-t">
      <div class="dialog-head"><h2 id="nr-t">New room</h2><button class="icon-btn" data-act="dlgclose" aria-label="Close">${icon("Close")}</button></div>
      <div class="nr-body">
      <label class="field"><span class="flabel">Name</span><input id="nr-name" data-key="nr-name" class="${e.name ? "err" : ""}" value="${esc(d.name)}" placeholder="For example, Research desk" autocomplete="off" aria-invalid="${!!e.name}" ${e.name ? 'aria-describedby="nr-name-err"' : ""}>${e.name ? `<span class="ferr" id="nr-name-err">${icon("Failed", "ic-12")}${esc(e.name)}</span>` : ""}</label>
      <fieldset class="nr-bots" ${e.bots ? 'aria-describedby="nr-bots-err"' : ""}><legend class="flabel">Bots</legend>${e.bots ? `<span class="ferr" id="nr-bots-err">${esc(e.bots)}</span>` : '<span class="caption">Pick the bots that can answer here.</span>'}
        ${BBData.bots.map((b) => `<label class="member-row pick"><input type="checkbox" data-nrbot="${b.id}" data-key="nr-bot-${b.id}" ${d.bots.includes(b.id) ? "checked" : ""}>${BB.avatar(b.id, 20)}<span class="mr-name">${esc(b.name)}</span></label>`).join("")}</fieldset>
      <label class="field"><span class="flabel">Answers when nobody is @mentioned</span><span class="select"><select id="nr-def" data-key="nr-def"><option value="">Nobody, ask me</option>${d.bots.map((id) => `<option value="${id}" ${d.def === id ? "selected" : ""}>${esc(name(id))}</option>`).join("")}</select>${icon("Chevron down")}</span><span class="caption">Only bots ticked above can answer by default.</span></label>
      </div><div class="dialog-foot"><button class="btn secondary" data-act="dlgclose">Cancel</button><button class="btn primary" data-act="nrcreate">Create room</button></div></div>`;
  };

  /* ---------- wire inputs after each render ---------- */
  BB.afterRender.push(() => {
    const layer = document.getElementById("layer");
    if (S.dialog) layer.insertAdjacentHTML("beforeend", dialogHtml());
    const d = S.dialog;
    if (d && d.kind === "new") {
      const n = document.getElementById("nr-name"); n.oninput = () => { d.name = n.value; };
      document.querySelectorAll("[data-nrbot]").forEach((c) => (c.onchange = () => { const id = c.dataset.nrbot; d.bots = c.checked ? [...d.bots, id] : d.bots.filter((x) => x !== id); if (!d.bots.includes(d.def)) d.def = ""; const k = c.dataset.key; BB.render(); const f = document.querySelector(`[data-key="${k}"]`); f && f.focus(); }));
      const s = document.getElementById("nr-def"); s.onchange = () => { d.def = s.value; };
      n.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); BB.acts.nrcreate(); } };
    }
    if (d && d.kind === "rename") { const n = document.getElementById("rn-name"); n.oninput = () => { d.name = n.value; }; n.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); BB.acts.rnsave(); } }; }
    const def = document.getElementById("r-def");
    if (def) def.onchange = () => { const rid = S.view.id, r = room(rid); r.def = def.value || null; r.msgs.push({ t: "event", icon: "Mention", text: r.def ? `${name(r.def)} answers by default now · ${BB.now()}` : `Nobody answers by default now · ${BB.now()}` }); BB.render(); const x = document.getElementById("r-def"); x && x.focus(); };
    const sc = document.querySelector(".room-scroll"); if (sc) sc.scrollTop = sc.scrollHeight;
    const ta = document.getElementById("rmsg");
    if (ta) {
      const rid = S.view.id;
      ta.oninput = () => {
        S.roomDrafts[rid] = ta.value;
        const m = ta.value.slice(0, ta.selectionStart).match(/(?:^|\s)@([A-Za-z]*)$/);
        const had = !!S.mention; S.mention = m ? { q: m[1], i: had ? S.mention.i : 0 } : null;
        const caret = ta.selectionStart; BB.render(); const t = document.getElementById("rmsg"); t.focus(); t.setSelectionRange(caret, caret);
      };
      ta.onkeydown = (e) => {
        if (S.mention) { const list = mentionMatches(rid);
          if (e.key === "ArrowDown") { S.mention.i = Math.min(list.length - 1, S.mention.i + 1); e.preventDefault(); rerenderKeep(); return; }
          if (e.key === "ArrowUp") { S.mention.i = Math.max(0, S.mention.i - 1); e.preventDefault(); rerenderKeep(); return; }
          if ((e.key === "Enter" || e.key === "Tab") && list.length) { e.preventDefault(); pickMention(list[S.mention.i]); return; }
          if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); S.mention = null; rerenderKeep(); return; } }
        if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); send(rid); const t = document.getElementById("rmsg"); t && t.focus(); }
      };
    }
  });
  const rerenderKeep = () => { const ta = document.getElementById("rmsg"); const c = ta ? ta.selectionStart : 0; BB.render(); const t = document.getElementById("rmsg"); if (t) { t.focus(); t.setSelectionRange(c, c); } };
  // live run clock in rooms
  setInterval(() => { if (S.view.type !== "room") return; const job = (S.rq[S.view.id] || [])[0]; const el = document.querySelector("[data-room-time]"); if (job && job.started && el) el.textContent = fmt(Math.max(1, Math.round((Date.now() - job.started) / 1000))); }, 1000);
  // close room menus on outside click
  document.addEventListener("mousedown", (e) => { if (["rmembers", "raddbot", "roptions"].includes(S.menu) && !e.target.closest(".bot-menu-wrap") && !e.target.closest(".def-btn")) { S.menu = null; BB.render(); } });

  /* ---------- keys: Esc closes the mention menu, menus, dialogs; Esc stops the room's run; Ctrl+Enter allows a room request ---------- */
  BB.keys.push((e, mod) => {
    if (S.dialog && e.key === "Escape") { BB.acts.dlgclose(); return true; }
    if (S.view.type !== "room") return false;
    if (e.key === "Escape" && busy(S.view.id) && !S.menu && !S.mention) { e.preventDefault(); stopRoom(S.view.id); return true; }
    if (mod && e.key === "Enter" && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName) && S.shell !== "error") {
      const it = S.items.find((i) => i.room === S.view.id && i.group === "blocked" && i.type === "command" && !i.risk); if (!it) return false;
      e.preventDefault(); BB.answer(it.id, "allowed"); return true; }
    return false;
  });
  // S.dialog must close before the global Esc handler treats it (app.js closes S.dialog too)

  /* ---------- approvals asked in a room (Q28): the card lives in the room, and in Needs you ---------- */
  BB.onAnswered.push((it, verdict) => {
    if (!it.room) return;
    const r = room(it.room); if (!r) return;
    const host = r.msgs.find((e) => e.card === it.id); if (host) host.card = null;
    const t = BB.now();
    const m = { allowed: { icon: "Allow", text: `Allowed once by You · ${t}` }, always: { icon: "Allow", text: `Always allowed by You · ${t}` }, denied: { icon: "Deny", tone: "neutral", text: `Denied by You · ${t}` }, expired: { icon: "Paused", tone: "neutral", text: `Expired · denied automatically · ${t}` } }[verdict];
    if (m) r.msgs.push({ t: "marker", ...m, detail: "· " + it.command.slice(0, 32) + (it.command.length > 32 ? "…" : "") });
    if (verdict === "allowed" || verdict === "always") enqueue(it.room, [it.bot]);
    else r.msgs.push({ t: "bot", bot: it.bot, time: t, text: "OK, I won’t install them. I’ll run the suite with the tools that are already in the project." });
  });
  BB.acts.roomask = () => {
    if (S.items.some((i) => i.id === "ada-room")) return;
    const r = room("research"); if (!r) return;
    if (!r.members.includes("ada")) r.members.push("ada");
    r.msgs.push({ t: "you", time: BB.now(), text: "@Ada install the test tools and run the full suite." },
      { t: "bot", bot: "ada", time: BB.now(), text: "", log: { state: "done", open: false, steps: SCRIPTS.ada.steps.slice(0, 1), summary: "Worked 5s · 1 step" }, card: "ada-room" });
    S.items.push({ id: "ada-room", bot: "ada", room: "research", group: "blocked", type: "command", kind: "Command", age: "now", title: "Ada wants to run a command",
      command: "npm install --save-dev vitest @testing-library/react", reason: "To install the test tools before running the suite." });
    BB.say("Ada is waiting on you in Research desk", true);
    BB.acts.go("room:research");
  };
  BB.acts.roomreset = () => { Object.values(S.rq || {}).forEach((q) => (q || []).forEach((j) => clearInterval(j.timer))); S.items = S.items.filter((i) => !i.room); seed(); BB.render(); };
  BB.acts.roompause = () => { if (S.paused.juno) delete S.paused.juno; else S.paused.juno = true; BB.render(); };

  /* ---------- prototype states menu: Rooms section ---------- */
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, label, on) => `<button data-act="${act}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Rooms</span>
      ${b("roomask", "Ada asks in Research desk", S.items.some((i) => i.id === "ada-room"))}${b("roompause", "Juno paused: " + (S.paused.juno ? "yes" : "no"), !!S.paused.juno)}${b("roomreset", "Reset rooms", false)}`);
  };
})();
