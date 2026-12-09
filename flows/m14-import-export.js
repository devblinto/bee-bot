// M14 Import & export, F14.1 Move from another bot app (approved 2026-12-09; Figma section 410:108543, frames F14.1 1 to 12 and 10b).
// Owner answers: Q46 Import & export is a Settings section · Q52 placeholder app names Bot app A, B, C (assumption until the
// launch list is known) · a moved bot arrives with no computer and the source app isn't changed.
// The prototype can't look inside other apps: the scan and the move are timed, and the Prototype states menu picks how they end.
(() => {
  const S = BB.S, esc = BB.esc;
  const APPS = [
    { id: "a", name: "Bot app A", bots: [["scout", "Scout", "Last used 2 days ago"], ["wren", "Wren", "Last used 3 weeks ago"]] },
    { id: "b", name: "Bot app B", bots: [["moss", "Moss", "Last used 5 days ago"]] },
    { id: "c", name: "Bot app C", missing: true },
  ];
  // What comes over with Scout (sample data in the flow file)
  const PARTS = [["skills", 12, "skill", "skills", "Instructions Scout follows"], ["routines", 3, "routine", "routines", "Paused until you check them"],
    ["memories", 48, "memory", "memories", "What Scout remembers about your work"], ["apps", 2, "app", "apps", "Apps Scout is connected to"],
    ["chats", 86, "chat", "chats", "With their run history"]];
  const X = S.ie = { scan: "found", find: "found", end: "ok", move: null, scanned: false, proto: "found" };
  // F14.2: what has been brought in from AI apps (sample data: Claude Code 24 skills + github, Codex postgres)
  const TOOLS = { github: { src: "Claude Code", what: "GitHub", cmd: "npx @modelcontextprotocol/server-github" }, postgres: { src: "Codex", what: "your PostgreSQL databases", cmd: "npx @modelcontextprotocol/server-postgres" } };
  const K = X.sk = { skillsIn: 0, toolsIn: false, newSkills: 0, looking: false, bots: { github: [], postgres: [] }, run: null };
  let scanT, moveT;
  const onPage = () => S.view.type === "settings" && S.view.id === "import";
  const offline = () => S.shell === "error";
  const focusKey = (k) => { const el = document.querySelector(`[data-key="${k}"]`); el && el.focus(); };
  const andList = (a) => (a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1]);
  const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

  /* ---------- the page (F14.1 1 to 4, 11) ---------- */
  const startScan = (ms = 1200) => {
    X.scan = "scanning"; clearTimeout(scanT);
    scanT = setTimeout(() => { X.scan = X.find; X.scanned = true; if (onPage()) { BB.render(); BB.say(X.find === "found" ? "Found Bot app A, Bot app B" : "No other bot apps found on this computer"); } }, ms);
  };
  const row = (ic, title, desc, btn) => `<div class="v-line">${icon(ic)}<div class="tx"><b>${title}</b>${desc}</div>${btn || ""}</div>`;
  const cap = (t) => `<span class="caption">${t}</span>`;
  const btn = (label, act, key) => `<button class="btn secondary s" data-act="${act}" data-key="${key}" ${offline() ? "disabled" : ""}>${label}</button>`;
  BB.settingsSections.importExport = () => {
    const scanning = X.scan === "scanning", none = X.scan === "none";
    const move = scanning ? row("Bot", "Move from another bot app", `<span class="caption ie-look" role="status">Looking on this computer…</span>`)
      : row("Bot", "Move from another bot app", cap(none ? "No other bot apps found on this computer" : "Found Bot app A, Bot app B"), none ? btn("Look again", "ielook", "ie-look-move") : btn("Move…", "iemove", "ie-move"));
    const skills = scanning ? row("Import", "Skills and tools", `<span class="sk ie-sk"></span>`)
      : none && !K.skillsIn && !K.toolsIn ? row("Import", "Skills and tools", cap("No skills or tools found in AI apps on this computer"), btn("Look again", "ielook", "ie-look-skills"))
      : BB.ieSkillsRow();
    const err = offline() ? `<div class="ie-err" role="alert">${icon("Failed")}<b>Can’t reach Claude</b><span>Moving, bringing in, restoring and exporting start again when it’s back.</span></div>` : "";
    return `<div class="v-page ie-page">
      <div class="v-head"><h2>Import &amp; export</h2><p class="sub">Bring your bots and their work into Bee Bot, or take a backup out. Everything stays on this computer until you save a backup.</p></div>${err}
      <section class="v-sec" aria-labelledby="ie-in"><h3 id="ie-in">Bring in</h3><div>${move}${skills}
        ${row("File", "Import a backup", cap("Restore bots and chats from a .beebot file"), btn("Choose file…", "iefile", "ie-file"))}</div></section>${BB.ieSkillsList()}
      <section class="v-sec" aria-labelledby="ie-out"><h3 id="ie-out">Take out</h3><div>
        ${row("Export", "Export a full backup", cap(`Password-protected. Saved logins are left out. · ${X.ex && X.ex.last ? "Last backup: today, " + X.ex.last : "Never backed up"}`), btn("Export…", "ieexport", "ie-export"))}</div></section></div>`;
  };
  // The page has its own engine banner (F14.1 4), so the M1 banner isn't repeated above it
  const baseBanner = BB.banner;
  BB.banner = () => (onPage() ? "" : baseBanner());
  // First open scans the computer (F14.1 2)
  const baseGo = BB.acts.go;
  BB.acts.go = (arg) => { const was = onPage(); baseGo(arg); if (arg === "settings:import" && !was && !X.scanned) { startScan(); BB.render(); } };

  /* ---------- Move from another bot app panel (F14.1 5 to 10, 12) ---------- */
  const scoutTaken = () => !!BB.bot("scout");
  const newName = () => (scoutTaken() ? "Scout 2" : "Scout");
  const openMove = () => {
    if (offline()) return;
    S.menu = null; S.overlay = null;
    if (!X.move || ["done", "bad"].includes(X.move.step)) X.move = { step: "app", app: null, bot: null, parts: PARTS.map((p) => p[0]) };
    S.sidePanel = { type: "iemove", ret: "ie-move" };
    BB.render(); focusKey(X.move.step === "app" ? "im-app-a" : "panel-close");
  };
  const mRender = () => { if (S.sidePanel && S.sidePanel.type === "iemove") { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); if (k && !document.querySelector(`[data-key="${k}"]`)) focusKey("panel-close"); } };
  const app = () => APPS.find((a) => a.id === X.move.app);
  const ticked = () => PARTS.filter((p) => X.move.parts.includes(p[0]));
  const total = () => ticked().reduce((s, p) => s + p[1], 0);
  const runMove = () => {
    const m = X.move;
    if (X.end === "bad") { m.step = "bad"; mRender(); BB.say("Bee Bot couldn’t read Scout from Bot app A", true); focusKey("im-retry"); return; }
    m.step = "moving"; m.n = 0; m.name = newName(); mRender(); focusKey("im-close");
    const t = total(), steps = 30; let i = 0;
    clearInterval(moveT); moveT = setInterval(() => {
      i++; m.n = Math.round((i / steps) * t);
      let acc = 0; m.now = ticked().find((p) => (acc += p[1]) >= m.n) || ticked()[ticked().length - 1];
      if (i < steps) { mRender(); return; }
      clearInterval(moveT); finishMove();
    }, 3000 / steps);
  };
  const finishMove = () => {
    const m = X.move, partial = X.end === "partial" && m.parts.includes("apps");
    m.step = "done"; m.partial = partial;
    const came = ticked().map(([k, n, one, many]) => (k === "apps" && partial ? count(n - 1, one, many) : count(n, one, many)));
    m.summary = `${andList(came)} came over.`;
    // Scout joins the sidebar with no computer (assumption in the flow file); Bot app A isn't changed
    const id = m.name === "Scout" ? "scout" : "scout2";
    if (!BB.bot(id)) { BBData.bots.push({ id, name: m.name, where: "off", moved: "Bot app A" }); BBData.avatars[id] = "02-mint-sprout"; }
    const when = `9 Dec ${BB.now()}`;
    S.chats[id] = m.parts.includes("chats")
      ? [{ t: "you", time: "Mon 16:02", text: "Summarise this week’s support tickets." },
        { t: "turn", time: "Mon 16:05", log: null, text: "42 tickets this week, 6 still open. The oldest three are about the billing page.\n- Billing page: 3 open since Tuesday\n- Login emails: 2 open\n- Data export: 1 open\n\nAsk me to draft replies for any of them." },
        { t: "divider", label: `Moved from Bot app A · ${when}` }]
      : [{ t: "divider", label: `Moved from Bot app A · ${when}` }];
    m.id = id;
    BB.render();
    BB.toast(`${m.name} moved from Bot app A`, { label: "Open chat", run: () => BB.acts.go("chat:" + id) });
    if (S.sidePanel && S.sidePanel.type === "iemove") focusKey("im-open");
  };
  const prog = (f, label) => `<div class="vi-prog" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(f * 100)}"><i style="width:${Math.round(f * 100)}%"></i></div>`;
  BB.panels.iemove = () => {
    const m = X.move, back = `<button class="btn secondary s" data-act="imback" data-key="im-back">Back</button>`;
    let body = "", foot = "";
    if (m.step === "app") {
      body = `<div class="im-group"><span class="flabel" id="im-app-l">Choose the app</span><div class="rcards" role="radiogroup" aria-labelledby="im-app-l">${APPS.map((a) => `<button class="rcard" role="radio" aria-checked="${m.app === a.id}" data-act="imapp" data-arg="${a.id}" data-key="im-app-${a.id}" ${a.missing ? "disabled" : ""}>
        <span class="rdot"></span>${icon("Bot")}<span class="tx"><b>${a.name}</b><span class="caption">${a.missing ? "Not found on this computer" : count(a.bots.length, "bot", "bots")}</span></span></button>`).join("")}</div></div>`;
      foot = `${m.app ? "" : '<span class="caption" id="im-why">Choose an app first</span>'}<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="im-cancel">Cancel</button>
        <button class="btn primary s" data-act="imnext" data-key="im-next" ${m.app ? "" : 'disabled aria-describedby="im-why"'}>Next</button>`;
    } else if (m.step === "bot") {
      const a = app();
      body = `<div class="im-group"><span class="flabel" id="im-bot-l">Bots in ${a.name}</span><div class="rcards" role="radiogroup" aria-labelledby="im-bot-l">${a.bots.map(([id, nm, last]) => `<button class="rcard" role="radio" aria-checked="${m.bot === id}" data-act="imbot" data-arg="${id}" data-key="im-bot-${id}">
        <span class="rdot"></span>${icon("Bot")}<span class="tx"><b>${nm}</b><span class="caption">${last}</span></span></button>`).join("")}</div></div>`;
      foot = `<span class="spacer"></span>${back}<button class="btn primary s" data-act="imnext2" data-key="im-next2" ${m.bot ? "" : "disabled"}>Next</button>`;
    } else if (m.step === "what") {
      const none = !m.parts.length;
      body = `<fieldset class="v-bots im-parts"><legend class="flabel">Scout comes over with:</legend>
        ${PARTS.map(([k, n, one, many, d]) => `<label class="check v-bot"><input type="checkbox" data-impart="${k}" data-key="im-part-${k}" ${m.parts.includes(k) ? "checked" : ""}><span><b>${count(n, one, many)}</b><span class="caption">${d}</span></span></label>`).join("")}</fieldset>
        <p class="vi-p sec">Scout arrives as a new bot with no computer. Choose where it works after it moves.</p>
        <p class="vi-p sec">Bot app A isn’t changed. Scout stays there too.</p>
        ${scoutTaken() ? `<p class="vi-p sec">You already have a bot called Scout. This one arrives as Scout 2.</p>` : ""}`;
      foot = `${none ? '<span class="caption" id="im-what-why">Choose what comes over</span>' : ""}<span class="spacer"></span>${back}
        <button class="btn primary s" data-act="imgo" data-key="im-go" ${none ? 'disabled aria-describedby="im-what-why"' : ""}>Move Scout</button>`;
    } else if (m.step === "moving") {
      const t = total(), part = m.now || ticked()[0];
      body = `<h4 class="vi-h">Moving ${esc(m.name)}</h4><div class="vi-stack"><div class="im-prog-l"><span class="vi-p" role="status">Moving ${part[3]}</span><span class="caption">${m.n} of ${t}</span></div>${prog(m.n / t, "Moving " + m.name)}</div>
        <p class="vi-p sec">You can close this panel. ${esc(m.name)} appears in your sidebar when it’s done.</p>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="im-close">Close</button>`;
    } else if (m.step === "done") {
      body = `<h4 class="vi-h">${esc(m.name)} moved from Bot app A</h4><p class="vi-p">${m.summary}</p>
        ${m.partial ? `<div class="banner-inline vi-banner">${icon("Info")}<span>1 app didn’t come over. Notion sync: Bee Bot has no app that matches it yet, so ${esc(m.name)}’s routines that used it are paused.</span></div>`
          : `<p class="vi-p sec">${esc(m.name)} has no computer yet. Choose where it works in ${esc(m.name)}’s settings.</p>`}`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="im-done-close">Close</button><button class="btn primary s" data-act="imopen" data-key="im-open">Open ${esc(m.name)}’s chat</button>`;
    } else if (m.step === "bad") {
      body = `<span class="flabel">Scout from Bot app A</span><div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>Bee Bot couldn’t read Scout from Bot app A. Close Bot app A and try again.</span>
        <div class="ie-acts"><button class="btn secondary s" data-act="imretry" data-key="im-retry">Try again</button><button class="btn ghost s" data-act="iedetails" data-key="im-details">Details${icon("Chevron down")}</button></div></div></div>`;
      foot = `<span class="spacer"></span>${back}<button class="btn primary s" disabled>Move Scout</button>`;
    }
    return { title: "Move from another bot app", body, foot };
  };
  const basePanel = BB.panel;
  BB.panel = () => { const h = basePanel(); return S.sidePanel && S.sidePanel.type === "iemove" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const closeMove = () => {
    const k = S.sidePanel && S.sidePanel.ret;
    if (X.move && ["app", "bot", "what", "bad"].includes(X.move.step)) X.move = null;  // Cancel before moving: nothing changes
    S.sidePanel = null; BB.render(); k && focusKey(k);
  };
  const baseClose = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "iemove" ? closeMove() : baseClose());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S.overlay || S.menu || !S.sidePanel || S.sidePanel.type !== "iemove") return;
    e.preventDefault(); e.stopImmediatePropagation(); closeMove();
  }, true);
  BB.afterRender.push(() => {
    document.querySelectorAll("[data-impart]").forEach((c) => (c.onchange = () => { const k = c.dataset.impart; X.move.parts = c.checked ? [...X.move.parts, k] : X.move.parts.filter((x) => x !== k); mRender(); }));
  });

  /* ---------- Scout in the sidebar and its chat (F14.1 10, 10b) ---------- */
  const baseBots = BB.botsView;
  BB.botsView = () => baseBots().map((b) => (b.moved && S.shell !== "error" && !S.runs[b.id] ? { ...b, status: "done", detail: "moved from " + b.moved, time: "now", unread: !(S.read && S.read[b.id]) } : b));
  const baseChat = BB.views.chat;
  BB.views.chat = () => {
    const h = baseChat(), b = BB.bot(S.view.id);
    return b && b.moved && b.where === "off" ? h.replace(`<h1>${esc(b.name)}</h1>`, `<h1>${esc(b.name)}</h1><span class="badge" tabindex="0" data-tip="${esc(b.name)} only chats until you choose where it works" data-tip-pos="below">No computer</span>`) : h;
  };

  Object.assign(BB.acts, {
    iemove: openMove,
    ielook: () => { startScan(); BB.render(); focusKey("ie-in"); },
    iesoon: () => BB.toast("This is built with F14.2 to F14.4 (prototype)"),
    iedetails: () => BB.toast("The error details are for engineering to supply (prototype)"),
    imapp: (v) => { X.move.app = v; mRender(); focusKey("im-app-" + v); },
    imnext: () => { if (!X.move.app) return; X.move.step = "bot"; X.move.bot = null; mRender(); focusKey("im-bot-" + app().bots[0][0]); },
    imbot: (v) => { X.move.bot = v; mRender(); focusKey("im-bot-" + v); },
    imnext2: () => {
      if (!X.move.bot) return;
      if (X.move.bot !== "scout") { BB.toast("Only Scout’s move is designed. Choose Scout in Bot app A (prototype)"); return; }
      X.move.step = "what"; mRender(); focusKey("im-part-skills");
    },
    imback: () => { const m = X.move; m.step = m.step === "what" || m.step === "bad" ? "bot" : "app"; mRender(); focusKey(m.step === "bot" ? "im-bot-" + (m.bot || "scout") : "im-app-" + m.app); },
    imgo: () => { if (X.move.parts.length) runMove(); },
    imretry: () => { X.move.step = "what"; mRender(); focusKey("im-go"); },
    imopen: () => { const id = X.move.id; X.move = null; BB.acts.go("chat:" + id); },
    // prototype only
    ieproto: (v) => {
      if (!onPage()) baseGo("settings:import");
      clearTimeout(scanT); X.scanned = true; X.proto = v;
      if (v === "scanning") { X.find = "found"; startScan(2500); } else { X.find = v; X.scan = v; }
      BB.render();
    },
    ieend: (v) => { X.end = v; BB.render(); },
    iereset: () => {
      clearInterval(moveT); X.move = null; if (S.sidePanel && S.sidePanel.type === "iemove") S.sidePanel = null;
      for (const id of ["scout", "scout2"]) { const i = BBData.bots.findIndex((b) => b.id === id); if (i >= 0) BBData.bots.splice(i, 1); delete S.chats[id]; if (S.read) delete S.read[id]; }
      if (S.view.type === "chat" && /^scout/.test(S.view.id)) baseGo("settings:import"); else BB.render();
    },
  });

  /* ---------- F14.2 Bring in skills and tools (frames F14.2 1 to 7) ----------
     Skills are available to every bot once brought in; tools arrive switched off and ask which bots can use them (Q54). */
  const skillsFound = () => 24 + K.newSkills;
  const parts = () => [K.skillsIn ? null : "24 skills", K.toolsIn ? null : "2 tools"].filter(Boolean);
  const inParts = () => [K.skillsIn ? `${K.skillsIn} skills` : null, K.toolsIn ? "2 tools" : null].filter(Boolean);
  BB.ieSkillsRow = () => {
    if (K.looking) return row("Import", "Skills and tools", `<span class="caption ie-look" role="status">Looking on this computer…</span>`);
    if (!K.skillsIn && !K.toolsIn) return row("Import", "Skills and tools", cap("24 skills and 2 tools found in Claude Code and Codex"), btn("Bring in…", "iebring", "ie-bring"));
    const brought = `${andList(inParts())} brought in`;
    if (K.newSkills) return row("Import", "Skills and tools", cap(`${K.newSkills} new skills in Claude Code · ${brought}`), btn(`Bring in ${K.newSkills}`, "iebringnew", "ie-bring"));
    if (parts().length) return row("Import", "Skills and tools", cap(`${andList(parts())} found · ${brought}`), btn("Bring in…", "iebring", "ie-bring"));
    return row("Import", "Skills and tools", cap(`Up to date · ${brought}`), btn("Look again", "ieskillslook", "ie-bring"));
  };
  const toolLine = (t) => { const b = K.bots[t]; return `Tool · from ${TOOLS[t].src} · ${b.length ? `${andList(b.map((id) => BB.bot(id).name))} can use it` : "no bot can use it yet"}`; };
  BB.ieSkillsList = () => {
    if (!K.skillsIn && !K.toolsIn) return "";  // hidden until something is brought in (principle 12)
    const sw = (t) => `<button class="toggle" role="switch" aria-checked="${K.bots[t].length > 0}" aria-label="${t}" aria-describedby="ie-t-${t}" data-act="ietool" data-arg="${t}" data-key="ie-sw-${t}" ${offline() ? "disabled" : ""}></button>`;
    return `<section class="v-sec" aria-labelledby="ie-st"><h3 id="ie-st" tabindex="-1" data-key="ie-st">Skills and tools</h3><div>
      ${K.skillsIn ? row("File", `${K.skillsIn} skills`, cap("From Claude Code · every bot can use them"), btn("View", "ieview", "ie-view")) : ""}
      ${K.toolsIn ? Object.keys(TOOLS).map((t) => row("API key", t, `<span class="caption" id="ie-t-${t}">${toolLine(t)}</span>`, sw(t))).join("") : ""}</div></section>`;
  };

  /* Bring in panel (F14.2 1, 2) */
  const openBring = () => {
    if (offline()) return;
    S.menu = null; S.overlay = null;
    if (!K.run) K.pick = { skills: !K.skillsIn, tools: !K.toolsIn };
    S.sidePanel = { type: "iebring", ret: "ie-bring" };
    BB.render(); focusKey(K.run ? "ib-close" : K.pick.skills ? "ib-skills" : "ib-tools");
  };
  const bRender = () => { if (S.sidePanel && S.sidePanel.type === "iebring") { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); if (k && !document.querySelector(`[data-key="${k}"]`)) focusKey("panel-close"); } };
  let bringT;
  const runBring = (skills, tools) => {
    const total = skills + (tools ? 2 : 0), steps = Math.min(26, total);
    K.run = { n: 0, total, skills, tools };
    S.sidePanel = { type: "iebring", ret: "ie-bring" }; bRender(); focusKey("ib-close");
    let i = 0; clearInterval(bringT);
    bringT = setInterval(() => {
      i++; K.run.n = Math.round((i / steps) * total);
      if (i < steps) { bRender(); return; }
      clearInterval(bringT); K.run = null;
      const wasNew = K.newSkills && skills === K.newSkills && !tools;
      K.skillsIn += skills; if (tools) K.toolsIn = true; if (wasNew) K.newSkills = 0;
      const msg = wasNew ? `${skills} skills brought in` : `${andList([skills ? `${skills} skills` : null, tools ? "2 tools" : null].filter(Boolean))} brought in${tools ? " · tools are off" : ""}`;
      const open = S.sidePanel && S.sidePanel.type === "iebring";
      if (open) S.sidePanel = null;  // F14.2 3: the page shows the new list
      BB.render(); BB.toast(msg);
      if (open && onPage()) focusKey("ie-st");
    }, 2600 / steps);
  };
  BB.panels.iebring = () => {
    if (K.run) {
      const r = K.run, what = r.n < r.skills || !r.tools ? "skills" : "tools";
      return { title: "Bring in skills and tools", body: `<h4 class="vi-h">Bringing in skills and tools</h4><div class="vi-stack"><div class="im-prog-l"><span class="vi-p" role="status">Copying ${what}</span><span class="caption">${r.n} of ${r.total}</span></div>${prog(r.n / r.total, "Bringing in skills and tools")}</div>
        <p class="vi-p sec">You can close this panel. Bringing in carries on and tells you when it’s done.</p>`,
        foot: `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="ib-close">Close</button>` };
    }
    const p = K.pick, n = (p.skills ? 24 : 0) + (p.tools ? 2 : 0);
    const box = (k, on, title, desc, done) => `<label class="check v-bot${done ? " dis" : ""}"><input type="checkbox" data-ibpick="${k}" data-key="ib-${k}" ${on ? "checked" : ""} ${done ? "disabled" : ""}><span><b>${title}</b><span class="caption">${done ? "Already brought in" : desc}</span></span></label>`;
    return { title: "Bring in skills and tools",
      body: `<fieldset class="v-bots im-parts"><legend class="flabel">Found in AI apps on this computer</legend>
        ${box("skills", p.skills, "Skills · 24", "From Claude Code. Instructions your bots can follow. Every bot can use them.", !!K.skillsIn)}
        ${box("tools", p.tools, "Tools · 2", "github from Claude Code, postgres from Codex. They let a bot act outside Bee Bot, so they arrive switched off. You choose which bots can use each one.", K.toolsIn)}</fieldset>`,
      foot: `${n ? "" : '<span class="caption" id="ib-why">Choose skills or tools</span>'}<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="ib-cancel">Cancel</button>
        <button class="btn primary s" data-act="ibgo" data-key="ib-go" ${n ? "" : 'disabled aria-describedby="ib-why"'}>Bring in ${n}</button>` };
  };

  /* Choose bots for a tool (F14.2 5, 6) */
  const openTool = (t) => {
    if (offline()) return;
    if (K.bots[t].length) {  // a switch that is on turns off (prototype: not drawn in Figma)
      K.bots[t] = []; BB.render(); focusKey("ie-sw-" + t); BB.toast(`${t} switched off · no bot can use it`); return;
    }
    S.menu = null; S.overlay = null;
    S.sidePanel = { type: "ietool", tool: t, bots: [], ret: "ie-sw-" + t };
    BB.render(); focusKey("it-bot-" + BBData.bots.find((b) => b.where !== "off").id);
  };
  BB.panels.ietool = (p) => {
    const t = p.tool, none = !p.bots.length;
    return { title: `Choose bots for ${t}`,
      body: `<p class="vi-p">${t} can act on ${TOOLS[t].what} for the bots you tick. They still ask you before anything you haven’t allowed.</p>
        <fieldset class="v-bots im-parts"><legend class="flabel">Bots that can use ${t}</legend>
        ${BBData.bots.map((b) => { const off = b.where === "off"; return `<label class="check v-bot${off ? " dis" : ""}"><input type="checkbox" data-itbot="${b.id}" data-key="it-bot-${b.id}" ${p.bots.includes(b.id) ? "checked" : ""} ${off ? `disabled aria-describedby="it-off-${b.id}"` : ""}><span><b>${esc(b.name)}</b>${off ? `<span class="caption" id="it-off-${b.id}">Off</span>` : ""}</span></label>`; }).join("")}</fieldset>
        <p class="caption">MCP server · ${TOOLS[t].cmd} · from ${TOOLS[t].src}</p>`,
      foot: `${none ? '<span class="caption" id="it-why">Choose at least one bot</span>' : ""}<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="it-cancel">Cancel</button>
        <button class="btn primary s" data-act="itgo" data-key="it-go" ${none ? 'disabled aria-describedby="it-why"' : ""}>Switch on</button>` };
  };

  const basePanel2 = BB.panel;
  BB.panel = () => { const h = basePanel2(); return S.sidePanel && ["iebring", "ietool"].includes(S.sidePanel.type) ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const closeSk = () => { const k = S.sidePanel && S.sidePanel.ret; S.sidePanel = null; BB.render(); k && focusKey(k); };
  const baseClose2 = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && ["iebring", "ietool"].includes(S.sidePanel.type) ? closeSk() : baseClose2());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S.overlay || S.menu || !S.sidePanel || !["iebring", "ietool"].includes(S.sidePanel.type)) return;
    e.preventDefault(); e.stopImmediatePropagation(); closeSk();
  }, true);
  BB.afterRender.push(() => {
    document.querySelectorAll("[data-ibpick]").forEach((c) => (c.onchange = () => { K.pick[c.dataset.ibpick] = c.checked; bRender(); }));
    const p = S.sidePanel;
    if (p && p.type === "ietool") document.querySelectorAll("[data-itbot]").forEach((c) => (c.onchange = () => {
      const id = c.dataset.itbot; p.bots = c.checked ? [...p.bots, id] : p.bots.filter((x) => x !== id);
      const k = document.activeElement && document.activeElement.dataset.key; BB.render(); k && focusKey(k);
    }));
  });

  /* Bot form row (F14.2 7): under Saved logins; hidden for an Off bot and until something is brought in */
  const baseVaultRow = BB.vaultBotRow;
  BB.vaultBotRow = (id, where) => {
    const base = baseVaultRow ? baseVaultRow(id, where) : "";
    if (where === "off" || (!K.skillsIn && !K.toolsIn)) return base;
    const nm = (BB.bot(id) || { name: id }).name, tools = Object.keys(TOOLS).filter((t) => K.bots[t].includes(id));
    const tl = tools.length ? `${tools.length} ${tools.length === 1 ? "tool" : "tools"} (${tools.join(", ")})` : "no tools";
    return base + `<h3 class="sp-sec">Skills and tools</h3><div class="vb-row"><p class="vb-tx">${esc(nm)} can use ${K.skillsIn} skills · ${tl}</p><button class="btn secondary s" data-act="iechoose" data-key="bp-skills">Choose</button></div>`;
  };

  Object.assign(BB.acts, {
    iebring: openBring,
    iebringnew: () => { if (!offline()) runBring(K.newSkills, false); },
    ibgo: () => { const p = K.pick; if (p.skills || p.tools) runBring(p.skills ? 24 : 0, p.tools); },
    ieskillslook: () => {
      K.looking = true; BB.render(); BB.say("Looking on this computer");
      setTimeout(() => { K.looking = false; if (onPage()) { BB.render(); focusKey("ie-bring"); BB.say(K.newSkills ? `${K.newSkills} new skills in Claude Code` : "Up to date"); } }, 1000);
    },
    ieview: () => BB.toast("The list of skills by name is for engineering to supply (prototype)"),
    ietool: openTool,
    itgo: () => {
      const p = S.sidePanel; if (!p.bots.length) return;
      const t = p.tool; K.bots[t] = BBData.bots.map((b) => b.id).filter((id) => p.bots.includes(id));
      S.sidePanel = null; BB.render(); focusKey("ie-sw-" + t);
      BB.toast(`${t} switched on for ${andList(K.bots[t].map((id) => BB.bot(id).name))}`);
    },
    iechoose: () => { S.sidePanel = null; BB.acts.go("settings:import"); setTimeout(() => focusKey("ie-st"), 0); },
    // prototype only
    ieskproto: (v) => {
      if (!onPage()) BB.acts.go("settings:import");
      clearInterval(bringT); K.run = null; K.looking = false; if (S.sidePanel && ["iebring", "ietool"].includes(S.sidePanel.type)) S.sidePanel = null;
      X.scan = X.scan === "scanning" ? "found" : X.scan; X.scanned = true;
      K.skillsIn = v === "none" ? 0 : 24; K.toolsIn = v !== "none"; K.newSkills = v === "new" ? 3 : 0;
      K.bots = { github: v === "on" ? ["ada"] : [], postgres: [] };
      BB.render();
    },
  });

  /* ---------- F14.3 Import a backup (frames F14.3 1 to 7) ----------
     The OS file picker is skipped: Choose file… opens the panel with the file the Prototype states menu picks. */
  const B = X.bk = { file: "ok", p: null };  // file: ok | wrong | newer | bad
  const FILE = "Bee Bot backup 2026-12-02.beebot";
  const bkOpen = () => {
    if (offline()) return;
    S.menu = null; S.overlay = null;
    if (!B.p || !["restoring"].includes(B.p.step)) B.p = { step: B.file === "newer" ? "newer" : B.file === "bad" ? "bad" : "pw", pw: "", err: false, pick: { ada: "keep", max: "keep" } };
    S.sidePanel = { type: "iebackup", ret: "ie-file" };
    BB.render();
    const p = B.p;
    if (p.step === "pw") focusKey("ib-pw"); else if (p.step === "newer") { focusKey("ib-update"); BB.say("This backup was made by a newer Bee Bot", true); } else if (p.step === "bad") { focusKey("ib-another"); BB.say("Bee Bot can’t read notes.zip", true); } else focusKey("ib-close");
  };
  const kRender = (k) => { if (S.sidePanel && S.sidePanel.type === "iebackup") { BB.render(); k && focusKey(k); } };
  const fileChip = (name) => `<div class="vi-file">${icon("File")}<span>${esc(name)}</span></div>`;
  const restoredLine = () => {
    const kept = ["ada", "max"].filter((id) => B.p.pick[id] === "keep").map((id) => `${BB.bot(id).name} 2 was kept beside the ${BB.bot(id).name} already here.`);
    const rep = ["ada", "max"].filter((id) => B.p.pick[id] === "replace").map((id) => BB.bot(id).name);
    return `Restored 2 bots, 140 chats and 1 Room. ${kept.join(" ")}${rep.length ? ` ${andList(rep)} ${rep.length === 1 ? "was" : "were"} replaced.` : ""}`.replace(/\s+/g, " ").trim();
  };
  let bkT;
  const runRestore = () => {
    const p = B.p; p.step = "restoring"; p.n = 0;
    kRender("ib-close"); BB.say("Restoring the backup");
    let i = 0; clearInterval(bkT);
    bkT = setInterval(() => {
      i++; p.n = Math.min(2, Math.floor(i / 4) + 1); p.f = i / 10;
      if (i < 10) { if (S.sidePanel && S.sidePanel.type === "iebackup") { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); k && focusKey(k); } return; }
      clearInterval(bkT);
      p.step = "done"; p.line = restoredLine();
      ["ada", "max"].filter((id) => p.pick[id] === "keep").forEach((id) => {
        const nid = id + "2", src = BB.bot(id);
        if (!BB.bot(nid)) { BBData.bots.push({ id: nid, name: src.name + " 2", where: src.where, restored: true }); BBData.avatars[nid] = BBData.avatars[id]; }
        S.chats[nid] = (S.chats[id] || []).filter((c) => c.t === "you" || c.t === "turn").map((c) => ({ ...c, log: null }));
      });
      BB.render(); BB.toast("Backup restored · 2 bots");
      if (S.sidePanel && S.sidePanel.type === "iebackup") focusKey("ib-vault");
    }, 260);
  };
  BB.panels.iebackup = () => {
    const p = B.p; let body = "", foot = "";
    const cancel = `<button class="btn secondary s" data-act="closepanel" data-key="ib-cancel">Cancel</button>`;
    if (p.step === "pw") {
      const has = p.pw.length > 0;
      body = `${fileChip(FILE)}<p class="vi-p">This backup is password-protected.</p>
        <div class="field"><label class="flabel" for="ib-pw">Password</label><input id="ib-pw" data-key="ib-pw" type="password" class="${p.err ? "err" : ""}" value="${esc(p.pw)}" autocomplete="off" ${p.err ? 'aria-invalid="true" aria-describedby="ib-pw-d"' : ""}>
        ${p.err ? `<span class="ferr" id="ib-pw-d" role="alert">${icon("Failed", "ic-12")}That password doesn’t open this backup.</span>` : ""}</div>`;
      foot = `${has ? "" : '<span class="caption" id="ib-pw-why">Type the password first</span>'}<span class="spacer"></span>${cancel}
        <button class="btn primary s" data-act="ibopen" data-key="ib-open" ${has ? "" : 'disabled aria-describedby="ib-pw-why"'}>Open backup</button>`;
    } else if (p.step === "newer" || p.step === "bad") {
      const newer = p.step === "newer";
      body = `${fileChip(newer ? FILE : "notes.zip")}<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>${newer ? "This backup was made by a newer Bee Bot (2.3). Update Bee Bot to restore this backup." : "Bee Bot can’t read notes.zip. Choose a .beebot backup file."}</span>
        <div class="ie-acts">${newer ? '<button class="btn secondary s" data-act="ibupdate" data-key="ib-update">Check for updates</button>' : ""}<button class="btn ghost s" data-act="iedetails" data-key="ib-details">Details${icon("Chevron down")}</button></div></div></div>`;
      foot = `<span class="spacer"></span>${cancel}<button class="btn primary s" data-act="ibanother" data-key="ib-another">Choose another file</button>`;
    } else if (p.step === "preview") {
      const pick = (id, line) => { const nm = BB.bot(id).name, v = p.pick[id];
        return `<div class="ib-conf"><span class="flabel" id="ib-c-${id}">${esc(nm)}</span><div class="radios ib-radios" role="radiogroup" aria-labelledby="ib-c-${id}" aria-describedby="ib-c-${id}-d">
          ${[["keep", "Keep both"], ["replace", "Replace"]].map(([k, l]) => `<button class="radio" role="radio" aria-checked="${v === k}" tabindex="${v === k ? 0 : -1}" data-act="ibpick" data-arg="${id}:${k}" data-key="ib-${id}-${k}"><span class="rdot"></span>${l}</button>`).join("")}</div>
          <span class="caption" id="ib-c-${id}-d">${v === "keep" ? `Arrives as ${esc(nm)} 2.` : `${esc(nm)} here is replaced, with its chats.`}</span></div>`; };
      body = `${fileChip(FILE)}<h4 class="vi-h">Made 2 Dec 2026 on Alex’s laptop</h4>
        <span class="flabel">In this backup</span><p class="vi-p">2 bots · 140 chats · 1 Room · Audit since 1 Nov · App settings</p>
        <p class="vi-p sec">Not in any backup: saved logins, password managers, Bee Bot’s own keys.</p>
        <h4 class="vi-h">2 bots are already here</h4>${pick("ada")}${pick("max")}`;
      foot = `<span class="spacer"></span>${cancel}<button class="btn primary s" data-act="ibrestore" data-key="ib-restore">Restore</button>`;
    } else if (p.step === "restoring") {
      body = `<h4 class="vi-h">Restoring the backup</h4><div class="vi-stack"><div class="im-prog-l"><span class="vi-p" role="status">Restoring bots</span><span class="caption">${p.n || 1} of 2</span></div>${prog(p.f || 0.05, "Restoring the backup")}</div>
        <p class="vi-p sec">You can close this panel. Restoring carries on and tells you when it’s done.</p>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="ib-close">Close</button>`;
    } else if (p.step === "done") {
      body = `<h4 class="vi-h">Backup restored</h4><p class="vi-p">${esc(p.line)}</p>
        <div class="banner-inline vi-banner">${icon("Info")}<span>Saved logins aren’t in backups. Add them, and reconnect password managers, in Vault.</span></div>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="ibvault" data-key="ib-vault">Open Vault</button><button class="btn primary s" data-act="closepanel" data-key="ib-done">Done</button>`;
    }
    return { title: "Import a backup", body, foot };
  };
  const basePanel3 = BB.panel;
  BB.panel = () => { const h = basePanel3(); return S.sidePanel && S.sidePanel.type === "iebackup" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const closeBk = () => {
    if (B.p && B.p.step !== "restoring") B.p = null;  // Cancel before Restore: nothing changes
    S.sidePanel = null; BB.render(); onPage() && focusKey("ie-file");
  };
  const baseClose3 = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "iebackup" ? closeBk() : baseClose3());
  document.addEventListener("keydown", (e) => {
    if (!S.sidePanel || S.sidePanel.type !== "iebackup") return;
    if (e.key === "Escape" && !S.overlay && !S.menu) { e.preventDefault(); e.stopImmediatePropagation(); closeBk(); return; }
    const r = e.target.closest && e.target.closest(".ib-radios [role=radio]");
    if (r && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault(); const [id, v] = r.dataset.arg.split(":"); B.p.pick[id] = v === "keep" ? "replace" : "keep"; kRender(`ib-${id}-${B.p.pick[id]}`);
    }
    if (e.target.id === "ib-pw" && e.key === "Enter" && B.p.pw) { e.preventDefault(); BB.acts.ibopen(); }
  }, true);
  BB.afterRender.push(() => {
    const pw = document.getElementById("ib-pw");
    if (pw) pw.oninput = () => {
      const p = B.p, was = !!p.pw; p.pw = pw.value;
      if (p.err) { p.err = false; }  // typing again clears the error
      if (was !== !!p.pw || pw.classList.contains("err")) { const pos = pw.selectionStart; BB.render(); const n = document.getElementById("ib-pw"); n.focus(); n.setSelectionRange(pos, pos); }
    };
  });
  const baseBots2 = BB.botsView;
  BB.botsView = () => baseBots2().map((b) => (b.restored && S.shell !== "error" && !S.runs[b.id] ? { ...b, status: "done", detail: "restored from backup", time: "now", unread: !(S.read && S.read[b.id]) } : b));
  Object.assign(BB.acts, {
    iefile: bkOpen,
    ibopen: () => {
      const p = B.p; if (!p.pw) return;
      if (B.file === "wrong") { p.err = true; kRender("ib-pw"); return; }
      p.step = "preview"; kRender("ib-ada-keep");
    },
    ibpick: (a) => { const [id, v] = a.split(":"); B.p.pick[id] = v; kRender(`ib-${id}-${v}`); },
    ibrestore: runRestore,
    ibanother: () => { B.file = "ok"; B.p = null; bkOpen(); },
    ibupdate: () => BB.toast("Updates are checked in About Bee Bot (prototype)"),
    ibvault: () => { B.p = null; S.sidePanel = null; BB.acts.go("settings:vault"); },
    // prototype only
    ibfile: (v) => { B.file = v; clearInterval(bkT); B.p = null; if (S.sidePanel && S.sidePanel.type === "iebackup") S.sidePanel = null; if (!onPage()) BB.acts.go("settings:import"); else BB.render(); },
    ibreset: () => {
      ["ada2", "max2"].forEach((id) => { const i = BBData.bots.findIndex((b) => b.id === id); if (i >= 0) BBData.bots.splice(i, 1); delete S.chats[id]; });
      if (S.view.type === "chat" && ["ada2", "max2"].includes(S.view.id)) BB.acts.go("settings:import"); else BB.render();
    },
  });

  /* ---------- F14.4 Export a full backup (frames F14.4 1 to 5) ----------
     The OS save dialog is skipped: Save backup… goes straight to saving to Documents. */
  const E = X.ex = { end: "ok", last: null, p: null };  // end: ok | full
  const OUT = "Bee Bot backup 2026-12-09.beebot";
  const exOpen = () => {
    if (offline()) return;
    S.menu = null; S.overlay = null;
    if (!E.p || ["saved"].includes(E.p.step)) E.p = { step: "form", pw: "", pw2: "", mis: false };
    S.sidePanel = { type: "ieexport", ret: "ie-export" };
    BB.render(); focusKey(E.p.step === "form" ? "ex-pw" : E.p.step === "full" ? "ex-retry" : "ex-close");
  };
  const xRender = (k) => { if (S.sidePanel && S.sidePanel.type === "ieexport") { BB.render(); k && focusKey(k); } };
  let exT;
  const runSave = () => {
    const p = E.p; p.step = "saving"; p.f = 0.05;
    xRender("ex-close"); BB.say("Saving backup");
    let i = 0; clearInterval(exT);
    exT = setInterval(() => {
      i++; p.f = Math.min(1, i / 10);
      if (E.end === "full" && i === 6) {
        clearInterval(exT); p.step = "full";  // no partial file is left (assumption in the flow file)
        const open = S.sidePanel && S.sidePanel.type === "ieexport";
        BB.render(); BB.say("Bee Bot couldn’t save the backup. There isn’t enough space on this disk.", true);
        if (open) focusKey("ex-retry"); else BB.toast("Bee Bot couldn’t save the backup", { label: "Open", run: exOpen });
        return;
      }
      if (i < 10) { if (S.sidePanel && S.sidePanel.type === "ieexport") { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); k && focusKey(k); } return; }
      clearInterval(exT); p.step = "saved"; E.last = BB.now();
      BB.render(); BB.toast("Backup saved", { label: "Show in folder", run: () => BB.acts.exfolder() });
      if (S.sidePanel && S.sidePanel.type === "ieexport") focusKey("ex-folder");
    }, 260);
  };
  BB.panels.ieexport = () => {
    const p = E.p; let body = "", foot = "";
    const cancel = `<button class="btn secondary s" data-act="closepanel" data-key="ex-cancel">Cancel</button>`;
    if (p.step === "form") {
      const both = p.pw && p.pw2, ok = both && p.pw === p.pw2;
      const why = !both ? "Set a password first" : !ok ? "The passwords must match" : "";
      body = `<span class="flabel">In it</span><ul class="ex-list">${["All bots, with their skills, routines, memories and Always allowed rules", "Chats and run history", "Rooms", "Audit history", "App settings"].map((t) => `<li>${t}</li>`).join("")}</ul>
        <span class="flabel">Left out</span><ul class="ex-list sec">${["Saved logins: passwords never leave this computer.", "Password managers: reconnect them after you restore.", "Bee Bot’s own keys: add them again in Usage."].map((t) => `<li>${t}</li>`).join("")}</ul>
        <div class="field"><label class="flabel" for="ex-pw">Password</label><input id="ex-pw" data-key="ex-pw" type="password" value="${esc(p.pw)}" autocomplete="new-password"></div>
        <div class="field"><label class="flabel" for="ex-pw2">Confirm password</label><input id="ex-pw2" data-key="ex-pw2" type="password" class="${p.mis ? "err" : ""}" value="${esc(p.pw2)}" autocomplete="new-password" aria-describedby="ex-pw2-d"${p.mis ? ' aria-invalid="true"' : ""}>
        ${p.mis ? `<span class="ferr" id="ex-pw2-d" role="alert">${icon("Failed", "ic-12")}The passwords don’t match.</span>` : `<span class="caption" id="ex-pw2-d">Bee Bot can’t recover this password. Without it, nobody can open the backup, including you.</span>`}</div>`;
      foot = `${why ? `<span class="caption" id="ex-why">${why}</span>` : ""}<span class="spacer"></span>${cancel}
        <button class="btn primary s" data-act="exsave" data-key="ex-save" ${ok ? "" : 'disabled aria-describedby="ex-why"'}>Save backup…</button>`;
    } else if (p.step === "saving") {
      body = `<h4 class="vi-h">Saving backup</h4><div class="vi-stack"><div class="im-prog-l"><span class="vi-p" role="status">${OUT}</span><span class="caption">${Math.round(p.f * 100)}%</span></div>${prog(p.f, "Saving backup")}</div>
        <p class="vi-p sec">You can close this panel. Saving carries on and tells you when it’s done.</p>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="ex-close">Close</button>`;
    } else if (p.step === "saved") {
      body = `<h4 class="vi-h">Backup saved</h4>${fileChip(`Documents › ${OUT} · 184 MB`)}<p class="vi-p sec">Keep the password somewhere safe. Bee Bot can’t recover it.</p>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="exfolder" data-key="ex-folder">Show in folder</button><button class="btn primary s" data-act="closepanel" data-key="ex-done">Done</button>`;
    } else if (p.step === "full") {
      body = `<span class="vi-p">${OUT}</span><div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>Bee Bot couldn’t save the backup. There isn’t enough space on this disk.</span>
        <div class="ie-acts"><button class="btn secondary s" data-act="exretry" data-key="ex-retry">Try again</button><button class="btn ghost s" data-act="iedetails" data-key="ex-details">Details${icon("Chevron down")}</button></div></div></div>`;
      foot = `<span class="spacer"></span>${cancel}<button class="btn primary s" data-act="explace" data-key="ex-place">Choose another place</button>`;
    }
    return { title: "Export a full backup", body, foot };
  };
  const basePanel4 = BB.panel;
  BB.panel = () => { const h = basePanel4(); return S.sidePanel && S.sidePanel.type === "ieexport" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const closeEx = () => {
    if (E.p && E.p.step !== "saving") E.p = null;  // Cancel keeps nothing; the passwords are never kept
    S.sidePanel = null; BB.render(); onPage() && focusKey("ie-export");
  };
  const baseClose4 = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "ieexport" ? closeEx() : baseClose4());
  document.addEventListener("keydown", (e) => {
    if (!S.sidePanel || S.sidePanel.type !== "ieexport") return;
    if (e.key === "Escape" && !S.overlay && !S.menu) { e.preventDefault(); e.stopImmediatePropagation(); closeEx(); return; }
    if (e.key === "Enter" && e.target.id === "ex-pw2") { e.preventDefault(); const p = E.p; if (p.pw && p.pw2 && p.pw !== p.pw2) { p.mis = true; xRender("ex-pw2"); } else if (p.pw && p.pw === p.pw2) runSave(); }
  }, true);
  BB.afterRender.push(() => {
    ["ex-pw", "ex-pw2"].forEach((id) => {
      const el = document.getElementById(id); if (!el) return;
      const k = id === "ex-pw" ? "pw" : "pw2";
      el.oninput = () => {
        const p = E.p, before = [!!p.pw, !!p.pw2, p.pw === p.pw2, p.mis].join();
        p[k] = el.value;
        if (p.mis && p.pw === p.pw2) p.mis = false;  // fixing it clears the error at once
        if ([!!p.pw, !!p.pw2, p.pw === p.pw2, p.mis].join() !== before) { const pos = el.selectionStart; BB.render(); const n = document.getElementById(id); n.focus(); n.setSelectionRange(pos, pos); }
      };
      // the mismatch shows once you leave Confirm password, not while you type
      if (id === "ex-pw2") el.onblur = () => setTimeout(() => { const p = E.p; if (p && p.step === "form" && p.pw && p.pw2 && p.pw !== p.pw2 && !p.mis && S.sidePanel && S.sidePanel.type === "ieexport") { p.mis = true; const to = document.activeElement && document.activeElement.dataset.key; BB.render(); to && focusKey(to); } }, 0);
    });
  });
  Object.assign(BB.acts, {
    ieexport: exOpen,
    exsave: () => { const p = E.p; if (p.pw && p.pw === p.pw2) runSave(); },
    exretry: runSave,
    explace: () => { E.end = "ok"; runSave(); },  // the save dialog is skipped; another place has room
    exfolder: () => BB.toast("Opens Documents in your file manager (prototype)"),
    // prototype only
    exend: (v) => { E.end = v; BB.render(); },
    exreset: () => { clearInterval(exT); E.p = null; E.last = null; if (S.sidePanel && S.sidePanel.type === "ieexport") S.sidePanel = null; if (!onPage()) BB.acts.go("settings:import"); else BB.render(); },
  });

  /* ---------- prototype-only states ---------- */
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, v, label, on) => `<button data-act="${act}" data-arg="${v}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Import &amp; export (opens Settings › Import &amp; export; engine offline is under App shell)</span>
      ${b("ieproto", "scanning", "Scanning", X.scan === "scanning")}${b("ieproto", "found", "Bot apps found", X.scan === "found")}${b("ieproto", "none", "Nothing found", X.scan === "none")}
      <span class="caption">How moving Scout ends</span>
      ${b("ieend", "ok", "Everything comes over", X.end === "ok")}${b("ieend", "partial", "1 app doesn’t come over", X.end === "partial")}${b("ieend", "bad", "Bee Bot can’t read Scout", X.end === "bad")}
      ${b("iereset", "", "Remove the moved Scout", false)}
      <span class="caption">Skills and tools</span>
      ${b("ieskproto", "none", "Nothing brought in yet", !K.skillsIn && !K.toolsIn)}${b("ieskproto", "in", "Brought in, tools off", K.skillsIn && !K.newSkills && !K.bots.github.length && !K.bots.postgres.length)}
      ${b("ieskproto", "new", "3 new skills found", !!K.newSkills)}${b("ieskproto", "on", "github on for Ada", K.bots.github.length === 1 && K.bots.github[0] === "ada")}
      <span class="caption">The file Choose file… opens</span>
      ${b("ibfile", "ok", "Backup, any password opens it", B.file === "ok")}${b("ibfile", "wrong", "Backup, password is wrong", B.file === "wrong")}
      ${b("ibfile", "newer", "Made by a newer Bee Bot", B.file === "newer")}${b("ibfile", "bad", "notes.zip (not a backup)", B.file === "bad")}
      ${b("ibreset", "", "Remove restored Ada 2 and Max 2", false)}
      <span class="caption">How saving the backup ends</span>
      ${b("exend", "ok", "Saved to Documents", E.end === "ok")}${b("exend", "full", "Not enough space on this disk", E.end === "full")}
      ${b("exreset", "", "Never backed up", !E.last)}`);
  };
})();
