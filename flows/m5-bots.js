// M5 Bots: F5.1 create a bot, F5.2 edit a bot, F5.3 pause, resume, stop all.
// Q2 (owner): logins are Claude subscription, Codex subscription, API key; only connected ones can be picked.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  const FOLDERS = ["None", "~/projects/site", "~/projects/blog"];
  const WHERE = [
    ["private", "Private desktop", "A desktop of its own, apart from your computer.", "Private desktop", true],
    ["browser", "Browser", "Only a browser, apart from your computer.", "Browse", true],
    ["thispc", "This PC", "Uses your own screen, files and apps. You agree first.", "This PC", false],
    ["off", "Off", "No computer. The bot only chats and edits files in its folder.", "Power off", false],
  ];

  /* ---------- open the panel ---------- */
  const blank = () => ({ avatar: Math.floor(Math.random() * BBData.avatarSet.length), name: "", pers: "", model: "Sonnet 5.5", login: "Claude subscription", where: S.proto.computers ? "private" : "off", consent: false, box: false, sites: "any", siteList: "", folder: "None" });
  BB.acts.newbot = () => {
    if (S.view.type !== "chat" && BBData.bots.length) S.view = { type: "chat", id: BBData.bots[0].id };
    S.menu = null; S.sidePanel = { type: "bot", mode: "new", f: blank(), more: false, errors: {} }; BB.render(); const n = document.getElementById("bp-name"); n && n.focus();
  };
  const openEdit = () => {
    const id = S.view.id, b = BB.bot(id);
    const f = { ...blank(), avatar: Math.max(0, BBData.avatarSet.indexOf(BB.avatarFile(id))), name: b.name, pers: b.pers || "Careful and brief. Checks with me before big changes.", folder: "~/projects/site", where: "private" };
    S.menu = null; S.sidePanel = { type: "bot", mode: "edit", bot: id, f, orig: JSON.stringify(f), more: true, errors: {} }; BB.render();
  };

  /* ---------- panel body ---------- */
  const sel = (id, label, value, opts, helper) => `<label class="field"><span class="flabel">${label}</span><span class="select"><select id="${id}" data-key="${id}">${opts.map((o) => { const [v, dis] = Array.isArray(o) ? o : [o, false]; return `<option ${v === value ? "selected" : ""} ${dis ? "disabled" : ""}>${esc(v)}</option>`; }).join("")}</select>${icon("Chevron down")}</span>${helper ? `<span class="caption">${helper}</span>` : ""}</label>`;
  BB.panels.bot = (p) => {
    const f = p.f, e = p.errors, isNew = p.mode === "new", nm = f.name.trim() || "the bot";
    let body = `<div class="bp-avatar"><span class="avatar av-64" style="background-image:url('avatars/${BBData.avatarSet[f.avatar]}.png')" aria-hidden="true"></span>
      <button class="icon-btn outline" data-act="shuffle" aria-label="Shuffle avatar" data-tip="Shuffle" data-key="shuffle">${icon("Shuffle")}</button><span class="caption">Shuffle picks a new look.</span></div>
      <label class="field"><span class="flabel">Name</span><input id="bp-name" data-key="bp-name" class="${e.name ? "err" : ""}" value="${esc(f.name)}" placeholder="For example, Nova" autocomplete="off" aria-invalid="${!!e.name}" ${e.name ? 'aria-describedby="bp-name-err"' : ""}>${e.name ? `<span class="ferr" id="bp-name-err">${icon("Failed", "ic-12")}${esc(e.name)}</span>` : ""}</label>
      <label class="field"><span class="flabel">Personality</span><textarea id="bp-pers" data-key="bp-pers" rows="3" placeholder="For example, careful and brief. Checks with me before big changes.">${esc(f.pers)}</textarea><span class="caption">How the bot works and talks. You can change it later.</span></label>`;
    if (!p.more) {
      const rows = [["Model", f.model], ["Login", f.login], ["Where it works", WHERE.find((w) => w[0] === f.where)[1]], ["Run in a box", f.box ? "On" : "Off"], ["Sites it can reach", f.sites === "any" ? "Any site" : "Only these sites"], ["Folder", f.folder]];
      body += `<h3 class="sp-sec">More options</h3>` + rows.map(([l, v]) => `<button class="sum-row" data-act="bpmore">${l}<span class="spacer"></span><span class="caption">${esc(v)}</span>${icon("Chevron right")}</button>`).join("");
    } else {
      body += `<h3 class="sp-sec">Model and login</h3>${sel("bp-model", "Model", f.model, BBData.models.map((m) => m.name))}
        ${sel("bp-login", "Login", f.login, ["Claude subscription", ["Codex subscription · Connect in Usage", true], ["API key · Connect in Usage", true]], "Codex subscription and API keys appear here once you connect them in Usage.")}
        <h3 class="sp-sec">Where it works</h3>
        ${S.proto.computers ? "" : `<div class="banner-inline">${icon("Info")}<span><b>Computers aren’t set up yet</b> Private desktop and Browser need them first.</span><span class="spacer"></span><button class="btn secondary" data-act="soon" data-arg="Set up computers (M6, F6.3)">Set up computers</button></div>`}
        <div class="rcards" role="radiogroup" aria-label="Where it works">${WHERE.map(([v, l, d, ic, needs]) => { const dis = needs && !S.proto.computers; return `<button class="rcard" role="radio" aria-checked="${f.where === v}" data-act="bpwhere" data-arg="${v}" ${dis ? "disabled" : ""}><span class="rdot"></span>${icon(ic)}<span class="tx"><b>${l}</b><span class="caption">${f.name.trim() ? d.replace("The bot", esc(f.name.trim())) : d}</span>${v === "private" ? '<span class="badge brand">Recommended</span>' : ""}</span></button>`; }).join("")}</div>
        ${f.where === "thispc" ? `<label class="check"><input type="checkbox" id="bp-consent" data-key="bp-consent" ${f.consent ? "checked" : ""}><span><b>I understand ${esc(nm)} can see and use my screen, files and apps while it works.</b><span class="caption">Create bot stays off until you agree.</span></span></label>` : ""}
        ${!isNew && BB.loginRow ? BB.loginRow(p.bot) : ""}
        <div class="set-row"><div class="tx"><b id="lb-box">Run in a box</b><span class="caption">${esc(nm)} keeps working on a schedule or while you’re away. Uses your API key.</span></div><button class="toggle" role="switch" aria-checked="${f.box}" aria-labelledby="lb-box" data-act="bpbox"></button></div>
        <h3 class="sp-sec">Sites it can reach</h3>
        <div class="radios" role="radiogroup" aria-label="Sites it can reach"><button class="radio" role="radio" aria-checked="${f.sites === "any"}" data-act="bpsites" data-arg="any"><span class="rdot"></span>Any site</button><button class="radio" role="radio" aria-checked="${f.sites === "only"}" data-act="bpsites" data-arg="only"><span class="rdot"></span>Only these sites</button></div>
        ${f.sites === "only" ? `<label class="field"><span class="sr-only">Sites</span><input id="bp-sitelist" data-key="bp-sitelist" class="${e.sites ? "err" : ""}" value="${esc(f.siteList)}" placeholder="example.com, docs.example.com">${e.sites ? `<span class="ferr">${icon("Failed", "ic-12")}${esc(e.sites)}</span>` : '<span class="caption">Separate sites with commas.</span>'}</label>` : ""}
        ${sel("bp-folder", "Folder", f.folder, FOLDERS, `${esc(f.name.trim() || "The bot")} can read and change files only in this folder.`)}${!isNew && BB.vaultBotRow ? BB.vaultBotRow(p.bot, f.where) : ""}
        ${!isNew && p.orig && JSON.parse(p.orig).folder !== f.folder ? `<div class="banner-inline">${icon("Info")}<span><b>${esc(nm)} starts fresh in the new folder</b> Folder access you allowed before is reset, and ${esc(nm)} asks again.</span></div>` : ""}`;
    }
    const blocked = f.where === "thispc" && !f.consent;
    const dirty = !isNew && p.orig !== JSON.stringify(f);
    const foot = isNew
      ? `<span class="spacer"></span><button class="btn secondary" data-act="closepanel">Cancel</button><button class="btn primary" data-act="bpcreate" data-key="bp-create" ${blocked || p.creating ? "disabled" : ""}>${p.creating ? icon("Working", "spin") : ""}Create bot</button>`
      : `${dirty ? '<span class="caption">Unsaved changes</span>' : ""}<span class="spacer"></span><button class="btn secondary" data-act="closepanel">Cancel</button><button class="btn primary" data-act="bpsave" ${blocked ? "disabled" : ""}>Save</button>`;
    return { title: isNew ? "New bot" : "Edit bot", bot: isNew ? "" : name(p.bot), body, foot, wide: true };
  };
  const P = () => S.sidePanel;
  Object.assign(BB.acts, {
    shuffle: () => { const f = P().f; let n; do { n = Math.floor(Math.random() * BBData.avatarSet.length); } while (n === f.avatar); f.avatar = n; BB.render(); },
    bpmore: () => { P().more = true; BB.render(); },
    bpwhere: (v) => { P().f.where = v; if (v !== "thispc") P().f.consent = false; BB.render(); },
    bpbox: () => { P().f.box = !P().f.box; BB.render(); },
    bpsites: (v) => { P().f.sites = v; BB.render(); },
    bpcreate: () => {
      const p = P(); if (!validate(p)) return;
      p.creating = true; BB.render();
      setTimeout(() => {
        const f = p.f, nm = f.name.trim(), id = nm.toLowerCase().replace(/[^a-z0-9]/g, "") + "-" + Date.now() % 10000;
        BBData.bots.push({ id, name: nm, pers: f.pers, where: f.where }); BBData.avatars[id] = BBData.avatarSet[f.avatar]; S.chats[id] = [];
        S.prefs[id] = { model: f.model, effort: "Default", mode: "Build", perm: "Supervised" };
        S.sidePanel = null; S.view = { type: "chat", id }; BB.render(); BB.toast(`${nm} is ready`);
        const m = document.getElementById("msg"); m && m.focus();
      }, 700);
    },
    bpsave: () => {
      const p = P(); if (!validate(p)) return;
      const b = BB.bot(p.bot); b.name = p.f.name.trim(); b.pers = p.f.pers; BBData.avatars[p.bot] = BBData.avatarSet[p.f.avatar];
      S.sidePanel = null; BB.render(); BB.toast(`${b.name} saved`);
    },
  });
  function validate(p) {
    const f = p.f, nm = f.name.trim(); p.errors = {};
    if (!nm) p.errors.name = "Give your bot a name.";
    else if (BBData.bots.some((b) => b.id !== p.bot && b.name.toLowerCase() === nm.toLowerCase())) p.errors.name = `You already have a bot called ${BBData.bots.find((b) => b.name.toLowerCase() === nm.toLowerCase()).name}. Pick another name.`;
    if (f.sites === "only") { const bad = f.siteList.split(",").map((s) => s.trim()).filter(Boolean).find((s) => !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(s)); if (bad || !f.siteList.trim()) { p.errors.sites = "That isn’t a web address. Try example.com."; p.more = true; } }
    if (Object.keys(p.errors).length) { BB.render(); const el = document.querySelector(p.errors.name ? "#bp-name" : "#bp-sitelist"); el && el.focus(); BB.say(p.errors.name || p.errors.sites, true); return false; }
    return true;
  }
  // inputs update state without a re-render (keeps the caret); selects and the checkbox re-render
  BB.afterRender.push(() => {
    const p = S.sidePanel; if (!p || p.type !== "bot") return;
    const bind = (id, k, rerender) => { const el = document.getElementById(id); if (!el) return; el[rerender ? "onchange" : "oninput"] = () => { p.f[k] = el.type === "checkbox" ? el.checked : el.value; if (k === "name" && p.errors.name) { delete p.errors.name; } if (rerender || (p.mode === "edit")) BB.render(); }; };
    bind("bp-name", "name"); bind("bp-pers", "pers"); bind("bp-sitelist", "siteList"); bind("bp-model", "model", true); bind("bp-login", "login", true); bind("bp-folder", "folder", true); bind("bp-consent", "consent", true);
  });

  /* ---------- ⋯ bot menu (F5.3) ---------- */
  BB.botMenuButton = (id) => {
    const nm = esc(name(id)), paused = !!S.paused[id];
    const mi = (act, arg, ic, label, extra = "", danger = false) => `<button class="menu-item${danger ? " danger" : ""}" role="menuitem" data-act="${act}" data-arg="${arg}">${icon(ic)}<span class="tx"><span>${label}</span></span>${extra}</button>`;
    const menu = S.menu === "bot" ? `<div class="menu-pop right" role="menu" aria-label="${nm} menu">
      ${mi("mempanel", id, "Memory", "Memory", BB.memReviewCount && BB.memReviewCount(id) ? `<span class="count">${BB.memReviewCount(id)}</span>` : "")}${mi("routpanel", id, "Routine", "Routines")}${mi("editbot", "", "Edit file", "Edit bot")}
      ${mi("pausebot", "", paused ? "Run now" : "Pause", paused ? `Resume ${nm}` : `Pause ${nm}`, BB.keysHtml(["Ctrl", "Shift", "P"]))}<div class="menu-sep"></div>${mi("stopall", "", "Stop", "Stop all", "", true)}</div>` : "";
    return `<span class="bot-menu-wrap"><button class="icon-btn" data-act="menu" data-arg="bot" aria-label="More" aria-haspopup="true" aria-expanded="${S.menu === "bot"}" data-tip="More" data-tip-pos="below" data-key="more">${icon("More")}</button>${menu}</span>`;
  };
  const togglePause = (id) => {
    if (S.paused[id]) { delete S.paused[id]; BB.say(`${name(id)} resumed`); }
    else { if (S.runs[id]) BB.stopRun(id); S.paused[id] = true; BB.say(`${name(id)} is paused`); }
    S.menu = null; BB.render();
  };
  Object.assign(BB.acts, {
    editbot: openEdit,
    pausebot: () => togglePause(S.view.id),
    resume: () => togglePause(S.view.id),
    stopall: () => { S.menu = null; BB.acts.overlay("stopall"); const c = document.querySelector('[data-key="sa-cancel"]'); c && c.focus(); },
    stopallgo: () => { const ids = Object.keys(S.runs); ids.forEach((id) => BB.stopRun(id)); S.overlay = null; BB.render(); BB.toast(ids.length ? `${ids.map(name).join(" and ")} interrupted` : "Nothing was working"); },
  });
  BB.overlays.stopall = () => {
    const ids = Object.keys(S.runs), names = ids.map(name);
    const line = ids.length ? `${names.join(ids.length > 2 ? ", " : " and ")} lose${ids.length === 1 ? "s" : ""} the work in progress. This can’t be undone.` : "No bot is working right now.";
    return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s" role="alertdialog" aria-modal="true" aria-labelledby="sa-t" aria-describedby="sa-d">
      <div class="dialog-head"><h2 id="sa-t">Stop all runs?</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close">${icon("Close")}</button></div>
      <p id="sa-d" style="margin:0 0 12px">${esc(line)}</p>
      ${ids.map((id) => `<div class="sa-row"><b>${esc(name(id))}</b>${BB.statusLine({ status: "working" })}</div>`).join("")}
      <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="sa-cancel">Cancel</button><button class="btn danger" data-act="stopallgo" ${ids.length ? "" : "disabled"}>Stop all</button></div></div>`;
  };
  BB.keys.push((e, mod) => {
    if (mod && e.shiftKey && e.key.toLowerCase() === "p" && S.view.type === "chat" && BB.bot(S.view.id)) { e.preventDefault(); togglePause(S.view.id); return true; }
    return false;
  });
})();
