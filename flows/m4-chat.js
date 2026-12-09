// M4 Chat: F4.1 send and watch it work, F4.2 model / effort / mode / permissions, F4.3 Stop and Continue.
// Approval cards and markers come from m3-approvals.js (BB.cardHtml, BB.markerHtml). Runs are simulated.
(() => {
  const S = BB.S, esc = BB.esc;
  const L = BBData.logs, R = BBData.runs;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  const prefs = (id) => (S.prefs[id] = S.prefs[id] || { model: "Sonnet 5.5", effort: "Default", mode: "Build", perm: "Supervised" });
  S.endDetail = {}; S.stopped = {}; S.jump = {}; S.mp = { tab: "Claude", q: "" };

  /* ---------- tiny markdown: paragraphs, - lists, `code`, **bold**, ```fences ---------- */
  const inline = (s) => esc(s).replace(/`([^`]+)`/g, "<code>$1</code>").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  BB.md = (text) => {
    const out = []; const lines = text.split("\n"); let list = null;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith("```")) { const lang = l.slice(3) || "text"; const code = []; i++; while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
        if (list) { out.push(`<ul>${list.join("")}</ul>`); list = null; }
        out.push(`<div class="codeblock"><div class="cb-head"><span>${esc(lang)}</span><button class="icon-btn s" aria-label="Copy" data-tip="Copy" data-act="copy">${icon("Copy")}</button></div><pre>${esc(code.join("\n"))}</pre></div>`); continue; }
      if (l.startsWith("- ")) { (list = list || []).push(`<li>${inline(l.slice(2))}</li>`); continue; }
      if (list) { out.push(`<ul>${list.join("")}</ul>`); list = null; }
      if (l.trim()) out.push(`<p>${inline(l)}</p>`);
    }
    if (list) out.push(`<ul>${list.join("")}</ul>`);
    return out.join("");
  };
  BB.acts.copy = () => BB.toast("Copied");

  /* ---------- seed chats from the scenario ---------- */
  const you = (time, text) => ({ t: "you", time, text });
  const turn = (time, log, text) => ({ t: "turn", time, log, text: text || "" });
  const doneLog = (src, n) => ({ state: src.extra ? "fail" : "done", summary: src.summary, extra: src.extra, steps: n ? src.steps.slice(0, n) : src.steps, open: false });
  BB.onScenario.push((key) => {
    if (key && key !== "adaCard") return;   // failNext / computers don't reset chats
    Object.values(S.runs).forEach((r) => clearInterval(r.timer));
    S.runs = {}; S.ends = {}; S.endDetail = {}; S.stopped = {}; S.paused = {}; S.jump = {};
    const has = (id) => S.items.some((i) => i.id === id && i.group === "blocked");
    // Ada: a hand-off (prototype option) replaces the command request, and back
    if (S.proto.adaCard === "command" && has("ada-hand")) { const i = S.items.findIndex((x) => x.id === "ada-hand"); S.items[i] = BBData.needsYou().find((x) => x.id === "ada-cmd"); }
    if (S.proto.adaCard === "handoff" && has("ada-cmd")) {
      const i = S.items.findIndex((x) => x.id === "ada-cmd");
      S.items[i] = { id: "ada-hand", bot: "ada", group: "blocked", type: "handoff", kind: "Hand-off", age: "1m", title: "Ada needs you to sign in to GitHub",
        step: "Sign in to GitHub on Ada’s computer so Ada can open the pull request. Take control to do it, then come back here." };
    }
    const C = S.chats = {};
    if (has("ada-hand")) C.ada = [you("10:38", "Open a pull request for the footer fix when the tests pass."), turn("10:40", { state: "done", summary: "Worked 2m · 9 steps", steps: L.adaTests.steps.slice(0, 4), open: false }), { t: "card", id: "ada-hand" }];
    else if (has("ada-cmd")) C.ada = [you("10:38", "Can you add tests for the footer links before you merge?"), turn("10:40", { state: "done", summary: "Worked 9s · 3 steps", steps: L.adaTests.steps.slice(0, 3), open: false }), { t: "card", id: "ada-cmd" }];
    else { C.ada = [you("10:38", "Can you add tests for the footer links before you merge?"), turn("10:42", doneLog(L.adaTests), "Done. The tests found that the Privacy link opened a new tab, so I fixed it. All three links pass now."), you("10:44", "Great. Update the changelog and push.")]; }
    C.max = [you("11:17", "Can you draft the release notes for 2.4 from the merged pull requests?"), turn("11:20", { state: "done", summary: "Worked 30m · 41 steps", steps: R.notes.steps, open: false })];
    if (has("max-cont")) C.max.push({ t: "divider", label: "New since you left" }, { t: "card", id: "max-cont" }); else C.max[1].text = "The release notes are ready for review.";
    C.juno = [you("10:20", "Deploy the site when the tests pass."), turn("10:24", { state: "done", summary: "Worked 2m · 6 steps", steps: R.deploy.steps.slice(0, 1), open: false })];
    if (has("juno-perm")) C.juno.push({ t: "card", id: "juno-perm" });
    C.rex = [you("9:50", "Change the footer links and run the tests."), turn("9:52", { state: "fail", summary: "Worked 1m · 5 steps", extra: "1 failed", steps: L.adaTests.steps.slice(0, 6), open: false }, "The tests broke after the footer change. The Privacy link test expects the same tab. Should I fix the test or the link?")];
    C.pip = [you("9:05", "Clean up the old build folder."), { t: "marker", icon: "Paused", tone: "neutral", text: "Expired · denied automatically · 9:12", detail: "· rm -rf build/" }, turn("9:13", null, "OK. I left the build folder as it is.")];
    for (const b of BBData.bots) if (!C[b.id]) C[b.id] = [];
    if (!has("ada-cmd") && !has("ada-hand")) BB.startRun("ada", "push");
    if (!has("juno-perm")) BB.startRun("juno", "deploy");
  });

  /* ---------- run engine ---------- */
  const elapsed = (r) => Math.max(1, Math.round((Date.now() - r.started) / 1000));
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  BB.startRun = (id, key, resume) => {
    if (S.paused[id] || S.runs[id]) return;
    const script = R[key] || R.generic;
    let r = resume;
    if (!r) { const t = turn(BB.now(), { state: "working", summary: "", steps: [], open: true }); (S.chats[id] = S.chats[id] || []).push(t); r = { key, script, i: 0, turn: t, started: Date.now() }; }
    else { r.turn.log.state = "working"; r.turn.log.open = true; r.started = Date.now() - (r.spent || 0); }
    delete S.ends[id]; delete S.stopped[id];
    S.runs[id] = r;
    r.timer = setInterval(() => tick(id), 1300);
    BB.say(`${name(id)} is working`);
  };
  // Take control (M6) holds a run: Ada waits, nothing ticks, the status shows "Waiting on you · you have control"
  BB.holdRun = (id) => { const r = S.runs[id]; if (!r || r.held) return; clearInterval(r.timer); r.held = true; r.spent = Date.now() - r.started; };
  BB.releaseRun = (id) => { const r = S.runs[id]; if (!r || !r.held) return; r.held = false; r.started = Date.now() - (r.spent || 0); r.timer = setInterval(() => tick(id), 1300); };
  function tick(id) {
    const r = S.runs[id]; if (!r || r.held) return;
    const st = r.script.steps;
    if (S.proto.failNext && r.i === 1) { // the prototype's "Next run fails" switch (any bot's next run)
      const fail = r.script.fail || R.install.fail, msg = fail.msg.replace(/^Ada/, name(id));
      clearInterval(r.timer); delete S.runs[id]; S.proto.failNext = false;
      r.turn.log = { ...r.turn.log, state: "fail", open: false, summary: `Worked ${elapsed(r)}s · ${r.i} step${r.i === 1 ? "" : "s"}`, extra: "1 failed" };
      S.chats[id].push({ t: "error", msg, raw: fail.raw, key: r.key, open: false });
      S.ends[id] = "failed"; S.endDetail[id] = fail.detail; BB.say(`${name(id)} failed: ${msg}`, true); BB.render(); return;
    }
    if (r.i < st.length) { r.turn.log.steps.push(st[r.i++]); BB.render(); return; }
    clearInterval(r.timer);
    r.turn.log = { ...r.turn.log, state: "done", open: false, summary: `Worked ${elapsed(r)}s · ${st.length} steps` };
    r.streaming = true; let n = 0; const full = r.script.reply;
    r.timer = setInterval(() => {
      n = Math.min(full.length, n + 7); r.turn.text = full.slice(0, n); r.turn.streaming = n < full.length;
      if (n >= full.length) { clearInterval(r.timer); delete S.runs[id]; S.ends[id] = "done"; BB.say(`${name(id)} is done`); }
      BB.render();
    }, 40);
  }
  BB.stopRun = (id) => {
    const r = S.runs[id]; if (!r) return;
    clearInterval(r.timer); delete S.runs[id];
    r.spent = Date.now() - r.started;
    r.turn.log = { ...r.turn.log, state: "interrupted", open: false, summary: `Interrupted after ${elapsed(r)}s · ${r.turn.log.steps.length} step${r.turn.log.steps.length === 1 ? "" : "s"}` };
    r.turn.streaming = false;
    S.stopped[id] = r; S.ends[id] = "interrupted"; BB.say(`${name(id)} interrupted`); BB.render();
  };
  Object.assign(BB.acts, {
    stop: () => BB.stopRun(S.view.id),
    cont: () => { const id = S.view.id, r = S.stopped[id]; if (r) BB.startRun(id, r.key, r); BB.render(); },
    retry: (i) => { const id = S.view.id, e = S.chats[id][+i]; S.chats[id].splice(+i, 1); delete S.ends[id]; BB.startRun(id, e.key); BB.render(); },
    toglog: (i) => { const e = S.chats[S.view.id][+i]; e.log.open = !e.log.open; BB.render(); },
    togerr: (i) => { const e = S.chats[S.view.id][+i]; e.open = !e.open; BB.render(); },
    jump: () => { S.jump[S.view.id] = false; const sc = document.querySelector(".chat-scroll"); if (sc) sc.scrollTop = sc.scrollHeight; BB.render(); },
  });

  /* ---------- transcript rendering ---------- */
  const stepHtml = (s) => {
    if (!Array.isArray(s)) return `<li class="step failed">${icon("Failed")}<span class="sx">${esc(s.text)}<details><summary>Details</summary><pre class="raw">${esc(s.raw)}</pre></details></span></li>`;
    const [ic, verb, target, extra, time] = s;
    return `<li class="step">${icon(ic)}<span class="sx">${esc(verb)}${target ? ` <code>${esc(target)}</code>` : ""}${extra ? ` <span class="caption">· ${esc(extra)}</span>` : ""}</span><span class="caption">${esc(time)}</span></li>`;
  };
  function logHtml(log, idx) {
    if (!log) return "";
    const r = S.runs[S.view.id];
    if (log.state === "working") {
      const cur = log.steps.length ? log.steps[log.steps.length - 1] : null;
      const s = r ? Math.max(1, Math.round((Date.now() - r.started) / 1000)) : 1;
      return `<div class="worklog live">${icon("Working", "spin")}<span>Working · <span data-run-time>${fmt(s)}</span> · ${log.steps.length} step${log.steps.length === 1 ? "" : "s"}${cur && Array.isArray(cur) ? ` <span class="now">· ${esc(cur[1])} ${esc(cur[2])}</span>` : ""}</span></div>
        <ul class="steps">${log.steps.map(stepHtml).join("")}</ul>`;
    }
    if (log.state === "interrupted") return `<div class="worklog">${icon("Stop")}<span>${esc(log.summary)}</span><button class="btn secondary s" data-act="cont" data-key="continue">${icon("Continue")}Continue</button></div>`;
    return `<button class="worklog" data-act="toglog" data-arg="${idx}" aria-expanded="${!!log.open}">${icon(log.open ? "Chevron down" : "Chevron right")}<span>${esc(log.summary)}${log.extra ? ` <span class="bad">· ${esc(log.extra)}</span>` : ""}</span></button>
      ${log.open ? `<ul class="steps">${log.steps.map(stepHtml).join("")}</ul>` : ""}`;
  }
  function entryHtml(e, i, id, prev) {
    if (e.t === "you") return `<div class="msg you"><div class="msg-head">${BB.youAvatar(24)}<span class="who">You</span><span class="caption">${e.time}</span></div><div class="msg-body">${esc(e.text)}</div></div>`;
    if (e.t === "turn") {
      const grouped = prev && prev.t === "turn";
      return `<div class="msg">${grouped ? "" : `<div class="msg-head">${BB.avatar(id, 24)}<span class="who">${esc(name(id))}</span><span class="caption">${e.time}</span></div>`}
        <div class="msg-body">${logHtml(e.log, i)}${e.text ? `<div class="md">${BB.md(e.text)}${e.streaming ? '<span class="caret" aria-hidden="true"></span>' : ""}</div>` : ""}</div></div>`;
    }
    if (e.t === "event") return `<div class="event-row">${icon(e.icon || "Take control", "ic-12")}<span>${esc(e.text)}</span></div>`;
    if (e.t === "divider") return `<div class="divider-label" role="separator"><span>${esc(e.label)}</span></div>`;
    if (e.t === "error") return `<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>${esc(e.msg)}</span>
      <div class="actions"><button class="btn secondary" data-act="retry" data-arg="${i}">Try again</button><button class="btn ghost" data-act="togerr" data-arg="${i}" aria-expanded="${!!e.open}">Details${icon(e.open ? "Chevron up" : "Chevron down", "ic-12")}</button></div>
      ${e.open ? `<pre class="raw">${esc(e.raw)}</pre>` : ""}</div></div>`;
    if (e.t === "card") return BB.cardHtml ? BB.cardHtml(e.id) : "";
    if (e.t === "marker") return BB.markerHtml ? BB.markerHtml(e) : "";
    return "";
  }

  /* ---------- composer ---------- */
  const PERM = { Supervised: ["Supervised", "Asks before commands and file edits."], "Auto-accept edits": ["Auto-accept edits", "Edits files without asking. Asks before commands."], "Full access": ["Full access", "Runs any command without asking."] };
  function menuHtml(kind, id) {
    const p = prefs(id);
    const item = (label, desc, sel, act, ic) => `<button class="menu-item" role="menuitemradio" aria-checked="${sel}" data-act="${act}" data-arg="${esc(label)}">${ic ? icon(ic) : ""}<span class="tx"><span>${esc(label)}</span>${desc ? `<span class="d">${esc(desc)}</span>` : ""}</span>${sel ? icon("Check", "ok") : ""}</button>`;
    if (kind === "effort") return `<div class="menu-pop" role="menu"><div class="menu-sec">How long ${esc(name(id))} thinks before answering</div>${[["Low", "Faster answers, less thinking."], ["Default", "Balanced."], ["High", "Thinks longer on hard tasks."]].map(([l, d]) => item(l, d, p.effort === l, "seteffort")).join("")}</div>`;
    if (kind === "mode") return `<div class="menu-pop" role="menu"><div class="menu-sec">Build makes changes · Plan only proposes them</div>${item("Build", "Makes changes and runs commands.", p.mode === "Build", "setmode", "Build mode")}${item("Plan", "Proposes a plan first. Changes nothing until you say so.", p.mode === "Plan", "setmode", "Plan mode")}</div>`;
    if (kind === "perm") return `<div class="menu-pop" role="menu"><div class="menu-sec">What ${esc(name(id))} can do without asking</div>${Object.values(PERM).map(([l, d]) => item(l, d, p.perm === l, "setperm", l === "Full access" ? "Full access" : l === "Supervised" ? "Supervised" : "Auto-accept edits")).join("")}</div>`;
    // model picker
    const q = S.mp.q.trim().toLowerCase();
    let list = BBData.models.filter((m) => (S.mp.tab === "Favourites" ? m.fav : true) && (!q || m.name.toLowerCase().includes(q)));
    let body;
    if (S.mp.tab === "Codex" && !q) body = `<div class="mp-empty">Connect a Codex subscription in Usage to use its models.</div>`;
    else if (!list.length) body = `<div class="mp-empty"><b>No models match “${esc(S.mp.q)}”</b><span class="caption">Try another name.</span></div>`;
    else body = list.map((m) => item(m.name, m.desc, p.model === m.name, "setmodel")).join("");
    return `<div class="menu-pop picker" role="dialog" aria-label="Model"><div class="mp-search">${icon("Search")}<input id="mp-q" data-key="mp-q" placeholder="Search models" value="${esc(S.mp.q)}" autocomplete="off"></div>
      <div class="mp-tabs" role="tablist">${["Favourites", "Claude", "Codex"].map((t) => `<button role="tab" aria-selected="${S.mp.tab === t}" data-act="mptab" data-arg="${t}">${t === "Favourites" ? icon("Favourite", "ic-12") : ""}${t}</button>`).join("")}</div>
      <div class="mp-list">${body}</div><div class="mp-foot caption">Models come from your logins. <button class="link" data-act="soon" data-arg="Logins (M10 Usage)">Manage logins</button></div></div>`;
  }
  function composer(id) {
    const p = prefs(id), running = !!S.runs[id], paused = !!S.paused[id], nm = esc(name(id));
    const draft = S.drafts[id] || "";
    const pill = (kind, ic, label, tip, risk) => `<span class="pill-wrap"><button class="pill${risk ? " risk" : ""}" data-act="menu" data-arg="${kind}" aria-haspopup="true" aria-expanded="${S.menu === kind}" aria-label="${tip}: ${esc(label)}" data-tip="${tip}" data-key="pill-${kind}">${icon(ic)}${esc(label)}${icon(S.menu === kind ? "Chevron up" : "Chevron down", "ic-12")}</button>${S.menu === kind ? menuHtml(kind, id) : ""}</span>`;
    const pausedBanner = paused ? `<div class="banner-inline">${icon("Info")}<span><b>${nm} is paused</b> Messages wait until you resume.</span><span class="spacer"></span><button class="btn secondary" data-act="resume" data-key="resume">Resume</button></div>` : "";
    const jump = S.jump[id] ? `<button class="jump-pill" data-act="jump" aria-label="Jump to new messages">New messages${icon("Chevron down")}</button>` : "";
    return `<div class="composer-area"><div class="column" style="position:relative">${jump}${pausedBanner}<div class="composer${paused ? " disabled" : ""}">
      <label class="sr-only" for="msg">Message ${nm}</label><textarea id="msg" data-key="composer-${id}" rows="1" placeholder="${paused ? `${nm} is paused. Resume to send messages.` : `Message ${nm}`}" ${paused ? "disabled" : ""}>${esc(draft)}</textarea>
      <div class="bar">${paused ? "" : pill("model", "Model", p.model, "Model") + pill("effort", "Effort", "Effort: " + p.effort, `How long ${nm} thinks before answering`) + pill("mode", p.mode === "Plan" ? "Plan mode" : "Build mode", p.mode, "Build makes changes · Plan only proposes them") + pill("perm", p.perm === "Full access" ? "Full access" : p.perm === "Auto-accept edits" ? "Auto-accept edits" : "Supervised", p.perm, `What ${nm} can do without asking`, p.perm === "Full access")}
      <span class="spacer"></span>${running ? `<button class="send stop" data-act="stop" aria-label="Stop ${nm} (Esc)" data-tip="Stop ${nm} (Esc)" data-key="stop">${icon("Stop")}</button>` : `<button class="send${draft.trim() ? " ready" : ""}" data-act="send" aria-label="Send" data-tip="${draft.trim() ? "Send (Enter)" : "Type a message first"}" ${draft.trim() && !paused ? "" : "disabled"}>${icon("Send")}</button>`}</div></div></div></div>`;
  }
  Object.assign(BB.acts, {
    menu: (k) => { S.menu = S.menu === k ? null : k; if (k === "model") S.mp = { tab: "Claude", q: "" }; BB.render(); },
    setmodel: (v) => { prefs(S.view.id).model = v; S.menu = null; BB.render(); },
    seteffort: (v) => { prefs(S.view.id).effort = v; S.menu = null; BB.render(); },
    setmode: (v) => { prefs(S.view.id).mode = v; S.menu = null; BB.render(); },
    setperm: (v) => { prefs(S.view.id).perm = v; S.menu = null; BB.render(); },
    mptab: (t) => { S.mp.tab = t; BB.render(); },
    send: () => {
      const id = S.view.id, text = (S.drafts[id] || "").trim(); if (!text || S.paused[id]) return;
      S.chats[id].push(you(BB.now(), text)); S.drafts[id] = ""; delete S.ends[id];
      if (!S.runs[id]) BB.startRun(id, "generic"); BB.render();
      const sc = document.querySelector(".chat-scroll"); if (sc) sc.scrollTop = sc.scrollHeight;
    },
  });
  // close menus on outside click
  document.addEventListener("mousedown", (e) => { if (S.menu && !e.target.closest(".pill-wrap") && !e.target.closest(".bot-menu-wrap")) { S.menu = null; BB.render(); } });

  /* ---------- chat view ---------- */
  const skeletonMain = () => `<header class="page-head">${BB.narrowStart()}<span class="sk" style="width:24px;height:24px;border-radius:50%"></span><span class="sk" style="width:120px;height:16px"></span></header>
    <div class="scroll"><div class="column transcript">${[60, 75, 40, 70, 55, 65].map((w) => `<span class="sk" style="width:${w}%;height:14px"></span>`).join("")}</div></div>`;
  BB.views.chat = () => {
    if (S.shell === "loading") return skeletonMain();
    if (S.shell === "nobots") return `<header class="page-head">${BB.narrowStart()}</header><div class="empty"><span class="ring">${icon("Bot", "ic-20")}</span><h2>No bots yet</h2><p>A bot does work for you in its own chat. Create one to get started.</p><button class="btn primary l" data-act="newbot">${icon("Add")}New bot</button></div>`;
    const id = S.view.id, b = BB.bot(id); if (!b) return BB.views.placeholder();
    const chat = S.chats[id] = S.chats[id] || [];
    const head = `<header class="page-head">${BB.narrowStart()}${BB.avatar(id, 24)}<h1>${esc(b.name)}</h1>
      ${["private", "browser", undefined].includes(b.where) ? `<span class="badge" tabindex="0" data-tip="${esc(b.name)} works in a box apart from your computer" data-tip-pos="below">${icon("Box")}In a box</span>` : ""}<span class="spacer"></span>
      <button class="icon-btn" aria-label="Computer" data-tip="Computer" data-tip-pos="below" data-act="computer" data-key="computer-btn" ${S.sidePanel && S.sidePanel.type === "computer" ? 'aria-pressed="true"' : ""}>${icon("Computers")}</button>
      ${BB.botMenuButton ? BB.botMenuButton(id) : ""}</header>`;
    const body = chat.length ? `<div class="column transcript">${chat.map((e, i) => entryHtml(e, i, id, chat[i - 1])).join("")}</div>`
      : `<div class="empty"><span class="ring">${icon("Bot", "ic-20")}</span><h2>Ask ${esc(b.name)} for something</h2><p>${esc(b.name)} works in a box apart from your computer. Describe the task the way you’d brief a teammate.</p></div>`;
    return head + (BB.watchPill ? BB.watchPill(id) : "") + `<div class="scroll chat-scroll" data-chat="${id}">${body}</div>` + composer(id);
  };

  /* ---------- keep scroll position across re-renders; show the jump pill (plan 07 F2) ---------- */
  BB.beforeRender.push(() => {
    const sc = document.querySelector(".chat-scroll");
    BB._scroll = sc ? { id: sc.dataset.chat, top: sc.scrollTop, h: sc.scrollHeight, bottom: sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 24 } : null;
  });
  BB.afterRender.push(() => {
    const sc = document.querySelector(".chat-scroll"); if (!sc) return;
    const prev = BB._scroll;
    if (!prev || prev.id !== sc.dataset.chat || prev.bottom) sc.scrollTop = sc.scrollHeight;
    else { sc.scrollTop = prev.top; if (sc.scrollHeight > prev.h + 4 && !S.jump[sc.dataset.chat]) { S.jump[sc.dataset.chat] = true; BB.say("New messages below"); setTimeout(BB.render, 0); } }
    sc.onscroll = () => { if (S.jump[sc.dataset.chat] && sc.scrollTop + sc.clientHeight >= sc.scrollHeight - 24) { S.jump[sc.dataset.chat] = false; BB.render(); } };
    const ta = document.getElementById("msg");
    if (ta) {
      const id = S.view.id;
      ta.oninput = () => { const had = !!(S.drafts[id] || "").trim(); S.drafts[id] = ta.value; if (had !== !!ta.value.trim()) { const s = document.querySelector(".send:not(.stop)"); if (s) { s.disabled = !ta.value.trim(); s.classList.toggle("ready", !!ta.value.trim()); s.dataset.tip = ta.value.trim() ? "Send (Enter)" : "Type a message first"; } } };
      ta.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.ctrlKey && !e.metaKey) { e.preventDefault(); BB.acts.send(); } };
    }
    const mq = document.getElementById("mp-q");
    if (mq) { if (document.activeElement !== mq && !BB._mpTyped) mq.focus(); mq.oninput = () => { S.mp.q = mq.value; BB._mpTyped = true; BB.render(); const m = document.getElementById("mp-q"); m.focus(); m.setSelectionRange(m.value.length, m.value.length); }; }
    else BB._mpTyped = false;
  });
  // live run clock without a full re-render
  setInterval(() => { const r = S.runs[S.view.id]; const el = document.querySelector("[data-run-time]"); if (r && el) el.textContent = fmt(Math.max(1, Math.round((Date.now() - r.started) / 1000))); }, 1000);

  /* ---------- keys: Esc stops the bot in view (no confirmation; Continue picks it up) ---------- */
  BB.keys.push((e) => {
    if (e.key === "Escape" && S.view.type === "chat" && S.runs[S.view.id] && !S.overlay && !S.menu && !S.sidePanel) { e.preventDefault(); BB.stopRun(S.view.id); const c = document.querySelector('[data-key="continue"]'); c && c.focus(); return true; }
    return false;
  });
})();
