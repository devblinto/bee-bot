// M6 Computer: F6.1 watch a bot, F6.2 take control and hand back, F6.3 set up computers.
// Q18 (owner): while you have control the bot sees nothing, and the private field is never shown to it.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  S.comp = {}; S.setup = null; S.fullscreen = false;
  const comp = (id) => (S.comp[id] = S.comp[id] || { state: "idle", tab: "Screen", last: "10:42" });
  const where = (id) => (BB.bot(id) || {}).where || "private";
  const ev = (id, text, ic) => (S.chats[id] = S.chats[id] || []).push({ t: "event", text: `${text} · ${BB.now()}`, icon: ic });

  /* ---------- what the bot is doing right now (from its run) ---------- */
  const activity = (id) => {
    const r = S.runs[id]; if (!r) return null;
    const st = r.turn.log.steps; const s = st[st.length - 1];
    if (!s || !Array.isArray(s)) return { text: "Starting", url: "" };
    const url = s[0] === "Browse" ? s[2] : "";
    return { text: `${s[1]} ${s[2]}`.trim(), url };
  };
  const liveState = (id) => {
    const c = comp(id);
    if (c.state === "booting" || c.state === "control" || c.state === "lost") return c.state;
    return S.runs[id] && !S.runs[id].held ? "live" : "idle";
  };

  /* ---------- open / close ---------- */
  BB.acts.computer = () => {
    const id = S.view.id;
    if (S.sidePanel && S.sidePanel.type === "computer") { S.sidePanel = null; S.fullscreen = false; BB.render(); return; }
    S.menu = null;
    if (!S.proto.computers && where(id) !== "thispc") { S.sidePanel = { type: "computer", bot: id }; BB.render(); return; }
    const c = comp(id); if (c.state === "idle" && S.runs[id]) { c.state = "booting"; c.boot = Date.now(); setTimeout(() => { if (c.state === "booting") { c.state = "live"; BB.render(); } }, 2200); }
    S.sidePanel = { type: "computer", bot: id }; BB.render(); const t = document.querySelector('[data-key="take-control"]'); t && t.focus();
  };

  /* ---------- the panel ---------- */
  const viewport = (id, st) => {
    const c = comp(id), a = activity(id), r = S.runs[id];
    const steps = r ? r.turn.log.steps.filter(Array.isArray) : [];
    if (st === "booting") return `<div class="vp booting" role="img" aria-label="${esc(name(id))}'s screen, starting"><span class="sk" style="width:40%;height:14px"></span><span class="sk" style="width:70%;height:10px"></span><span class="sk" style="width:60%;height:10px"></span><span class="sk" style="width:30%;height:80px"></span></div>`;
    if (st === "lost") return `<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>Lost connection to ${esc(name(id))}’s computer.</span><div class="actions"><button class="btn secondary" data-act="reconnect">Reconnect</button><button class="btn ghost" data-act="togvpdetail">Details${icon(c.detail ? "Chevron up" : "Chevron down", "ic-12")}</button></div>${c.detail ? `<pre class="raw">websocket closed (1006) while streaming the screen. (Sample raw detail.)</pre>` : ""}</div></div>`;
    const screen = c.tab === "Browser"
      ? `<div class="vp-bar">${icon("Browse", "ic-12")}<span>${esc(a && a.url ? a.url : "vitest.dev/guide")}</span></div><div class="vp-page"><span class="sk-static" style="width:45%;height:16px"></span><span class="sk-static" style="width:85%"></span><span class="sk-static" style="width:70%"></span><span class="sk-static" style="width:80%"></span><span class="sk-static" style="width:35%;height:72px"></span></div>`
      : `<div class="vp-bar">${icon("Terminal", "ic-12")}<span>${c.tab === "Your screen" ? "Your screen" : "Terminal · " + esc(name(id)) + "’s desktop"}</span></div><pre class="vp-term">${steps.length ? steps.map((s) => `$ ${esc(s[1].toLowerCase() === "ran" ? s[2] : s[1] + " " + s[2])}${s[3] ? "\n  " + esc(s[3]) : ""}`).join("\n") : "$ _"}</pre>`;
    return `<div class="vp ${st}" role="img" aria-label="${esc(name(id))}'s screen, ${st === "control" ? "you have control" : "live"}">${screen}${st === "idle" ? `<div class="vp-dim"><span class="chip-inverse">Last used ${esc(c.last)}</span></div>` : ""}</div>`;
  };
  BB.panels.computer = (p) => {
    const id = p.bot, nm = esc(name(id));
    if (!S.proto.computers && where(id) !== "thispc") return setupPanel(id);
    const c = comp(id), st = liveState(id), a = activity(id);
    const owner = {
      booting: `<div class="owner-bar" role="status">${icon("Working", "spin")}<span>Starting ${nm}’s computer · <span data-boot>0:0${Math.min(9, Math.round((Date.now() - (c.boot || Date.now())) / 1000))}</span></span></div>`,
      live: `<div class="owner-bar" role="status"><span class="sdot-live"></span><span><b>${nm} is using this computer</b>${a ? ` <span class="caption">· ${esc(a.text)}</span>` : ""}</span><span class="spacer"></span><button class="btn secondary" data-act="takecontrol" data-key="take-control">${icon("Take control")}Take control</button></div>`,
      idle: `<div class="owner-bar" role="status"><span class="caption">${nm} isn’t using the computer right now</span><span class="spacer"></span><button class="btn secondary" data-act="takecontrol" data-key="take-control">${icon("Take control")}Take control</button></div>`,
      control: `<div class="owner-bar control" role="status">${icon("Waiting")}<span><b>You have control</b> · ${nm} is waiting</span><span class="spacer"></span><button class="btn primary" data-act="handback" data-key="hand-back">${icon("Hand back")}Hand back</button></div>`,
      lost: `<div class="owner-bar" role="status">${icon("Offline")}<span>Connection lost</span></div>`,
    }[st];
    const tabs = ["Screen", "Browser", ...(where(id) === "thispc" ? ["Your screen"] : [])];
    const tabsHtml = st === "lost" ? "" : `<div class="tabs" role="tablist">${tabs.map((t) => `<button role="tab" aria-selected="${c.tab === t}" data-act="vptab" data-arg="${t}">${icon(t === "Screen" ? "Computers" : t === "Browser" ? "Browse" : "This PC")}${t}</button>`).join("")}</div>`;
    const priv = st === "control" ? `<label class="field"><span class="flabel">Send text privately</span><span class="secret">${icon("Lock")}<input id="cp-secret" data-key="cp-secret" type="password" placeholder="Password or code" autocomplete="off"><button class="btn secondary s" data-act="sendsecret">Send</button></span>
      <span class="caption">${nm} can’t see the screen while you have control. Text you send here isn’t shown to ${nm}.</span></label>
      <p class="caption">Press ${BB.keysHtml(["Ctrl", "Shift", "H"])} to hand back.</p>` : "";
    const w = WHERE.find((x) => x[0] === where(id)) || WHERE[0];
    const open = S.menu === "where";
    const menu = open ? `<div class="menu-pop right where-menu" role="menu" aria-label="Where ${nm} works"><div class="menu-sec">Where ${nm} works</div>${WHERE.map(([v, l, d, ic]) => `<button class="menu-item" role="menuitemradio" aria-checked="${where(id) === v}" data-act="setwhere" data-arg="${v}" data-key="where-${v}">${icon(ic)}<span class="tx"><span>${l}</span><span class="d">${!S.proto.computers && (v === "private" || v === "browser") ? "Set up computers first. Choosing it opens setup." : d.replace("{bot}", nm)}</span></span>${where(id) === v ? icon("Check", "ok") : ""}</button>`).join("")}</div>` : "";
    const actions = `<span class="pill-wrap"><button class="pill" data-act="menu" data-arg="where" aria-haspopup="true" aria-expanded="${open}" aria-label="Where ${nm} works: ${w[1]}" data-tip="Where ${nm} works" data-tip-pos="below" data-key="pill-where">${icon(w[3])}${w[1]}${icon(open ? "Chevron up" : "Chevron down", "ic-12")}</button>${menu}</span>
      <button class="icon-btn" data-act="fullscreen" aria-label="${S.fullscreen ? "Exit full screen" : "Full screen"}" data-tip="${S.fullscreen ? "Exit full screen (Esc)" : "Full screen"}" data-tip-pos="below">${icon(S.fullscreen ? "Exit full screen" : "Full screen")}</button>`;
    const hint = st === "idle" && (where(id) === "private" || where(id) === "browser")
      ? `<div class="where-hint">${icon(w[3])}<span>${nm} works in ${where(id) === "browser" ? "a browser" : "a private desktop"}, apart from your screen.</span><button class="btn ghost s" data-act="menu" data-arg="where" data-key="where-change">Change</button></div>` : "";
    return { title: "Computer", bot: name(id), wide: true, full: S.fullscreen, actions, body: owner + tabsHtml + viewport(id, st) + hint + priv };
  };

  /* ---------- F6.4 change where it works from the panel (2026-11-15) ---------- */
  const WHERE = [
    ["private", "Private desktop", "A desktop of its own, apart from your computer.", "Private desktop"],
    ["browser", "Browser", "Only a browser, apart from your computer.", "Browse"],
    ["thispc", "This PC", "Uses your own screen, files and apps. You agree first.", "This PC"],
    ["off", "Off", "No computer. {bot} only chats and edits files in its folder.", "Power off"],
  ];
  const WORDS = { private: "a private desktop", browser: "a browser", thispc: "your screen", off: "no computer" };
  const setWhere = (id, v) => {
    const b = BB.bot(id); if (!b) return;
    b.where = v; S.menu = null; S.overlay = null;
    const c = comp(id); c.tab = v === "thispc" ? "Your screen" : "Screen";
    ev(id, v === "off" ? `${name(id)} no longer uses a computer` : `${name(id)} now works on ${WORDS[v]}`, WHERE.find((x) => x[0] === v)[3]);
    if (v === "off" && S.sidePanel && S.sidePanel.type === "computer") S.sidePanel = null;
    BB.toast(v === "off" ? `${name(id)} no longer uses a computer` : `${name(id)} now works on ${WORDS[v]}`);
    BB.render();
    const p = document.querySelector('[data-key="pill-where"]') || document.querySelector('[data-key="composer"]'); p && p.focus();
  };
  BB.acts.setwhere = (v) => {
    const id = S.sidePanel && S.sidePanel.bot; if (!id) return;
    if (v === where(id)) { S.menu = null; BB.render(); return; }
    if (v === "thispc") { S.menu = null; S.wc = { bot: id, consent: false }; BB.acts.overlay("thispc"); const c = document.getElementById("wc-consent"); c && c.focus(); return; }
    setWhere(id, v);
  };
  BB.acts.wcconsent = () => { S.wc.consent = !S.wc.consent; BB.render(); const c = document.getElementById("wc-consent"); c && c.focus(); };
  BB.acts.wcgo = () => { if (S.wc && S.wc.consent) setWhere(S.wc.bot, "thispc"); };
  BB.overlays.thispc = () => {
    const nm = esc(name(S.wc.bot)), ok = S.wc.consent;
    return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="wc-t" aria-describedby="wc-d">
      <div class="dialog-head"><h2 id="wc-t">Let ${nm} use this PC?</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close">${icon("Close")}</button></div>
      <p id="wc-d" style="margin:0 0 16px">${nm} stops using its private desktop and works on your own screen instead. A Live banner shows on every screen while ${nm} is on yours, and you can take control at any time.</p>
      <label class="check"><input type="checkbox" id="wc-consent" data-act="wcconsent" ${ok ? "checked" : ""}><span><b>I understand ${nm} can see and use my screen, files and apps while it works.</b><span class="caption">Use This PC stays off until you agree.</span></span></label>
      <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="wc-cancel">Cancel</button><button class="btn primary" data-act="wcgo" ${ok ? "" : "disabled"}>Use This PC</button></div></div>`;
  };
  Object.assign(BB.acts, {
    vptab: (t) => { comp(S.sidePanel.bot).tab = t; BB.render(); },
    togvpdetail: () => { const c = comp(S.sidePanel.bot); c.detail = !c.detail; BB.render(); },
    takecontrol: () => { const id = S.sidePanel.bot, c = comp(id); c.state = "control"; BB.holdRun(id); ev(id, "You took control", "Take control"); BB.say(`You have control. ${name(id)} is waiting`, true); BB.render(); const f = document.getElementById("cp-secret"); f && f.focus(); },
    handback: () => { const id = S.sidePanel ? S.sidePanel.bot : S.view.id, c = comp(id); c.state = "live"; c.last = BB.now(); BB.releaseRun(id); ev(id, "You handed back", "Hand back"); BB.say(`${name(id)} has control again`); BB.render(); const t = document.querySelector('[data-key="take-control"]'); t && t.focus(); },
    sendsecret: () => { const f = document.getElementById("cp-secret"); if (!f || !f.value) { BB.toast("Type something first"); return; } f.value = ""; BB.toast(`Sent privately to ${name(S.sidePanel.bot)}’s computer`); },
    fullscreen: () => { S.fullscreen = !S.fullscreen; BB.render(); },
    reconnect: () => { const id = S.sidePanel.bot, c = comp(id); c.state = "booting"; c.boot = Date.now(); BB.render(); setTimeout(() => { c.state = S.runs[id] ? "live" : "idle"; BB.render(); }, 2000); },
    watch: (id) => { S.view = { type: "chat", id: id || S.view.id }; S.sidePanel = null; BB.acts.computer(); },
  });
  BB.keys.push((e, mod) => {
    if (mod && e.shiftKey && e.key.toLowerCase() === "h" && S.sidePanel && S.sidePanel.type === "computer" && comp(S.sidePanel.bot).state === "control") { e.preventDefault(); BB.acts.handback(); return true; }
    return false;
  });
  // keep the panel in step with the run (live / idle) and remember when it was last used
  setInterval(() => { if (!S.sidePanel || S.sidePanel.type !== "computer") return; const id = S.sidePanel.bot, c = comp(id); const was = c._was, now = liveState(id); if (was && was !== now) { if (now === "idle") c.last = BB.now(); BB.render(); } c._was = now; const b = document.querySelector("[data-boot]"); if (b && c.boot) b.textContent = "0:0" + Math.min(9, Math.round((Date.now() - c.boot) / 1000)); }, 700);

  /* ---------- Watch pill (panel closed) ---------- */
  BB.watchPill = (id) => {
    if (S.sidePanel && S.sidePanel.type === "computer") return "";
    const c = comp(id), a = activity(id);
    if (c.state === "control") return `<button class="watch-pill waiting" data-act="computer">${icon("Watch")}<span>You have control · ${esc(name(id))} is waiting</span><span class="link">Watch</span></button>`;
    if (!S.runs[id] || !a || where(id) === "off" || (!S.proto.computers && where(id) !== "thispc")) return "";
    return `<button class="watch-pill" data-act="computer" aria-label="${esc(name(id))} is using the computer: ${esc(a.text)}. Watch">${icon("Watch")}<span>${esc(name(id))} is working · ${esc(a.text)}</span><span class="link">Watch</span></button>`;
  };

  /* ---------- This PC: the app-wide live banner (principle 15) ---------- */
  const baseBanner = BB.banner;
  BB.banner = () => {
    const on = BBData.bots.filter((b) => where(b.id) === "thispc" && S.runs[b.id] && !S.runs[b.id].held);
    const live = on.length ? `<div class="banner live" role="status">${icon("This PC")}<span class="t">${esc(on.map((b) => b.name).join(" and "))} ${on.length > 1 ? "are" : "is"} using your screen</span><span>You can take control at any time.</span><span class="spacer"></span><button class="btn secondary" data-act="watch" data-arg="${on[0].id}">Watch</button></div>` : "";
    return baseBanner() + live;
  };

  /* ---------- prototype-only switches ---------- */
  BB.onScenario.push((key) => { if (!key) { S.comp = {}; S.fullscreen = false; S.setup = null; } if (key === "adaThisPC") { const a = BB.bot("ada"); if (a) a.where = S.proto.adaThisPC ? "thispc" : "private"; } if (key === "computers" && S.proto.computers) S.setup = null; });
  BB.acts.complost = () => { if (!S.sidePanel || S.sidePanel.type !== "computer") { BB.toast("Open a bot’s computer panel first"); return; } comp(S.sidePanel.bot).state = "lost"; BB.render(); };

  /* ---------- F6.3 setup in place ---------- */
  const STEPS = [["Check this computer", "This PC can run computers for your bots."], ["Get the desktop image", "The system the computer starts from. You can keep using Bee Bot."], ["Start the computer", "Bots can now use a private desktop."]];
  function setupPanel(id) {
    const nm = esc(name(id)), s = S.setup;
    if (!s) return { title: "Computer", bot: name(id), wide: true, body: `<div class="empty"><span class="ring">${icon("Private desktop", "ic-20")}</span><h2 class="h-s">Computers aren’t set up yet</h2><p>A private desktop gives ${nm} a computer of its own, apart from yours. You set it up once.</p><button class="btn primary l" data-act="setupgo" data-key="setup-go">Set up computers</button></div>` };
    const done = s.i >= STEPS.length;
    const rows = STEPS.map(([t, d], i) => {
      let state = i < s.i ? "done" : i === s.i ? (s.failed ? "failed" : "working") : "blocked";
      if (done) state = "done";
      const ic = { done: icon("Done"), working: icon("Working", "spin"), failed: icon("Failed"), blocked: '<span class="ring-s"></span>' }[state];
      const desc = state === "blocked" ? `Waits for: ${STEPS[i - 1][0]}` : d;
      return `<li class="setup-row ${state}">${ic}<div class="tx"><b>${t}</b>${state === "failed" ? `<span class="ferr">This PC can’t run computers for bots yet.</span><div class="actions"><button class="btn secondary s" data-act="setupretry">Try again</button><button class="btn ghost s" data-act="soon" data-arg="Details (engineering to supply the real reason)">Details</button></div>` : `<span class="caption">${desc}</span>`}</div><span class="caption">${state === "done" ? s.times[i] || "" : state === "working" ? `<span data-setup-t>0:0${s.t || 0}</span>` : ""}</span></li>`;
    }).join("");
    const head = done ? `${nm}’s computer is ready` : "Setting up computers";
    return { title: "Computer", bot: name(id), wide: true, body: `<div class="setup-head"><b>${head}</b><span class="caption">${done ? "3 of 3" : s.failed ? "Needs your help" : `${s.i + 1} of 3`}</span></div><ol class="setup-list">${rows}</ol>${done ? `<div><button class="btn primary" data-act="setupdone" data-key="setup-done">Open the screen</button></div>` : ""}` };
  }
  function runSetup() {
    const s = S.setup; s.t = 0; clearInterval(s.timer);
    s.timer = setInterval(() => {
      s.t++; const el = document.querySelector("[data-setup-t]"); if (el) el.textContent = "0:0" + s.t;
      if (s.i === 0 && S.proto.setupFails && !s.failedOnce) { s.failed = true; s.failedOnce = true; clearInterval(s.timer); BB.render(); return; }
      if (s.t >= (s.i === 1 ? 3 : 2)) { s.times[s.i] = s.t + "s"; s.i++; s.t = 0; BB.render(); if (s.i >= STEPS.length) { clearInterval(s.timer); BB.say("Computers are ready"); } }
    }, 700);
  }
  Object.assign(BB.acts, {
    setupgo: () => { S.setup = { i: 0, times: [], failed: false }; BB.render(); runSetup(); },
    setupretry: () => { S.setup.failed = false; BB.render(); runSetup(); },
    setupdone: () => { S.proto.computers = true; S.setup = null; BB.acts.computer(); BB.acts.computer(); BB.toast("Computers are set up"); },
  });
})();
