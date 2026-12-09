// M1 App shell: F1.2 theme (sidebar footer, in app.js), F1.3 narrow (styles + BB.narrowStart), F1.4 Settings,
// F1.5 command palette and shortcut sheet, and placeholder pages for later modules. The chat (F1.1's main area) lives in m4-chat.js.
(() => {
  const S = BB.S, esc = BB.esc;

  /* ---------- placeholder pages for modules not designed yet ---------- */
  BB.views.room = () => { const r = BBData.rooms.find((x) => x.id === S.view.id); return `<header class="page-head">${BB.narrowStart()}<h1>${r.name}</h1></header><div class="placeholder">Room chats are designed in M8 Rooms (prototype placeholder).</div>`; };
  const pageNames = { computers: ["Computers", "M9 Computers wall"], usage: ["Usage", "M10 Usage"], audit: ["Audit", "M11 Audit"] };
  for (const [k, [t, m]] of Object.entries(pageNames)) BB.views[k] = () => `<header class="page-head">${BB.narrowStart()}<h1>${t}</h1></header><div class="placeholder">${t} is designed in ${m} (prototype placeholder).</div>`;
  BB.views.placeholder = () => `<div class="placeholder">Not designed yet.</div>`;

  /* ---------- Settings (F1.4) ---------- */
  const seg = (key, opts, val, icons) => `<div class="seg" role="radiogroup" aria-label="${key}">${opts.map((o, i) => `<button role="radio" aria-checked="${o === val}" data-act="setting" data-arg="${key}:${o}" data-key="set-${key}-${o}">${icons ? icon(icons[i]) : ""}${o}</button>`).join("")}</div>`;
  const toggle = (k, label, desc) => `<div class="set-row"><div class="tx"><b id="lb-${k}">${label}</b><span class="caption">${desc}</span></div>
    <button class="toggle" role="switch" aria-checked="${S.settings.sounds[k]}" aria-labelledby="lb-${k}" data-act="sound" data-arg="${k}" data-key="snd-${k}"></button></div>`;
  // The two F1.4 sections are separate renderers, so M13 (F13.1, Q46) can show them in the Settings section list.
  BB.settingsSections = {
    appearance: () => {
      const st = S.settings, themeVal = { light: "Light", dark: "Dark", system: "Match system" }[S.theme];
      return `<h2>Appearance</h2><p class="sub">Changes save as you go, on this computer.</p>
      <div class="set-row"><div class="tx"><b>Theme</b></div>${seg("Theme", ["Light", "Dark", "Match system"], themeVal, ["Light", "Dark", "System theme"])}</div>
      <div class="set-row"><div class="tx"><b>Conversation width</b><span class="caption">How wide chats and rooms are.</span></div>${seg("width", ["Narrow", "Default", "Wide", "Full"], st.width)}</div>
      <div class="set-row"><div class="tx"><b>Text size</b><span class="caption">For chat text only.</span></div>${seg("text", ["Small", "Default", "Large"], st.text)}</div>
      <div class="set-row"><div class="tx"><b>Density</b><span class="caption">Row height in the sidebar, work log and Audit.</span></div>${seg("density", ["Comfortable", "Compact"], st.density)}</div>
      <div class="preview"><span class="caption">Preview</span><div class="msg"><div class="msg-head">${BB.avatar("ada", 24)}<span class="who">Ada</span><span class="caption">10:42</span></div><div class="msg-body">Done. The tests found that the Privacy link opened a new tab, so I fixed it. All three links pass now.</div></div></div>`;
    },
    sounds: () => {
      const st = S.settings, anyOn = Object.values(st.sounds).some(Boolean);
      return `<h2>Sounds</h2><p class="sub">Sounds play only when you’re not looking at that bot. Bee Bot stays silent while Do Not Disturb is on.</p>
      ${toggle("waiting", "Waiting on you", "A bot needs your answer.")}${toggle("failed", "Failed", "A run didn’t finish because of an error.")}${toggle("finished", "Finished", "A run is done.")}
      <div class="set-row"><div class="tx"><b>Volume</b>${anyOn ? "" : '<span class="caption">Turn on a sound first</span>'}</div>
        <div class="seg" role="radiogroup" aria-label="Volume">${["Quiet", "Normal", "Loud"].map((o) => `<button role="radio" aria-checked="${o === st.volume}" data-act="setting" data-arg="volume:${o}" ${anyOn ? "" : "disabled"}>${o}</button>`).join("")}</div>
        <button class="btn secondary" data-act="testsound" ${anyOn ? "" : 'disabled title="Turn on a sound first"'}>Play test sound</button></div>`;
    },
    reset: () => `<div class="set-foot"><button class="btn ghost" data-act="resetsettings" data-key="set-reset">Reset to defaults</button></div>`,
  };
  // F1.4 as approved: one page. M13 replaces this view with the section list (m13-vault.js).
  BB.views.settings = () => `<header class="page-head">${BB.narrowStart()}<h1>Settings</h1></header><div class="scroll"><div class="column set-col">
      ${BB.settingsSections.appearance()}<div class="divider"></div>${BB.settingsSections.sounds()}
      <div class="divider" style="margin-bottom:0"></div>${BB.settingsSections.reset()}</div></div>`;
  const applySettings = () => {
    const st = S.settings, r = document.documentElement.style;
    r.setProperty("--transcript-w", { Narrow: "var(--bb-layout-transcript-narrow)", Default: "var(--bb-layout-transcript)", Wide: "var(--bb-layout-transcript-wide)", Full: "100%" }[st.width]);
    r.setProperty("--chat-font", { Small: "var(--bb-text-body-s)", Default: "var(--bb-text-body)", Large: "var(--bb-text-body-l)" }[st.text]);
    document.getElementById("app").classList.toggle("compact", st.density === "Compact");
  };
  BB.afterRender.push(applySettings);
  Object.assign(BB.acts, {
    setting: (arg) => {
      const [k, v] = arg.split(":");
      if (k === "Theme") BB.setTheme({ Light: "light", Dark: "dark", "Match system": "system" }[v]);
      else if (k === "volume") S.settings.volume = v; else S.settings[k] = v;
      BB.render();
    },
    sound: (k) => { S.settings.sounds[k] = !S.settings.sounds[k]; BB.render(); },
    testsound: () => BB.toast("Sound files are designed later (plan 07 B6); prototype"),
    resetsettings: () => { S.settings = { width: "Default", text: "Default", density: "Comfortable", sounds: { waiting: true, failed: true, finished: false }, volume: "Normal" }; BB.render(); BB.toast("Settings reset to defaults"); },
  });

  /* ---------- Shortcut sheet (F1.5) ---------- */
  BB.overlays.sheet = () => {
    const g = (t, rows) => `<div class="sc-group">${t}</div>` + rows.map(([l, k]) => `<div class="sc-row"><span>${l}</span>${BB.keysHtml(k)}</div>`).join("");
    return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="sheet-t">
      <div class="dialog-head"><h2 id="sheet-t">Keyboard shortcuts</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close" data-key="sheet-close">${icon("Close")}</button></div>
      ${g("Navigate", [["Command palette", ["Ctrl", "K"]], ["Open Needs you", ["Ctrl", "1"]], ["Next or previous bot or room", ["J", "K"]], ["Collapse sidebar", ["Ctrl", "B"]], ["Show this list", ["?"]]])}
      ${g("Chat", [["Send", ["Enter"]], ["New line", ["Shift", "Enter"]], ["Stop the bot in view", ["Esc"]], ["Find in conversation", ["Ctrl", "F"]], ["Jump between your messages", ["Alt", "↑", "↓"]], ["Edit your last message", ["↑"]]])}
      ${g("Approvals", [["Allow once", ["Ctrl", "Enter"]], ["Deny (in Needs you)", ["D"]]])}
      ${g("Bots", [["Pause or resume this bot", ["Ctrl", "Shift", "P"]]])}
      ${g("Computer", [["Hand back", ["Ctrl", "Shift", "H"]]])}
      <p class="caption" style="margin:12px 0 0">Letter shortcuts don’t work while you’re typing in a box. No single key ever allows a request.</p></div>`;
  };

  /* ---------- Command palette (F1.5) ---------- */
  S.pal = { q: "", i: 0 };
  const palItems = () => {
    const bots = BB.botsView();
    const status = (id) => { const b = bots.find((x) => x.id === id); if (!b) return ""; return BB.STATUS[b.status].word + (b.detail ? " · " + b.detail : "") + (b.time ? " · " + b.time : ""); };
    const all = [
      ...bots.map((b) => ({ sec: "Bots", label: b.name, ic: "Bot", desc: status(b.id), run: () => BB.acts.go("chat:" + b.id) })),
      ...BBData.rooms.map((r) => ({ sec: "Rooms", label: r.name, ic: "Room", run: () => BB.acts.go("room:" + r.id) })),
      ...[["Needs you", "needs", "Needs you"], ["Computers", "computers", "Computers"], ["Usage", "usage", "Usage"], ["Audit", "audit", "Audit"], ["Settings", "settings", "Settings"], ["Vault", "settings:vault", "Lock"]].map(([l, v, ic]) => ({ sec: "Pages", label: l, ic, run: () => BB.acts.go(v) })),  // Vault: F13.1 step 1 (Ctrl K "Vault")
      { sec: "Actions", label: "New bot", ic: "Add", run: () => BB.acts.newbot() },
      ...(S.view.type === "chat" || S.view.type === "room" ? [{ sec: "Actions", label: "Find in conversation", ic: "Search", desc: "Ctrl F", run: () => setTimeout(() => BB.acts.findopen(), 0) }] : []),
      { sec: "Actions", label: "New room", ic: "Add", run: () => { S.overlay = null; BB.acts.newroom(); } },
      { sec: "Actions", label: "Open Needs you", ic: "Needs you", keys: ["Ctrl", "1"], run: () => BB.acts.go("needs") },
      { sec: "Actions", label: "Switch theme", ic: "Dark", run: () => { BB.setTheme(S.theme === "dark" ? "light" : "dark"); BB.acts.overlay(""); } },
      { sec: "Actions", label: "Settings", ic: "Settings", run: () => BB.acts.go("settings") },
      // Heuristic review (2026-11-14): a path to help from anywhere
      { sec: "Actions", label: "Keyboard shortcuts", ic: "Info", keys: ["?"], run: () => BB.acts.overlay("sheet") },
      { sec: "Actions", label: "Help", ic: "External link", run: () => { BB.acts.overlay(""); BB.toast("Help opens the Bee Bot docs (the link is for the client to supply; prototype)"); } },
    ];
    const q = S.pal.q.trim().toLowerCase();
    if (!q) {
      const recent = [all.find((x) => x.label === "Ada"), all.find((x) => x.label === "Site launch"), all.find((x) => x.label === "Usage" && x.sec === "Pages")].filter(Boolean).map((x) => ({ ...x, sec: "Recent" }));
      return [...recent, ...all.filter((x) => x.sec === "Actions" && x.label !== "New room")];
    }
    return all.filter((x) => x.label.toLowerCase().includes(q));
  };
  const palList = () => {
    const items = palItems(); S.pal.i = Math.min(S.pal.i, Math.max(0, items.length - 1));
    if (!items.length) return `<div class="pal-empty"><b>No matches for “${esc(S.pal.q)}”</b><span class="caption">Try a bot name, a room or a page.</span></div>`;
    let h = "", sec = "";
    items.forEach((x, i) => {
      if (x.sec !== sec) { sec = x.sec; h += `<div class="pal-sec" role="presentation">${sec}</div>`; }
      h += `<button class="pal-item" role="option" id="pal-${i}" aria-selected="${i === S.pal.i}" data-pal="${i}" tabindex="-1">${icon(x.ic)}<span class="tx"><span>${esc(x.label)}</span>${x.desc ? `<span class="d">${esc(x.desc)}</span>` : ""}</span>${x.keys ? BB.keysHtml(x.keys) : ""}</button>`;
    });
    return h;
  };
  BB.overlays.palette = () => `<div class="overlay" data-act="overlay" data-arg=""></div><div class="palette" role="dialog" aria-modal="true" aria-label="Command palette">
    <div class="pal-search">${icon("Search")}<input id="pal-q" aria-label="Search bots, rooms and actions" role="combobox" aria-expanded="true" aria-controls="pal-list" aria-activedescendant="pal-${S.pal.i}" placeholder="Search bots, rooms and actions" value="${esc(S.pal.q)}" autocomplete="off"><span class="key">Esc</span></div>
    <div class="pal-list" id="pal-list" role="listbox">${palList()}</div>
    <div class="pal-foot"><span>${BB.keysHtml(["↑", "↓"])}Move</span><span>${BB.keysHtml(["Enter"])}Open</span><span>${BB.keysHtml(["Esc"])}Close</span></div></div>`;
  const refreshPal = () => { const l = document.getElementById("pal-list"); if (!l) return; l.innerHTML = palList(); document.getElementById("pal-q").setAttribute("aria-activedescendant", "pal-" + S.pal.i); const sel = l.querySelector('[aria-selected="true"]'); sel && sel.scrollIntoView({ block: "nearest" }); };
  BB.afterRender.push(() => {
    const inp = document.getElementById("pal-q"); if (!inp) return;
    if (document.activeElement !== inp) { inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); }
    inp.oninput = () => { S.pal.q = inp.value; S.pal.i = 0; refreshPal(); const n = palItems().length; BB.say(n ? `${n} results` : "No results"); };
    inp.onkeydown = (e) => {
      const n = palItems().length;
      if (e.key === "ArrowDown") { S.pal.i = Math.min(n - 1, S.pal.i + 1); refreshPal(); e.preventDefault(); }
      else if (e.key === "ArrowUp") { S.pal.i = Math.max(0, S.pal.i - 1); refreshPal(); e.preventDefault(); }
      else if (e.key === "Enter") { const x = palItems()[S.pal.i]; if (x) { S.overlay = null; x.run(); } e.preventDefault(); }
      else if (e.key === "Escape") { BB.acts.overlay(""); }
    };
    document.getElementById("pal-list").onclick = (e) => { const b = e.target.closest("[data-pal]"); if (!b) return; const x = palItems()[+b.dataset.pal]; S.overlay = null; x.run(); };
  });
  // Overlays return focus to where it was (by data-key, since the DOM is re-rendered)
  const openOverlay = BB.acts.overlay;
  BB.acts.overlay = (v) => {
    if (v === "palette") S.pal = { q: "", i: 0 };
    if (v && !S.overlay) { const a = document.activeElement; BB._returnKey = a && a.dataset ? a.dataset.key : null; }
    openOverlay(v);
    if (!v && BB._returnKey) { const el = document.querySelector(`[data-key="${BB._returnKey}"]`); el && el.focus(); }
    if (v === "sheet") { const c = document.querySelector('[data-key="sheet-close"]'); c && c.focus(); }
  };
})();
