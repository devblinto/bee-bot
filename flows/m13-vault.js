// M13 Vault, F13.1 Save and manage logins (approved 2026-12-08; Figma section 383:87918, frames F13.1 1 to 12).
// Settings gets a section list (Q46). The Vault page lists saved logins, the password managers (connected in F13.3)
// and a pointer to Bee Bot's own keys in Usage (Q37). Owner answers: Q47 logins only, Card and Contact info "Coming soon" ·
// Q49 bots are chosen per login, none by default · Q51 a saved password is never shown again; it can only be replaced.
(() => {
  const S = BB.S, esc = BB.esc;
  const NO_COMPUTER = ["rex", "pip"];  // sample data (Q35): Rex and Pip have no computer, so they can't sign in anywhere
  const HI_MS = 2400;                  // the saved row's highlight: held, then faded (principle 16)
  const seed = () => [
    { id: "github", site: "github.com", user: "alex@acme.dev", bots: ["ada", "max"], last: "Last used by Ada · 2h ago" },
    { id: "linear", site: "linear.app", user: "alex@acme.dev", bots: ["ada"], last: "Last used by Ada · yesterday" },
    { id: "figma", site: "figma.com", user: "alex@acme.dev", bots: ["juno"], last: "Never used" },
    { id: "vercel", site: "vercel.com", user: "alex@acme.dev", bots: [], last: "Never used" },
  ];
  const V = S.vault = { logins: seed(), state: "normal", loading: false, q: "", hi: null, del: null, proto: "normal" };
  const name = (id) => (BB.bot(id) || { name: id }).name;
  const andList = (ids) => { const n = ids.map(name); return n.length < 2 ? n.join("") : n.slice(0, -1).join(", ") + " and " + n[n.length - 1]; };
  const botsCol = (ids) => (ids.length ? ids.map(name).join(", ") : "No bots yet");
  const find = (id) => V.logins.find((l) => l.id === id);
  const order = (ids) => BBData.bots.map((b) => b.id).filter((id) => ids.includes(id));
  const matches = () => { const q = V.q.trim().toLowerCase(); return V.logins.filter((l) => !q || l.site.includes(q) || l.user.toLowerCase().includes(q)); };
  const focusKey = (k) => { const el = document.querySelector(`[data-key="${k}"]`); el && el.focus(); };
  const inVault = () => S.view.type === "settings" && S.view.id === "vault";

  /* ---------- Settings with a section list (Q46; F13.1 1 and, at 720 px, tabs in F13.1 12) ---------- */
  const SECS = [["appearance", "Appearance", "System theme"], ["sounds", "Sounds", "Sound"], ["vault", "Vault", "Lock"], ["import", "Import &amp; export", "Import and export"]];
  BB.views.settings = () => {
    const cur = S.view.id || "appearance";
    const body = cur === "vault" ? vaultPage()
      : cur === "sounds" ? BB.settingsSections.sounds()
      : cur === "import" ? BB.settingsSections.importExport()
      : BB.settingsSections.appearance() + BB.settingsSections.reset();
    const btn = (v, l, ic, k) => `<button data-act="setsec" data-arg="${v}" data-key="${k}-${v}" ${cur === v ? 'aria-current="page"' : ""}>${ic ? icon(ic) : ""}<span>${l}</span></button>`;
    return `<header class="page-head">${BB.narrowStart()}<h1>Settings</h1></header>
      <nav class="tabs set-tabs" aria-label="Settings sections">${SECS.map(([v, l]) => btn(v, l, "", "st")).join("")}</nav>
      <div class="scroll"><div class="set-wrap">
        <nav class="set-nav" aria-label="Settings sections">${SECS.map(([v, l, ic]) => btn(v, l, ic, "sn")).join("")}</nav>
        <div class="set-main set-col">${body}</div></div></div>`;
  };

  /* ---------- Vault page (F13.1 3, and states 2, 4, 10, 11) ---------- */
  const PMS = [["1Password", "Bots can use logins from vaults you choose.", "1Password"], ["Bitwarden", "Bots can use logins from your Bitwarden account.", "Bitwarden"],
    ["Bitwarden Secrets Manager", "Bots can use keys and tokens from a machine account.", "Secrets Manager"]];
  const vaultPage = () => `<div class="v-page">
    <div class="v-head"><h2>Vault</h2><p class="sub">Logins your bots can use. Saved on this computer only.</p>
      <p class="v-rule">${icon("Lock")}<span>Bots get a password typed into the page, never as text they can read.</span><button class="link" data-act="vlearn" data-key="v-learn">Learn more</button></p></div>
    ${loginsBlock()}
    <section class="v-sec" aria-labelledby="v-pm-t"><h3 id="v-pm-t">Password managers</h3>
      <div>${BB.vaultPmRows()}</div></section>
    <section class="v-sec" aria-labelledby="v-keys-t"><h3 id="v-keys-t">Bee Bot’s own keys</h3>
      <div class="v-line">${icon("API key")}<span class="tx">Anthropic and OpenAI keys for boxed bots are in Usage.</span><button class="btn secondary s" data-act="vkeys" data-key="v-keys">Open Keys and boxes</button></div></section></div>`;

  const loginsBlock = () => {
    const head = (tools) => `<div class="v-sec-head"><h3 id="v-sl-t" tabindex="-1" data-key="v-sl-t">Saved logins</h3>${tools ? `<span class="spacer"></span>${tools}` : ""}</div>`;
    if (V.state === "error") return `<section class="v-sec" aria-labelledby="v-sl-t">${head("")}
      <div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>Bee Bot couldn’t open the Vault on this computer.</span>
        <div class="ie-acts"><button class="btn secondary s" data-act="vretry" data-key="v-retry">Try again</button><button class="btn ghost s" data-act="vdetails" data-key="v-details">Details${icon("Chevron down")}</button></div></div></div></section>`;
    if (!V.logins.length && !V.loading) return `<section class="v-sec" aria-labelledby="v-sl-t">${head("")}
      <div class="empty v-empty"><span class="ring">${icon("Lock")}</span><h4>Nothing saved yet</h4><p>Save a login so your bots can sign in for you. They never see the password.</p>
        <div class="v-acts"><button class="btn primary s" data-act="vnewlogin" data-key="v-empty-new">${icon("Add")}New login</button><button class="btn ghost s" data-act="vimport" data-key="v-empty-import">Import from a file</button></div></div></section>`;
    const tools = `<label class="v-search">${icon("Search")}<input id="v-q" type="search" data-key="v-q" placeholder="Search logins" aria-label="Search logins" value="${esc(V.q)}" autocomplete="off" spellcheck="false"></label>
      <span class="bot-menu-wrap"><button class="btn primary s" data-act="menu" data-arg="vnew" data-key="v-new" aria-haspopup="menu" aria-expanded="${S.menu === "vnew"}">New item${icon("Chevron down")}</button>${S.menu === "vnew" ? newMenu() : ""}</span>`;
    let list;
    if (V.loading) list = `<div class="v-list" role="status" aria-label="Loading saved logins">${[0, 1, 2, 3].map(() => `<div class="v-row v-skel"><span class="sk" style="width:16px;height:16px;border-radius:50%"></span>
        <span class="v-site"><span class="sk" style="width:112px;height:12px"></span><span class="sk" style="width:88px;height:10px"></span></span><span class="sk" style="width:72px;height:10px"></span><span class="sk" style="width:120px;height:10px"></span></div>`).join("")}</div>`;
    else {
      const rows = matches();
      list = rows.length ? `<ul class="v-list" aria-label="Saved logins">${rows.map(row).join("")}</ul>`
        : `<div class="empty v-empty"><span class="ring">${icon("Search")}</span><h4>No logins match “${esc(V.q.trim())}”</h4><p>Search looks at websites and usernames.</p>
          <button class="btn ghost s" data-act="vclear" data-key="v-clear">Clear search</button></div>`;
    }
    return `<section class="v-sec" aria-labelledby="v-sl-t">${head(tools)}${list}</section>`;
  };
  const row = (l) => {
    const sel = S.sidePanel && S.sidePanel.type === "vaultlogin" && S.sidePanel.id === l.id;
    const age = V.hi && V.hi.ids.includes(l.id) ? Date.now() - V.hi.t : -1, isNew = age >= 0 && age < HI_MS;
    const m = "vrow:" + l.id;
    return `<li class="v-row${sel ? " sel" : ""}${isNew ? " new" : ""}"${isNew ? ` style="animation-delay:-${age}ms"` : ""}>
      <button class="v-open" data-act="vedit" data-arg="${l.id}" data-key="v-row-${l.id}" data-vrow>${icon("Browse")}<span class="v-site"><b>${esc(l.site)}</b><span class="caption">${esc(l.user)}</span></span>
        <span class="caption">${esc(botsCol(l.bots))}</span><span class="caption">${esc(l.last)}</span></button>
      <span class="bot-menu-wrap"><button class="icon-btn s" data-act="menu" data-arg="${m}" data-key="v-more-${l.id}" aria-label="More for ${esc(l.site)}" aria-haspopup="menu" aria-expanded="${S.menu === m}">${icon("More")}</button>${S.menu === m ? rowMenu(l) : ""}</span></li>`;
  };
  const newMenu = () => `<div class="menu-pop right v-menu" role="menu" aria-label="New item">
    <button class="menu-item" role="menuitem" data-act="vnewlogin" data-key="vm-login">${icon("Browse")}<span class="tx">Login</span></button>
    <button class="menu-item" role="menuitem" disabled>${icon("Card")}<span class="tx">Card<span class="d">Coming soon</span></span></button>
    <button class="menu-item" role="menuitem" disabled>${icon("Contact info")}<span class="tx">Contact info<span class="d">Coming soon</span></span></button>
    <div class="menu-sep" role="separator"></div>
    <button class="menu-item" role="menuitem" data-act="vimport" data-key="vm-import">${icon("Import")}<span class="tx">Import from a file</span></button></div>`;
  const rowMenu = (l) => `<div class="menu-pop right v-menu" role="menu" aria-label="${esc(l.site)}">
    <button class="menu-item" role="menuitem" data-act="vedit" data-arg="${l.id}" data-key="vm-edit">Edit</button>
    <button class="menu-item danger" role="menuitem" data-act="vdelask" data-arg="${l.id}" data-key="vm-del">Delete</button></div>`;

  /* ---------- New / edit login panel (F13.1 6, 7a, 7b, 8) ---------- */
  const formOf = (l) => ({ site: l ? l.site : "", user: l ? l.user : "", pass: "", bots: l ? [...l.bots] : [] });
  const snap = (f) => JSON.stringify({ ...f, bots: order(f.bots) });
  const isDirty = (p) => snap(p.f) !== p.orig || !!p.replace;
  const openPanel = (id) => {
    const l = id ? find(id) : null, f = formOf(l);
    S.menu = null; S.overlay = null;
    S.sidePanel = { type: "vaultlogin", mode: l ? "edit" : "new", id: l ? l.id : null, f, orig: snap(f), errs: {}, show: false, replace: false,
      ret: l ? "v-row-" + l.id : V.logins.length ? "v-new" : "v-empty-new" };
    BB.render(); focusKey("vl-site");
  };
  const closePanel = () => { const k = S.sidePanel && S.sidePanel.ret; S.sidePanel = null; BB.render(); k && focusKey(k); };
  const note = (id, err, text) => (err ? `<span class="ferr" id="${id}-d">${icon("Failed", "ic-12")}${esc(err)}</span>` : `<span class="caption" id="${id}-d">${text}</span>`);
  const described = (id, err) => `aria-describedby="${id}-d"${err ? ' aria-invalid="true"' : ""}`;
  BB.panels.vaultlogin = (p) => {
    const f = p.f, e = p.errs, isNew = p.mode === "new";
    const site = `<div class="field"><label class="flabel" for="vl-site">Website</label><input id="vl-site" data-key="vl-site" class="${e.site ? "err" : ""}" value="${esc(f.site)}" placeholder="github.com" autocomplete="off" spellcheck="false" ${described("vl-site", e.site)}>${note("vl-site", e.site, "Bots use this login only on this site.")}</div>`;
    const user = `<div class="field"><label class="flabel" for="vl-user">Username or email</label><input id="vl-user" data-key="vl-user" value="${esc(f.user)}" placeholder="alex@acme.dev" autocomplete="off" spellcheck="false"></div>`;
    const pass = isNew || p.replace
      ? `<div class="field"><label class="flabel" for="vl-pass">Password</label><span class="vsecret"><input id="vl-pass" data-key="vl-pass" type="${p.show ? "text" : "password"}" class="${e.pass ? "err" : ""}" value="${esc(f.pass)}" autocomplete="new-password" ${described("vl-pass", e.pass)}>
          <button class="icon-btn s" data-act="vlshow" data-key="vl-show" aria-label="${p.show ? "Hide password" : "Show password"}" aria-pressed="${p.show}">${icon(p.show ? "Hide" : "Show")}</button></span>
          ${note("vl-pass", e.pass, "Once you save, the password is never shown again, to you or to your bots.")}</div>`
      : `<div class="field"><span class="flabel dis" id="vl-pass-l">Password</span><input type="password" value="saved-password" disabled aria-labelledby="vl-pass-l" aria-describedby="vl-pass-d">
          <span class="caption" id="vl-pass-d">Saved. It’s never shown again, to you or to your bots.</span><button class="btn secondary s v-replace" data-act="vlreplace" data-key="vl-replace">Replace password</button></div>`;
    const bots = `<fieldset class="v-bots" aria-describedby="vl-bots-d"><legend class="flabel">Bots that can use it</legend><span class="caption" id="vl-bots-d">Each bot asks you the first time it uses this login.</span>
      ${BBData.bots.map((b) => { const off = NO_COMPUTER.includes(b.id); return `<label class="check v-bot${off ? " dis" : ""}"><input type="checkbox" data-vbot="${b.id}" data-key="vl-bot-${b.id}" ${f.bots.includes(b.id) ? "checked" : ""} ${off ? `disabled aria-describedby="vl-nc-${b.id}"` : ""}><span><b>${esc(b.name)}</b>${off ? `<span class="caption" id="vl-nc-${b.id}">No computer</span>` : ""}</span></label>`; }).join("")}</fieldset>`;
    const foot = `${isNew ? "" : `<button class="btn danger s" data-act="vdelask" data-arg="${p.id}" data-key="vl-del">Delete login</button>`}<span class="caption" id="vl-dirty">${isDirty(p) ? "Unsaved changes" : ""}</span><span class="spacer"></span>
      <button class="btn secondary s" data-act="closepanel" data-key="vl-cancel">Cancel</button><button class="btn primary s" data-act="vlsave" data-key="vl-save">${isNew ? "Save login" : "Save changes"}</button>`;
    return { title: isNew ? "New login" : find(p.id).site, body: site + user + pass + bots, foot };
  };
  // The Vault panel sits over the page, as in the Figma frames, so the page keeps its 720 px column.
  const basePanel = BB.panel;
  BB.panel = () => { const h = basePanel(); return S.sidePanel && S.sidePanel.type === "vaultlogin" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const baseClose = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "vaultlogin" ? closePanel() : baseClose());

  const cleanSite = (s) => s.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/\/.*$/, "");
  const save = () => {
    const p = S.sidePanel, f = p.f, isNew = p.mode === "new", site = cleanSite(f.site), user = f.user.trim(), e = {};
    if (!site) e.site = "Add the website this login is for.";
    else if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site)) e.site = `That isn’t a web address. Try ${site.replace(/[^a-z0-9-]/g, "") || "example"}.com.`;
    else if (V.logins.some((l) => l.id !== p.id && l.site === site && l.user.toLowerCase() === user.toLowerCase())) e.site = "You already have this login. Edit it instead.";
    if ((isNew || p.replace) && !f.pass) e.pass = "Add the password.";
    p.errs = e;
    if (Object.keys(e).length) { BB.render(); focusKey(e.site ? "vl-site" : "vl-pass"); return; }
    // The password goes to the OS keychain (assumption, engineering to confirm). The prototype keeps nothing: it is never shown again (Q51).
    let l;
    if (isNew) { l = { id: "l" + Date.now(), site, user, bots: order(f.bots), last: "Never used" }; V.logins.unshift(l); }
    else { l = find(p.id); Object.assign(l, { site, user, bots: order(f.bots) }); }
    S.sidePanel = null; V.q = ""; V.hi = { ids: [l.id], t: Date.now() };
    BB.render(); focusKey("v-row-" + l.id); BB.toast(`${site} login saved`);
    setTimeout(() => { if (V.hi && V.hi.ids.includes(l.id)) { V.hi = null; if (inVault()) BB.render(); } }, HI_MS + 50);
  };

  /* ---------- Delete (F13.1 9, 9b) ---------- */
  BB.overlays.vdel = () => {
    const l = find(V.del); if (!l) return "";
    const who = l.bots.length ? `${esc(andList(l.bots))} won’t be able to sign in to ${esc(l.site)} on their own. Their Always allow for it is removed too. ` : "";
    return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s v-dialog" role="alertdialog" aria-modal="true" aria-labelledby="vd-t" aria-describedby="vd-d">
      <h2 id="vd-t">Delete the ${esc(l.site)} login?</h2><p id="vd-d">${who}This can’t be undone.</p>
      <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="vd-cancel">Cancel</button><button class="btn danger" data-act="vdelgo" data-key="vd-go">Delete login</button></div></div>`;
  };

  /* ---------- loading (F13.1 2) ---------- */
  let loadT;
  const startLoad = (ms = 600) => {
    if (V.state === "error") return;
    V.loading = true; clearTimeout(loadT);
    loadT = setTimeout(() => { V.loading = false; if (inVault()) { BB.render(); BB.say(`${V.logins.length} saved ${V.logins.length === 1 ? "login" : "logins"}`); } }, ms);
  };
  const baseGo = BB.acts.go;
  BB.acts.go = (arg) => { if (arg === "settings:vault" && !inVault()) startLoad(); baseGo(arg); };

  Object.assign(BB.acts, {
    setsec: (v) => BB.acts.go(v === "appearance" ? "settings" : "settings:" + v),
    vlearn: () => BB.toast("Learn more opens the Bee Bot docs (the link is for the client to supply; prototype)"),
    vimport: () => openImport(),
    vkeys: () => (BB.acts.connectusage ? BB.acts.connectusage() : BB.acts.go("usage")),
    vretry: () => { V.state = "normal"; V.proto = "normal"; startLoad(700); BB.render(); focusKey("v-sl-t"); },
    vdetails: () => BB.toast("The error details are for engineering to supply (prototype)"),
    vclear: () => { V.q = ""; BB.render(); focusKey("v-q"); },
    vnewlogin: () => openPanel(null),
    vedit: (id) => openPanel(id),
    vlshow: () => { S.sidePanel.show = !S.sidePanel.show; BB.render(); },
    vlreplace: () => { const p = S.sidePanel; p.replace = true; p.f.pass = ""; BB.render(); focusKey("vl-pass"); },
    vlsave: save,
    vdelask: (id) => {
      const fromPanel = S.sidePanel && S.sidePanel.type === "vaultlogin";
      S.menu = null; V.del = id; BB.acts.overlay("vdel");
      BB._returnKey = fromPanel ? "vl-del" : "v-more-" + id;  // Cancel or Esc puts focus back where the owner was
      focusKey("vd-cancel");
    },
    vdelgo: () => {
      const l = find(V.del); if (!l) return;
      V.logins = V.logins.filter((x) => x.id !== l.id); V.del = null; S.overlay = null; BB._returnKey = null;
      if (S.sidePanel && S.sidePanel.id === l.id) S.sidePanel = null;
      BB.render(); BB.toast(`${l.site} login deleted`);
      const first = document.querySelector("[data-vrow]"); first ? first.focus() : focusKey("v-empty-new");
    },
    vproto: (v) => {
      if (!inVault()) baseGo("settings:vault");
      clearTimeout(loadT); S.sidePanel = null; V.loading = false; V.state = "normal"; V.q = ""; V.proto = v;
      if (v === "loading") startLoad(2500);
      else if (v === "empty") V.logins = [];
      else if (v === "error") V.state = "error";
      else V.logins = seed();
      BB.render();
    },
  });

  /* ---------- typing, keyboard ---------- */
  BB.afterRender.push(() => {
    const q = document.getElementById("v-q");
    if (q) q.oninput = () => { V.q = q.value; BB.render(); const n = matches().length; BB.say(n ? `${n} ${n === 1 ? "login" : "logins"}` : `No logins match ${V.q.trim()}`); };
    const p = S.sidePanel; if (!p || p.type !== "vaultlogin") return;
    const dirty = () => { const d = document.getElementById("vl-dirty"); if (d) d.textContent = isDirty(p) ? "Unsaved changes" : ""; };
    [["vl-site", "site"], ["vl-user", "user"], ["vl-pass", "pass"]].forEach(([id, k]) => {
      const el = document.getElementById(id); if (!el) return;
      el.oninput = () => { p.f[k] = el.value; dirty(); };
      el.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } };
    });
    document.querySelectorAll("[data-vbot]").forEach((c) => (c.onchange = () => { const id = c.dataset.vbot; p.f.bots = c.checked ? [...p.f.bots, id] : p.f.bots.filter((x) => x !== id); dirty(); }));
  });
  // Esc closes the login panel and puts focus back on the row or button that opened it
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S.overlay || S.menu || !S.sidePanel || S.sidePanel.type !== "vaultlogin") return;
    e.preventDefault(); e.stopImmediatePropagation(); closePanel();
  }, true);
  BB.keys.push((e, mod) => {
    if (S.view.type !== "settings" || mod || e.altKey || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return false;
    // Up and down arrows move through an open Vault menu
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && /^v(new|row:|pm:)/.test(S.menu || "")) {
      const items = [...document.querySelectorAll(".v-menu .menu-item:not(:disabled)")]; if (!items.length) return false;
      const i = items.indexOf(document.activeElement), d = e.key === "ArrowDown" ? 1 : -1;
      items[i < 0 ? (d > 0 ? 0 : items.length - 1) : (i + d + items.length) % items.length].focus(); e.preventDefault(); return true;
    }
    // J and K move through the saved logins (outside the sidebar)
    if ((e.key === "j" || e.key === "k") && !e.target.closest(".sidebar")) {
      const rows = [...document.querySelectorAll("[data-vrow]")]; if (!rows.length) return false;
      const i = rows.indexOf(document.activeElement);
      rows[i < 0 ? 0 : e.key === "j" ? Math.min(rows.length - 1, i + 1) : Math.max(0, i - 1)].focus(); e.preventDefault(); return true;
    }
    return false;
  });

  /* ---------- F13.2 Import from a file (frames F13.2 1 to 7) ----------
     The prototype can't read a real file: Choose file… stands in for the OS picker and "picks" the file the
     Prototype states menu names (42 logins, no logins, or a file Bee Bot can't read). */
  const CSV_NEW = ["slack.com", "notion.so", "atlassian.net", "zoom.us", "dropbox.com", "stripe.com", "aws.amazon.com", "cloudflare.com", "netlify.com", "sentry.io",
    "datadoghq.com", "hubspot.com", "mailchimp.com", "zendesk.com", "intercom.com", "asana.com", "trello.com", "miro.com", "canva.com", "loom.com",
    "calendly.com", "docusign.com", "airtable.com", "webflow.com", "shopify.com", "heroku.com", "digitalocean.com", "npmjs.com", "docker.com", "gitlab.com",
    "bitbucket.org", "circleci.com", "postman.com", "twilio.com", "sendgrid.com", "auth0.com", "okta.com", "1password.com", "pagerduty.com"];
  const CSV_OLD = ["github.com", "linear.app", "figma.com"];  // already saved in the sample Vault: skipped
  V.nextFile = "ok";      // prototype: what the next chosen file holds (ok | empty | bad)
  V.imp = null;           // the running or finished import; it carries on if the panel closes (principle 13)
  let impT;
  const csvRows = () => [...CSV_NEW, ...CSV_OLD].map((site) => ({ site, user: "alex@acme.dev" }));
  const isSaved = (r) => V.logins.some((l) => l.site === r.site && l.user.toLowerCase() === r.user);
  const openImport = () => {
    S.menu = null; S.overlay = null;
    if (!V.imp || ["done", "empty", "bad"].includes(V.imp.step)) V.imp = { step: "choose" };
    S.sidePanel = { type: "vaultimport", ret: V.logins.length ? "v-new" : "v-empty-import" };
    BB.render(); focusKey(V.imp.step === "choose" ? "vi-choose" : "panel-close");
  };
  const impRender = () => { if (S.sidePanel && S.sidePanel.type === "vaultimport") { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); if (k && !document.querySelector(`[data-key="${k}"]`)) focusKey("panel-close"); } };
  const tick = (ms, steps, each, end) => { let i = 0; clearInterval(impT); impT = setInterval(() => { i++; each(i / steps); if (i >= steps) { clearInterval(impT); end(); } }, ms / steps); };
  const chooseFile = (kind) => {
    const file = kind === "bad" ? "notes.txt" : "passwords.csv";
    V.imp = { step: "reading", file, kind, prog: 0 };
    impRender(); BB.say(`Reading ${file}`);
    tick(1200, 12, (f) => { V.imp.prog = f; impRender(); }, () => {
      if (kind === "bad") { V.imp.step = "bad"; BB.say(`Bee Bot can’t read ${file}`, true); }
      else if (kind === "empty") { V.imp.step = "empty"; BB.say(`No logins in ${file}`); }
      else { V.logins = V.logins.filter((l) => !l.fromFile); /* prototype only: the sample file can be imported again */ const rows = csvRows(); V.imp = { ...V.imp, step: "preview", found: rows.length, todo: rows.filter((r) => !isSaved(r)), skip: rows.filter(isSaved).length }; BB.say(`${rows.length} logins in ${file}`); }
      impRender(); focusKey(V.imp.step === "preview" ? "vi-go" : "vi-again");
    });
  };
  const runImport = () => {
    const im = V.imp; im.step = "importing"; im.n = 0; impRender(); focusKey("vi-close");
    const total = im.todo.length;
    tick(3000, total, (f) => { im.n = Math.round(f * total); impRender(); }, () => {
      const t = Date.now(), added = im.todo.map((r, i) => ({ id: "i" + t + "-" + i, site: r.site, user: r.user, bots: [], last: "Never used", fromFile: true }));
      V.logins = [...added, ...V.logins]; V.q = ""; V.state = "normal";
      im.step = "done"; im.done = added.length;
      V.hi = { ids: added.map((a) => a.id), t };
      setTimeout(() => { if (V.hi && V.hi.t === t) { V.hi = null; if (inVault()) BB.render(); } }, HI_MS + 50);
      const msg = `${added.length} logins imported${im.skip ? ` · ${im.skip} skipped` : ""}`;
      if (inVault()) BB.render();
      BB.toast(msg);
      if (S.sidePanel && S.sidePanel.type === "vaultimport") focusKey("vi-done");
    });
  };
  const fileRow = (f) => `<div class="vi-file">${icon("File")}<span>${esc(f)}</span></div>`;
  const prog = (f, label) => `<div class="vi-prog" role="progressbar" aria-label="${esc(label)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(f * 100)}"><i style="width:${Math.round(f * 100)}%"></i></div>`;
  BB.panels.vaultimport = () => {
    const im = V.imp, intro = `<p class="vi-p">Choose a .csv file exported from your password manager or browser.</p>`;
    // Import stays disabled until logins are found; before a file is chosen the footer says why
    const cancelImport = (why) => `${why ? '<span class="caption">Choose a file first</span>' : ""}<span class="spacer"></span><button class="btn secondary s" data-act="viCancel" data-key="vi-cancel">Cancel</button><button class="btn primary s" disabled>Import</button>`;
    let body = "", foot = "";
    if (im.step === "choose") { body = `${intro}<button class="btn secondary s vi-pick" data-act="viChoose" data-key="vi-choose">Choose file…</button>`; foot = cancelImport(true); }
    else if (im.step === "reading") { body = `${intro}${fileRow(im.file)}<div class="vi-stack"><span class="vi-p" role="status">Reading ${esc(im.file)}…</span>${prog(im.prog, "Reading " + im.file)}</div>`; foot = cancelImport(false); }
    else if (im.step === "empty") {
      body = `${fileRow(im.file)}<div class="empty vi-empty"><span class="ring">${icon("File")}</span><h4>No logins in ${esc(im.file)}</h4><p>Check you exported logins, not another kind of item.</p><button class="btn secondary s" data-act="viAgain" data-key="vi-again">Choose another file</button></div>`;
      foot = cancelImport(false);
    } else if (im.step === "bad") {
      body = `${fileRow(im.file)}<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>Bee Bot can’t read ${esc(im.file)}. Choose a .csv file exported from your password manager.</span>
        <div class="ie-acts"><button class="btn secondary s" data-act="viAgain" data-key="vi-again">Choose another file</button><button class="btn ghost s" data-act="vdetails" data-key="vi-details">Details${icon("Chevron down")}</button></div></div></div>`;
      foot = cancelImport(false);
    } else if (im.step === "preview") {
      body = `${fileRow(im.file)}<h4 class="vi-h">${im.found} logins in ${esc(im.file)}</h4>
        ${im.skip ? `<p class="vi-p">${im.skip} ${im.skip === 1 ? "is" : "are"} already saved and will be skipped.</p>` : ""}<p class="vi-p sec">No bot can use them until you choose bots on each login.</p>
        <div class="banner-inline vi-banner">${icon("Info")}<span>${esc(im.file)} holds your passwords as plain text. Delete it after importing.</span></div>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="viCancel" data-key="vi-cancel">Cancel</button><button class="btn primary s" data-act="viGo" data-key="vi-go" ${im.todo.length ? "" : "disabled"}>Import ${im.todo.length} logins</button>`;
    } else if (im.step === "importing") {
      body = `${fileRow(im.file)}<div class="vi-stack"><span class="vi-p">Importing ${im.n} of ${im.todo.length}</span>${prog(im.n / im.todo.length, "Importing logins")}</div>
        <p class="vi-p sec">You can close this panel. The import carries on and tells you when it’s done.</p>`;
      foot = `<span class="spacer"></span><button class="btn secondary s" data-act="closepanel" data-key="vi-close">Close</button>`;
    } else {
      body = `<h4 class="vi-h vi-ok">${icon("Done")}${im.done} logins imported${im.skip ? ` · ${im.skip} skipped` : ""}</h4>
        <p class="vi-p sec">${im.skip ? `${im.skip} ${im.skip === 1 ? "was" : "were"} already saved. ` : ""}No bot can use the new logins until you choose bots on each one.</p>
        <div class="banner-inline vi-banner">${icon("Info")}<span><b>Delete ${esc(im.file)} now.</b><br>It still holds your passwords as plain text.</span></div>`;
      foot = `<span class="spacer"></span><button class="btn primary s" data-act="viDone" data-key="vi-done">Done</button>`;
    }
    return { title: "Import logins", body, foot };
  };
  const basePanel2 = BB.panel;
  BB.panel = () => { const h = basePanel2(); return S.sidePanel && S.sidePanel.type === "vaultimport" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const closeImport = () => {
    const k = S.sidePanel && S.sidePanel.ret;
    if (V.imp && ["reading", "preview", "choose"].includes(V.imp.step)) { clearInterval(impT); V.imp = null; }  // Cancel: nothing is saved
    S.sidePanel = null; BB.render(); k && focusKey(k);
  };
  const baseClose2 = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "vaultimport" ? closeImport() : baseClose2());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S.overlay || S.menu || !S.sidePanel || S.sidePanel.type !== "vaultimport") return;
    e.preventDefault(); e.stopImmediatePropagation(); closeImport();
  }, true);
  Object.assign(BB.acts, {
    viChoose: () => chooseFile(V.nextFile),
    viAgain: () => chooseFile("ok"),
    viCancel: closeImport,
    viGo: runImport,
    viDone: () => { V.imp = null; closeImport(); const first = document.querySelector("[data-vrow]"); first && first.focus(); },
    vnextfile: (v) => { V.nextFile = v; BB.render(); },
  });

  /* ---------- F13.3 Connect a password manager (frames F13.3 1 to 7) ----------
     The prototype can't talk to 1Password or Bitwarden: Open 1Password waits 3 s, then 1Password "answers" as the
     Prototype states menu says (approves or doesn't). The Secrets Manager token check answers the same way. */
  const PM_KEYS = ["1Password", "Bitwarden", "Bitwarden Secrets Manager"];
  const PM_SHORT = { "1Password": "1Password", Bitwarden: "Bitwarden", "Bitwarden Secrets Manager": "Secrets Manager" };
  const VAULTS = ["Personal", "Work", "Bots"];
  const isTok = (n) => n === "Bitwarden Secrets Manager";
  const pmOff = () => ({ state: "off", vaults: [], bots: [] });
  V.pm = Object.fromEntries(PM_KEYS.map((n) => [n, pmOff()]));
  V.pmNext = "approve";   // what 1Password or Bitwarden does with the request (prototype)
  V.tokNext = "ok";       // what Bitwarden says about a pasted token (prototype)
  V.pmDis = null;
  let pmT;
  const pmIdx = (n) => PM_KEYS.indexOf(n);
  const pmClock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const pmWaitLine = (n, s) => `Waiting for you to approve in ${n}… · ${pmClock(s)}`;
  const pmLine = (n) => {
    const m = V.pm[n];
    if (m.state === "waiting") return `<span class="caption">${pmWaitLine(n, m.secs || 0)}</span>`;
    if (m.state === "connected") {
      const v = isTok(n) ? "" : ` · alex@acme.dev · ${m.vaults.length} ${m.vaults.length === 1 ? "vault" : "vaults"}`;
      return `<span class="v-pm-st ok">${icon("Done", "ic-12")}<span>Connected${v} · ${esc(botsCol(m.bots))}</span></span>`;
    }
    if (m.state === "locked") return `<span class="v-pm-st err">${icon("Failed", "ic-12")}<span>Locked · bots can’t use its logins until you unlock ${esc(n)}.</span></span>`;
    return "";
  };
  const pmActs = (n, i) => {
    const m = V.pm[n], mk = "vpm:" + i;
    if (m.state === "connected") return `<button class="btn secondary s" data-act="vpmmanage" data-arg="${i}" data-key="v-pm-${i}">Manage</button>
      <span class="bot-menu-wrap"><button class="icon-btn s" data-act="menu" data-arg="${mk}" data-key="v-pm-more-${i}" aria-label="More for ${esc(n)}" aria-haspopup="menu" aria-expanded="${S.menu === mk}">${icon("More")}</button>${S.menu === mk ? `<div class="menu-pop right v-menu" role="menu" aria-label="${esc(n)}"><button class="menu-item danger" role="menuitem" data-act="vpmdisask" data-arg="${i}" data-key="vm-pm-dis">Disconnect</button></div>` : ""}</span>`;
    if (m.state === "locked") return `<button class="btn secondary s" data-act="vpmunlock" data-arg="${i}" data-key="v-pm-${i}">Try again</button>`;
    return `<button class="btn secondary s" data-act="vpm" data-arg="${i}" data-key="v-pm-${i}">Connect ${PM_SHORT[n]}</button>`;
  };
  BB.vaultPmRows = () => PM_KEYS.map((n, i) => `<div class="v-line">${icon("Lock")}<div class="tx"><b>${n}</b><span class="caption">${PMS[i][1]}</span>${pmLine(n)}</div>${pmActs(n, i)}</div>`).join("");

  const pmRender = () => { const k = document.activeElement && document.activeElement.dataset.key; BB.render(); if (k && !document.querySelector(`[data-key="${k}"]`)) focusKey("panel-close"); };
  const pmStop = () => { clearInterval(pmT); PM_KEYS.forEach((n) => { if (V.pm[n].state === "waiting") V.pm[n].state = V.pm[n].was || "off"; }); };
  const openPm = (i, manage) => {
    const n = PM_KEYS[i], m = V.pm[n];
    S.menu = null; S.overlay = null; pmStop();
    S.sidePanel = { type: "vaultpm", n, manage: !!manage, step: manage ? "choose" : isTok(n) ? "token" : "start",
      f: { vaults: manage ? [...m.vaults] : [], bots: manage ? [...m.bots] : [], token: "" }, show: false, ret: "v-pm-" + i };
    BB.render(); focusKey(manage ? (isTok(n) ? "vp-bot-ada" : "vp-v-Personal") : isTok(n) ? "vp-tok" : "vp-open");
  };
  const closePm = () => { const k = S.sidePanel && S.sidePanel.ret; pmStop(); S.sidePanel = null; BB.render(); k && focusKey(k); };
  const askApproval = () => {
    const p = S.sidePanel, m = V.pm[p.n];
    clearInterval(pmT); p.step = "waiting"; p.secs = 0;
    if (m.state !== "waiting") m.was = m.state;
    m.state = "waiting"; m.secs = 0;
    pmRender(); BB.say(pmWaitLine(p.n, 0));
    pmT = setInterval(() => {
      p.secs++; m.secs = p.secs;
      if (p.secs < 3) { if (S.sidePanel === p) pmRender(); return; }
      clearInterval(pmT); m.state = m.was || "off";
      if (S.sidePanel !== p) return;
      if (V.pmNext === "approve") { p.step = "choose"; pmRender(); BB.say(`${p.n} approved`); focusKey("vp-v-Personal"); }
      else { p.step = "denied"; pmRender(); BB.say(`${p.n} didn’t approve the connection`, true); focusKey("vp-again"); }
    }, 1000);
  };
  const checkToken = () => {
    const p = S.sidePanel; if (!p.f.token) return;
    p.step = "checking"; p.err = false; pmRender(); BB.say("Checking the token");
    clearTimeout(pmT); pmT = setTimeout(() => {
      if (S.sidePanel !== p) return;
      if (V.tokNext === "ok") { p.step = "tokbots"; pmRender(); focusKey("vp-bot-ada"); }
      else { p.step = "token"; p.err = true; pmRender(); BB.say("Bitwarden didn’t accept this token", true); focusKey("vp-tok"); }
    }, 900);
  };
  const pmConnect = () => {
    const p = S.sidePanel, m = V.pm[p.n];
    if (!isTok(p.n) && !p.f.vaults.length) return;
    Object.assign(m, { state: "connected", vaults: VAULTS.filter((v) => p.f.vaults.includes(v)), bots: order(p.f.bots), was: null });
    const i = pmIdx(p.n), wasManage = p.manage;
    S.sidePanel = null; BB.render(); focusKey("v-pm-" + i);
    wasManage ? BB.say(`${p.n} changes saved`) : BB.toast(`${p.n} connected`);
  };
  const checks = (legend, desc, id, items, sel, attr) => `<fieldset class="v-bots" aria-describedby="${id}-d"><legend class="flabel">${legend}</legend><span class="caption" id="${id}-d">${desc}</span>
    ${items.map(([v, l, off]) => `<label class="check v-bot${off ? " dis" : ""}"><input type="checkbox" ${attr}="${v}" data-key="${id}-${v}" ${sel.includes(v) ? "checked" : ""} ${off ? `disabled aria-describedby="${id}-nc-${v}"` : ""}><span><b>${esc(l)}</b>${off ? `<span class="caption" id="${id}-nc-${v}">No computer</span>` : ""}</span></label>`).join("")}</fieldset>`;
  const botChecks = (f) => checks("Bots that can use it", "Each bot asks you the first time it uses a login.", "vp-bot", BBData.bots.map((b) => [b.id, b.name, NO_COMPUTER.includes(b.id)]), f.bots, "data-vpbot");
  BB.panels.vaultpm = (p) => {
    const n = p.n, short = PM_SHORT[n];
    const cancel = `<button class="btn secondary s" data-act="closepanel" data-key="vp-cancel">Cancel</button>`;
    let body = "", foot = `<span class="spacer"></span>${cancel}`;
    if (["start", "waiting", "denied"].includes(p.step)) {
      body = `<p class="vi-p sec">${n} asks you to approve Bee Bot. Your master password stays in ${n}.</p>`;
      if (p.step === "denied") body += `<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>${n} didn’t approve the connection.</span>
        <div class="ie-acts"><button class="btn secondary s" data-act="vpopen" data-key="vp-again">Try again</button><button class="btn ghost s" data-act="vdetails" data-key="vp-details">Details${icon("Chevron down")}</button></div></div></div>`;
      else body += `<button class="btn secondary s vi-pick" data-act="vpopen" data-key="vp-open">Open ${n}</button>`;
      if (p.step === "waiting") body += `<span class="vp-wait" role="status">${icon("Working", "spin")}${pmWaitLine(n, p.secs)}</span>`;
    } else if (p.step === "choose") {
      const none = !p.f.vaults.length;
      body = `${p.manage ? "" : `<span class="v-pm-st ok vp-ok">${icon("Done")}<span>${n} approved · alex@acme.dev</span></span>`}
        ${checks("Vaults", "Bots can use logins only from the vaults you tick.", "vp-v", VAULTS.map((v) => [v, v]), p.f.vaults, "data-vpvault")}${botChecks(p.f)}`;
      foot = `${none ? '<span class="caption" id="vp-why">Choose at least one vault</span>' : ""}<span class="spacer"></span>${cancel}
        <button class="btn primary s" data-act="vpconnect" data-key="vp-connect" ${none ? 'disabled aria-describedby="vp-why"' : ""}>${p.manage ? "Save changes" : "Connect " + short}</button>`;
    } else if (p.step === "token" || p.step === "checking") {
      const busy = p.step === "checking";
      body = `<p class="vi-p sec">Create a machine account in Bitwarden Secrets Manager, then paste its access token here.</p>
        <div class="field"><label class="flabel" for="vp-tok">Access token</label><span class="vsecret"><input id="vp-tok" data-key="vp-tok" type="${p.show ? "text" : "password"}" class="${p.err ? "err" : ""}" value="${esc(p.f.token)}" autocomplete="off" spellcheck="false" ${p.err ? 'aria-invalid="true" aria-describedby="vp-tok-d"' : ""} ${busy ? "readonly" : ""}>
          <button class="icon-btn s" data-act="vpshow" data-key="vp-show" aria-label="${p.show ? "Hide token" : "Show token"}" aria-pressed="${p.show}">${icon(p.show ? "Hide" : "Show")}</button></span>
          ${p.err ? `<span class="ferr" id="vp-tok-d">${icon("Failed", "ic-12")}Bitwarden didn’t accept this token. Check you copied all of it.</span>` : ""}</div>`;
      foot = `${busy ? '<span class="caption" role="status">Checking the token…</span>' : ""}<span class="spacer"></span>${cancel}
        <button class="btn primary s" data-act="vpcheck" data-key="vp-check" ${busy ? 'disabled aria-busy="true"' : p.f.token ? "" : "disabled"}>${busy ? icon("Working", "spin") : ""}Connect</button>`;
    } else if (p.step === "tokbots") {
      body = botChecks(p.f);
      foot = `<span class="spacer"></span>${cancel}<button class="btn primary s" data-act="vpconnect" data-key="vp-connect">${p.manage ? "Save changes" : "Connect " + short}</button>`;
    }
    return { title: `Connect ${short}`, body, foot };
  };
  const basePanel3 = BB.panel;
  BB.panel = () => { const h = basePanel3(); return S.sidePanel && S.sidePanel.type === "vaultpm" ? h.replace('class="side-panel', 'class="side-panel v-float') : h; };
  const baseClose3 = BB.acts.closepanel;
  BB.acts.closepanel = () => (S.sidePanel && S.sidePanel.type === "vaultpm" ? closePm() : baseClose3());
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || S.overlay || S.menu || !S.sidePanel || S.sidePanel.type !== "vaultpm") return;
    e.preventDefault(); e.stopImmediatePropagation(); closePm();
  }, true);
  BB.afterRender.push(() => {
    const p = S.sidePanel; if (!p || p.type !== "vaultpm") return;
    const tok = document.getElementById("vp-tok");
    if (tok) {
      tok.oninput = () => { p.f.token = tok.value; if (p.err) { p.err = false; pmRender(); return; } const b = document.querySelector('[data-key="vp-check"]'); if (b) b.disabled = !p.f.token; };
      tok.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); checkToken(); } };
    }
    document.querySelectorAll("[data-vpvault]").forEach((c) => (c.onchange = () => { const v = c.dataset.vpvault; p.f.vaults = c.checked ? [...p.f.vaults, v] : p.f.vaults.filter((x) => x !== v); pmRender(); }));
    document.querySelectorAll("[data-vpbot]").forEach((c) => (c.onchange = () => { const v = c.dataset.vpbot; p.f.bots = c.checked ? [...p.f.bots, v] : p.f.bots.filter((x) => x !== v); }));
  });

  /* Disconnect (F13.3 7): Cancel takes focus */
  BB.overlays.vpmdis = () => {
    const n = V.pmDis; if (!n) return "";
    const b = V.pm[n].bots, who = b.length ? esc(andList(b)) : "Bots";
    const what = isTok(n) ? "keys and tokens" : "logins";
    return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s v-dialog" role="alertdialog" aria-modal="true" aria-labelledby="vpd-t" aria-describedby="vpd-d">
      <h2 id="vpd-t">Disconnect ${esc(n)}?</h2><p id="vpd-d">${who} can’t use ${what} from ${esc(n)} until you connect it again. Nothing in ${esc(n)} changes.</p>
      <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="vpd-cancel">Cancel</button><button class="btn danger" data-act="vpmdisgo" data-key="vpd-go">Disconnect</button></div></div>`;
  };
  Object.assign(BB.acts, {
    vpm: (i) => openPm(+i, false),
    vpmmanage: (i) => openPm(+i, true),
    vpopen: askApproval,
    vpcheck: checkToken,
    vpshow: () => { S.sidePanel.show = !S.sidePanel.show; pmRender(); },
    vpconnect: pmConnect,
    vpmunlock: (i) => { const n = PM_KEYS[+i]; V.pm[n].state = "connected"; BB.render(); focusKey("v-pm-" + i); BB.say(`${n} unlocked. Bots can use its logins again.`); },
    vpmdisask: (i) => { S.menu = null; V.pmDis = PM_KEYS[+i]; BB.acts.overlay("vpmdis"); BB._returnKey = "v-pm-more-" + i; focusKey("vpd-cancel"); },
    vpmdisgo: () => {
      const n = V.pmDis; if (!n) return;
      V.pm[n] = pmOff(); V.pmDis = null; S.overlay = null; BB._returnKey = null;
      BB.render(); focusKey("v-pm-" + pmIdx(n)); BB.toast(`${n} disconnected`);
    },
    vpmnext: (v) => { V.pmNext = v; BB.render(); },
    vtoknext: (v) => { V.tokNext = v; BB.render(); },
    vpmproto: (v) => {
      if (!inVault()) baseGo("settings:vault");
      pmStop(); if (S.sidePanel && S.sidePanel.type === "vaultpm") S.sidePanel = null;
      V.pm["1Password"] = v === "off" ? pmOff() : { state: v, vaults: ["Personal", "Work"], bots: ["ada", "max"] };
      BB.render();
    },
  });

  /* ---------- F13.4 A bot uses a saved login (frames F13.4 1 to 9) ----------
     Reached from the Prototype states menu: "Ada asks to use a saved login" puts the Saved login card in Ada's chat
     (and Needs you), "Saved login rejected" puts the hand-off there. Answers go through BB.answer, like every card. */
  REASON.login = "sign in"; REASON.loginfail = "sign in";
  const LOGIN_ID = "ada-login", LFAIL_ID = "ada-lfail";
  const loginItem = () => ({ id: LOGIN_ID, bot: "ada", group: "blocked", type: "login", kind: "Saved login", age: "2m", title: "Ada wants to sign in to github.com",
    site: "github.com", user: "alex@acme.dev", from: "from your Vault", command: "github.com · alex@acme.dev", reason: "To open your pull requests and read the review comments." });
  const lfailItem = () => ({ id: LFAIL_ID, bot: "ada", group: "blocked", type: "loginfail", kind: "Hand-off", age: "1m", title: "Ada needs you to sign in to github.com", site: "github.com",
    step: "github.com didn’t accept the saved login. Sign in on Ada’s computer, or replace the password in Vault and let Ada try again." });
  S.allowedLogins = { ada: [] };
  const isLoginCard = (it) => it && (it.type === "login" || it.type === "loginfail");
  const loginRow = (it) => `<div class="login-row">${icon("API key")}<span>${esc(it.user)} · ${esc(it.from)}</span></div>`;

  // Before M4 builds the chats: swap Ada's waiting item for the one the menu asks for
  BB.onScenario.unshift((key) => {
    if (key && key !== "adaCard") return;
    const want = S.proto.adaCard, i = S.items.findIndex((x) => x.bot === "ada" && x.group === "blocked" && ["ada-cmd", "ada-hand", LOGIN_ID, LFAIL_ID].includes(x.id));
    if (i < 0) { if (key === "adaCard" && (want === "login" || want === "loginfail")) S.items.unshift(want === "login" ? loginItem() : lfailItem()); return; }  // the menu brings the card back after an answer
    if (want === "login") S.items[i] = loginItem();
    else if (want === "loginfail") S.items[i] = lfailItem();
    else if ([LOGIN_ID, LFAIL_ID].includes(S.items[i].id)) S.items[i] = BBData.needsYou().find((x) => x.id === "ada-cmd");
  });
  // After M4: Ada's chat for the two saved login cases (F13.4 1 and 4)
  BB.onScenario.push((key) => {
    if (key && key !== "adaCard") return;
    const it = S.items.find((x) => isLoginCard(x) && x.group === "blocked"); if (!it) return;
    const r = S.runs.ada; if (r) { clearInterval(r.timer); delete S.runs.ada; }
    delete S.ends.ada;
    const you = { t: "you", time: "10:40", text: "Check the review comments on my open pull requests." };
    S.chats.ada = it.type === "login"
      ? [you, { t: "turn", time: "10:40", log: { state: "done", summary: "Worked 9s · 3 steps", steps: [["Thinking", "Thought for 2s", "", "", "2s"], ["Browse", "Opened", "github.com/login", "", "1s"], ["Search", "Found", "a saved login for github.com", "", "1s"]], open: false }, text: "" }, { t: "card", id: it.id }]
      : [you, { t: "turn", time: "10:40", log: { state: "fail", summary: "github.com didn’t accept the saved login", extra: "Waiting on you", open: false,
          steps: [["Browse", "Opened", "github.com/login", "", "1s"], { failed: true, text: "github.com didn’t accept the saved login", raw: "POST https://github.com/session → 200\nform error: \"Incorrect username or password.\"" }] }, text: "" }, { t: "card", id: it.id }];
  });

  /* The Saved login card and the hand-off (F13.4 1, 4) */
  const baseCard = BB.cardHtml;
  BB.cardHtml = (id) => {
    const it = S.items.find((i) => i.id === id && i.group === "blocked");
    if (!isLoginCard(it)) return baseCard(id);
    const nm = name(it.bot), off = S.shell === "error" ? "disabled" : "";
    const offTip = off ? ` data-tip="Can’t answer while Claude is unreachable"` : "";
    let body, actions, hint = "";
    if (it.type === "login") {
      body = `${loginRow(it)}<div class="why"><b>Why:</b>${esc(it.reason)}</div><div class="caption">Bee Bot types the password into the page. ${nm} never sees it.</div><div class="caption">If no one answers in 5 minutes, it’s denied and ${nm} is told.</div>`;
      actions = `<span${offTip}><button class="btn secondary" data-act="answer" data-arg="${it.id}:denied" data-key="deny-${it.id}" ${off}>Deny</button></span><span${offTip}><button class="btn primary" data-act="answer" data-arg="${it.id}:allowed" data-key="allow-${it.id}" ${off}>Allow once</button></span><button class="btn ghost" data-act="answer" data-arg="${it.id}:always" data-key="always-${it.id}" ${off}>Always allow</button>`;
      hint = `<span class="spacer"></span><span class="caption">${BB.keysHtml(["Ctrl", "Enter"])} to allow once</span>`;
    } else {
      body = `<div class="why">${esc(it.step)}</div><div class="caption">${nm} waits until you answer.</div>`;
      actions = `<button class="btn primary" data-act="soon" data-arg="Take control (M6, F6.2)">Take control</button><button class="btn secondary" data-act="answer" data-arg="${it.id}:did" ${off}>I did it</button><button class="btn ghost" data-act="answer" data-arg="${it.id}:not" ${off}>Not done</button><button class="btn ghost" data-act="vreplacefrom" data-key="lf-replace">Replace password in Vault</button>`;
    }
    return `<section class="approval" data-item="${it.id}" aria-label="${esc(nm)} is waiting on you: ${esc(it.title)}"><div class="top">${icon("Waiting")}<span class="title">${esc(it.title)}</span><span class="spacer"></span><span class="caption">asked ${esc(it.age)} ago</span></div>
      ${body}<div class="actions">${actions}${hint}</div></section>`;
  };

  /* Needs you item (F13.4 5): login row, Deny and Allow once inline; Always allow only in the chat (Q16) */
  const baseNeeds = BB.views.needs;
  BB.views.needs = () => baseNeeds().replace(/<article class="ny-item"[^>]*data-item="(ada-login|ada-lfail)"[\s\S]*?<\/article>/, (m, id) => {
    const it = S.items.find((x) => x.id === id); if (!it) return m;
    const off = S.shell === "error", dis = off ? `disabled data-tip="Can’t answer while Claude is unreachable"` : "";
    const acts = it.type === "login"
      ? `<button class="btn secondary" data-act="answer" data-arg="${it.id}:denied" ${dis}>Deny</button><button class="btn primary" data-act="answer" data-arg="${it.id}:allowed" ${dis}>Allow once</button><button class="btn ghost" data-act="go" data-arg="chat:${it.bot}">Open chat</button>`
      : `<button class="btn secondary" data-act="go" data-arg="chat:${it.bot}">Open chat</button>`;
    return `<article class="ny-item" tabindex="0" data-item="${it.id}" data-key="item-${it.id}" aria-labelledby="t-${it.id}">${BB.avatar(it.bot, 32)}<div class="body">
      <div class="l1"><span class="bn">${name(it.bot)}</span><span class="kind">· ${esc(it.kind)}</span><span class="caption">${esc(it.age)}</span></div>
      <div class="ttl" id="t-${it.id}">${esc(it.title)}</div>${it.type === "login" ? loginRow(it) + `<div class="reason">${esc(it.reason)}</div>` : ""}
      <div class="actions">${acts}</div></div></article>`;
  });

  // Keyboard: Ctrl Enter allows once in the chat; D denies and Ctrl Enter allows once on the Needs you item
  BB.keys.push((e, mod) => {
    if (S.shell === "error" || S.overlay || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return false;
    const it = S.items.find((i) => i.id === LOGIN_ID && i.group === "blocked"); if (!it) return false;
    if (S.view.type === "chat" && S.view.id === it.bot && mod && e.key === "Enter") { e.preventDefault(); BB.answer(it.id, "allowed"); return true; }
    const cur = S.view.type === "needs" && e.target.closest && e.target.closest(".ny-item");
    if (!cur || cur.dataset.item !== LOGIN_ID) return false;
    if (!mod && e.key.toLowerCase() === "d") { e.preventDefault(); BB.answer(it.id, "denied"); return true; }
    if (mod && e.key === "Enter") { e.preventDefault(); BB.answer(it.id, "allowed"); return true; }
    return false;
  });

  /* Answers (F13.4 2, 3): M3 writes the marker; the run and the traces are set here */
  BBData.runs.signIn = { steps: [["Browse", "Signed in to", "github.com", "with your saved login", "2s"], ["Browse", "Opened", "github.com/pulls", "", "1s"], ["Read file", "Read", "the review comments on 2 pull requests", "", "3s"]],
    reply: "I read the review comments on your 2 open pull requests. Both ask for small changes in `Footer.tsx`. Want me to make them? (Sample reply in the prototype.)" };
  BBData.runs.signInAgain = { steps: [["Browse", "Opened", "github.com/pulls", "", "1s"], ["Browse", "Signed in to", "github.com", "with your saved login · no approval needed, you always allow this", "2s"], ["Read file", "Read", "the review comments on 2 pull requests", "", "3s"]],
    reply: "The review comments haven’t changed since this morning. (Sample reply in the prototype.)" };
  BBData.runs.signedInByYou = { steps: [["Browse", "Opened", "github.com/pulls", "", "1s"], ["Read file", "Read", "the review comments on 2 pull requests", "", "3s"]],
    reply: "Thanks, I’m signed in now. I read the review comments on your 2 open pull requests. (Sample reply in the prototype.)" };
  const nextRun = {};
  const baseStart = BB.startRun;
  BB.startRun = (id, key, resume) => { if (!resume && nextRun[id]) { key = nextRun[id]; delete nextRun[id]; } return baseStart(id, key, resume); };
  BB.onAnswered.unshift((it, verdict) => {
    if (it.id === LOGIN_ID && (verdict === "allowed" || verdict === "always")) nextRun[it.bot] = "signIn";
    if (it.id === LFAIL_ID && verdict === "did") nextRun[it.bot] = "signedInByYou";
  });
  BB.onAnswered.push((it, verdict) => {
    if (it.id === LOGIN_ID) {
      if (verdict === "always") {
        const a = S.allowed[it.bot]; if (a && a[0] && a[0].cmd === it.command) a.shift();   // M3 adds it as a command: it belongs to Saved logins
        (S.allowedLogins[it.bot] = S.allowedLogins[it.bot] || []).unshift({ site: it.site, user: it.user, when: `Allowed today at ${BB.now()} by You` });
      }
      if (verdict === "allowed" || verdict === "always") { const l = V.logins.find((x) => x.site === it.site); if (l) l.last = `Last used by ${name(it.bot)} · just now`; }
      if (verdict === "denied" || verdict === "expired") (S.chats[it.bot] = S.chats[it.bot] || []).push({ t: "turn", time: BB.now(), log: null, text: "OK, I won’t use the saved login. Sign in to github.com on my computer if you want me to read the review comments. (Sample reply in the prototype.)" });
    }
    if (it.id === LFAIL_ID && verdict === "not") (S.chats[it.bot] = S.chats[it.bot] || []).push({ t: "turn", time: BB.now(), log: null, text: "OK, I’ll leave the review comments for now. (Sample reply in the prototype.)" });
  });

  /* Always allowed panel (F13.4 7): Commands and Saved logins groups */
  const baseAllowed = BB.panels.allowed;
  BB.panels.allowed = (p) => {
    const logins = S.allowedLogins[p.bot] || [];
    if (!logins.length) return baseAllowed(p);
    const nm = name(p.bot), cmds = S.allowed[p.bot] || [];
    const body = `<p class="sub">${esc(nm)} uses these without asking you. Other bots still ask.</p>
      ${cmds.length ? `<h3 class="al-group">Commands</h3>` + cmds.map((a, i) => `<div class="allowed-row"><div class="tx"><code class="cmd">${esc(a.cmd)}</code><span class="caption">${esc(a.when)}</span></div><button class="btn secondary" data-act="revoke" data-arg="${i}" aria-label="Revoke ${esc(a.cmd)}">Revoke</button></div>`).join("") : ""}
      <h3 class="al-group">Saved logins</h3>${logins.map((a, i) => `<div class="allowed-row"><div class="tx"><span>${esc(a.site)} · ${esc(a.user)}</span><span class="caption">${esc(a.when)}</span></div><button class="btn secondary" data-act="revokelogin" data-arg="${i}" data-key="al-login-${i}" aria-label="Revoke ${esc(a.site)}">Revoke</button></div>`).join("")}`;
    return { title: "Always allowed", bot: nm, body };
  };

  /* Bot edit form (F13.4 8): Saved logins row under Sites; hidden for an Off bot (principle 12) */
  BB.vaultBotRow = (id, where) => {
    if (where === "off") return "";
    const nm = name(id), ls = V.logins.filter((l) => l.bots.includes(id)).map((l) => l.site);
    return `<h3 class="sp-sec">Saved logins</h3><div class="vb-row">${ls.length
      ? `<p class="vb-tx">${esc(nm)} can use ${ls.length} saved ${ls.length === 1 ? "login" : "logins"}: ${esc(ls.join(", "))}</p><button class="btn secondary s" data-act="vmanagevault" data-key="bp-vault">Manage in Vault</button>`
      : `<p class="vb-tx">${esc(nm)} can’t use any saved logins yet</p><button class="btn secondary s" data-act="vmanagevault" data-key="bp-vault">Choose in Vault</button>`}</div>`;
  };

  Object.assign(BB.acts, {
    revokelogin: (i) => { const id = S.sidePanel.bot, a = S.allowedLogins[id].splice(+i, 1)[0]; BB.toast(`Revoked · ${name(id)} will ask before signing in to ${a.site}`); BB.render(); },
    vmanagevault: () => { S.sidePanel = null; BB.acts.go("settings:vault"); },
    vreplacefrom: () => {
      BB.acts.go("settings:vault");
      setTimeout(() => { if (!find("github")) return; BB.acts.vedit("github"); BB.acts.vlreplace(); }, 700);
    },
    vsigninagain: () => {
      if (!(S.allowedLogins.ada || []).length) { BB.toast("Choose Always allow on Ada’s saved login card first (prototype)"); return; }
      if (S.runs.ada) { BB.toast("Ada is already working (prototype)"); return; }
      BB.acts.go("chat:ada"); (S.chats.ada = S.chats.ada || []).push({ t: "you", time: BB.now(), text: "Check the review comments again." });
      nextRun.ada = "signInAgain"; BB.startRun("ada", "generic");
      const l = V.logins.find((x) => x.site === "github.com"); if (l) l.last = "Last used by Ada · just now";
      BB.render();
    },
  });

  /* ---------- prototype-only states ---------- */
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (v, label) => `<button data-act="vproto" data-arg="${v}" aria-pressed="${V.proto === v}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Vault (opens Settings › Vault)</span>
      ${b("normal", "4 saved logins")}${b("loading", "Loading")}${b("empty", "Nothing saved yet")}${b("error", "Can’t open the Vault")}
      <span class="caption">Import: the file Choose file… picks</span>
      ${[["ok", "passwords.csv · 42 logins"], ["empty", "passwords.csv · no logins"], ["bad", "notes.txt · can’t read"]].map(([v, l]) => `<button data-act="vnextfile" data-arg="${v}" aria-pressed="${V.nextFile === v}">${l}</button>`).join("")}
      <span class="caption">Saved login (F13.4)</span><button data-act="protoset" data-arg="adaCard:login" aria-pressed="${S.proto.adaCard === "login"}">Ada asks to use a saved login</button><button data-act="protoset" data-arg="adaCard:loginfail" aria-pressed="${S.proto.adaCard === "loginfail"}">The saved login is rejected</button><button data-act="vsigninagain" aria-pressed="false">Ada signs in again (always allowed)</button>
      <span class="caption">Password managers: what 1Password or Bitwarden does</span>${[["approve", "Approves"], ["deny", "Doesn’t approve"]].map(([v, l]) => `<button data-act="vpmnext" data-arg="${v}" aria-pressed="${V.pmNext === v}">${l}</button>`).join("")}
      <span class="caption">Secrets Manager: the pasted token</span>${[["ok", "Accepted"], ["bad", "Rejected"]].map(([v, l]) => `<button data-act="vtoknext" data-arg="${v}" aria-pressed="${V.tokNext === v}">${l}</button>`).join("")}
      <span class="caption">1Password row</span>${[["off", "Not connected"], ["connected", "Connected"], ["locked", "Locked"]].map(([v, l]) => `<button data-act="vpmproto" data-arg="${v}" aria-pressed="${V.pm["1Password"].state === v}">${l}</button>`).join("")}`);
  };
})();
