// M7 Bot panels: F7.1 review memory, F7.2 schedule a routine, F7.3 log in a boxed bot.
// Q25 (owner): Forget is final, so it asks first. Q26 (owner): Run now exists. Q13: routines run even while Bee Bot is closed.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  let uid = 100; const nid = () => "m" + uid++;

  /* ---------- data ---------- */
  const seed = () => {
    S.mem = { ada: {
      review: [{ id: "rv1", fact: "The footer links are tested with vitest.", type: "Project", src: "Footer tests", time: "12m ago" },
        { id: "rv2", fact: "The site repo deploys from the main branch, every weekday at 18:00.", type: "Project", src: "Deploy setup", time: "Tue 10:42" }],
      active: [{ id: "a1", fact: "Writes changelog entries in one line, past tense.", type: "Preference", src: "Release v2.3", time: "Oct 28" },
        { id: "a2", fact: "Sam reviews design changes before they ship.", type: "Person", src: "Onboarding", time: "Oct 21" },
        { id: "a3", fact: "Prefers small pull requests, one change each.", type: "Preference", src: "Footer tests", time: "Mon 16:10" },
        { id: "a4", fact: "Uses pnpm, not npm, in the site repo.", type: "Project", src: "Footer tests", time: "Mon 16:12" }] } };
    S.routines = { ada: [
      { id: "r1", name: "Morning PR review", prompt: "Review open pull requests on the site repo. Comment on anything risky, but don’t merge.", repeats: "Every weekday", time: "09:00", skip: true, on: true,
        next: "Next: tomorrow 09:00 · in about 16 hours", last: ["Done", "Last: today 09:00 · ran for 2m"],
        history: [["Ran", "Today 09:00", "Opened 2 pull requests", "2m"], ["Skipped", "Yesterday 09:00", "Skipped: the computer was asleep (Skip if late is on)", ""], ["Failed", "Mon 09:00", "Failed: the tests broke", ""], ["Ran", "Fri 09:00", "Opened 1 pull request", "3m"]] },
      { id: "r2", name: "Dependency check", prompt: "Check for outdated packages and open one pull request with safe updates.", repeats: "Every day", time: "17:00", skip: true, on: true,
        next: "Next: today 17:00 · in about 6 hours", last: ["Done", "Last: yesterday 17:00 · ran for 4m"], history: [["Ran", "Yesterday 17:00", "No updates needed", "4m"]] },
      { id: "r3", name: "Weekly report", prompt: "Write a short report of what changed on the site this week.", repeats: "Every Friday", time: "16:00", skip: false, on: false,
        next: "", last: ["Failed", "Failed Fri 16:00 · the report folder was missing"], history: [["Failed", "Fri 16:00", "Failed: the report folder was missing", ""]] }] };
    S.login = {}; S.rrun = {};
  };
  seed(); BB.onScenario.push((key) => { if (!key) seed(); });
  const mem = (id) => (S.mem[id] = S.mem[id] || { review: [], active: [] });
  const rts = (id) => (S.routines[id] = S.routines[id] || []);
  BB.memReviewCount = (id) => mem(id).review.length;
  const syncNeedsYou = (id) => { if (!mem(id).review.length) S.items = S.items.filter((i) => !(i.bot === id && i.kind === "Memory")); };

  const open = (type, bot, extra = {}) => { if (S.view.type !== "chat" || S.view.id !== bot) { S.view = { type: "chat", id: bot }; (S.read = S.read || {})[bot] = true; } S.menu = null; S.sidePanel = { type, bot, ...extra }; BB.render(); const c = document.querySelector('[data-key="panel-close"]'); c && c.focus(); };
  Object.assign(BB.acts, {
    mempanel: (bot) => open("memory", bot || S.view.id, { tab: mem(bot || S.view.id).review.length ? "Review" : "Active" }),
    routpanel: (bot) => open("routines", bot || S.view.id, { view: "list" }),
    loginpanel: (bot) => open("login", bot || S.view.id),
  });
  const typeBadge = (t) => t ? `<span class="badge">${esc(t)}</span>` : "";
  const src = (m) => m.src ? `<span class="caption">From <button class="link" data-act="go" data-arg="chat:${S.sidePanel.bot}">${esc(m.src)}</button> · ${esc(m.time)}</span>` : `<span class="caption">Added by You · ${esc(m.time)}</span>`;
  const editor = (val, saveAct, arg, label) => `<label class="field"><span class="flabel">${label}</span><textarea id="mem-edit" data-key="mem-edit" rows="3">${esc(val)}</textarea></label>
    <div class="actions"><button class="btn primary s" data-act="${saveAct}" data-arg="${arg}">Save</button><button class="btn ghost s" data-act="memcancel">Cancel</button><span class="caption">${BB.keysHtml(["Ctrl", "Enter"])} saves · ${BB.keysHtml(["Esc"])} cancels</span></div>`;

  /* ---------- F7.1 Memory ---------- */
  BB.panels.memory = (p) => {
    const m = mem(p.bot), nm = esc(name(p.bot));
    const tabs = `<div class="tabs" role="tablist">${["Review", "Active"].map((t) => { const n = t === "Review" ? m.review.length : m.active.length; return `<button role="tab" aria-selected="${p.tab === t}" data-act="memtab" data-arg="${t}">${t}${n ? `<span class="count">${n}</span>` : ""}</button>`; }).join("")}</div>`;
    let body = tabs;
    if (p.tab === "Review") {
      body += m.review.length ? `<p class="sub">${nm} wants to remember these. Nothing is kept until you say so.</p>` + m.review.map((x) => p.editing === x.id
        ? `<div class="mem-item">${editor(x.fact, "memsavereview", x.id, "Edit before keeping")}</div>`
        : `<div class="mem-item"><span>${esc(x.fact)}</span><span class="mem-src">${typeBadge(x.type)}${src(x)}</span><div class="actions"><button class="btn secondary s" data-act="memkeep" data-arg="${x.id}">Keep</button><button class="btn ghost s" data-act="memdrop" data-arg="${x.id}">Don’t keep</button><button class="btn ghost s" data-act="memedit" data-arg="${x.id}">Edit</button></div></div>`).join("")
        : `<div class="empty"><span class="ring">${icon("Memory", "ic-20")}</span><h2 class="h-s">Nothing to review</h2><p>When ${nm} wants to remember something, it shows up here for you to keep or not.</p></div>`;
    } else {
      const add = p.editing === "new" ? `<div class="mem-item">${editor("", "memsavenew", "", "Add memory")}</div>` : `<div><button class="btn ghost s" data-act="memedit" data-arg="new">${icon("Add")}Add memory</button></div>`;
      body += m.active.length || p.editing === "new" ? add + m.active.map((x) => p.editing === x.id
        ? `<div class="mem-item">${editor(x.fact, "memsave", x.id, "Correct memory")}<span class="mem-src">${typeBadge(x.type)}${src(x)}</span></div>`
        : `<div class="mem-item"><div class="mem-top"><span>${esc(x.fact)}</span><span class="bot-menu-wrap"><button class="icon-btn s" data-act="menu" data-arg="mem-${x.id}" aria-label="Options for this memory">${icon("More")}</button>${S.menu === "mem-" + x.id ? `<div class="menu-pop right" role="menu"><button class="menu-item" data-act="memedit" data-arg="${x.id}">${icon("Edit file")}<span class="tx">Correct</span></button><div class="menu-sep"></div><button class="menu-item danger" data-act="memforget" data-arg="${x.id}">${icon("Delete")}<span class="tx">Forget</span></button></div>` : ""}</span></div><span class="mem-src">${typeBadge(x.type)}${src(x)}</span></div>`).join("")
        : `<div class="empty"><span class="ring">${icon("Memory", "ic-20")}</span><h2 class="h-s">${nm} doesn’t remember anything yet</h2><p>Things ${nm} learns show up in Review first. You can also add one yourself.</p><button class="btn primary" data-act="memedit" data-arg="new">Add memory</button></div>`;
    }
    return { title: "Memory", bot: name(p.bot), body };
  };
  const P = () => S.sidePanel;
  const after = (fn) => { fn(); BB.render(); const t = document.getElementById("mem-edit"); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } };
  Object.assign(BB.acts, {
    memtab: (t) => { P().tab = t; P().editing = null; BB.render(); },
    memkeep: (id) => { const m = mem(P().bot), i = m.review.findIndex((x) => x.id === id); const [x] = m.review.splice(i, 1); m.active.unshift(x); syncNeedsYou(P().bot); BB.toast(`Kept · ${name(P().bot)}`); BB.render(); },
    memdrop: (id) => { const m = mem(P().bot); m.review = m.review.filter((x) => x.id !== id); syncNeedsYou(P().bot); BB.toast(`Not kept · ${name(P().bot)}`); BB.render(); },
    memedit: (id) => after(() => { S.menu = null; P().editing = id; }),
    memcancel: () => { P().editing = null; BB.render(); },
    memsave: (id) => { const v = document.getElementById("mem-edit").value.trim(); if (!v) return; mem(P().bot).active.find((x) => x.id === id).fact = v; P().editing = null; BB.toast("Memory corrected"); BB.render(); },
    memsavereview: (id) => { const m = mem(P().bot), x = m.review.find((y) => y.id === id); x.fact = document.getElementById("mem-edit").value.trim() || x.fact; P().editing = null; BB.acts.memkeep(id); },
    memsavenew: () => { const v = document.getElementById("mem-edit").value.trim(); if (!v) { BB.toast("Write the memory first"); return; } mem(P().bot).active.unshift({ id: nid(), fact: v, type: "", src: "", time: BB.now() }); P().editing = null; BB.toast(`${name(P().bot)} will remember it`); BB.render(); },
    memforget: (id) => { S.menu = null; S.forgetId = id; BB.acts.overlay("forget"); const c = document.querySelector('[data-key="fg-cancel"]'); c && c.focus(); },
    memforgetgo: () => { const m = mem(S.sidePanel.bot); m.active = m.active.filter((x) => x.id !== S.forgetId); S.overlay = null; BB.render(); BB.toast("Forgotten"); },
  });
  BB.overlays.forget = () => `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s" role="alertdialog" aria-modal="true" aria-labelledby="fg-t" aria-describedby="fg-d">
    <div class="dialog-head"><h2 id="fg-t">Forget this memory?</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close">${icon("Close")}</button></div>
    <p id="fg-d" style="margin:0">${esc(name(S.sidePanel ? S.sidePanel.bot : "ada"))} won’t remember it in new chats. You can’t undo this, but you can add it again by hand.</p>
    <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="fg-cancel">Cancel</button><button class="btn danger" data-act="memforgetgo">Forget</button></div></div>`;
  BB.keys.push((e, mod) => {
    const t = document.getElementById("mem-edit"); if (!t || e.target !== t) return false;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); BB.acts.memcancel(); return true; }
    if (mod && e.key === "Enter") { e.preventDefault(); const b = document.querySelector('.mem-item [data-act^="memsave"]'); b && b.click(); return true; }
    return false;
  });

  /* ---------- F7.2 Routines ---------- */
  const fmtT = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  const lastIcon = { Done: "Done", Skipped: "Paused", Failed: "Failed", Ran: "Done" };
  const card = (r, bot) => {
    const running = S.rrun[bot] === r.name;
    const nm = esc(name(bot));
    return `<div class="rcard-routine${r.on ? "" : " off"}"><div class="rt-top"><b>${esc(r.name)}</b>${running ? `<span class="status working">${icon("Working", "ic-12 spin")}<span class="word">Working</span><span>· <span data-rrun>${fmtT(r.runT || 0)}</span></span></span>` : ""}<span class="spacer"></span>
      <button class="toggle" role="switch" aria-checked="${r.on}" aria-label="Run ${esc(r.name)} on schedule" data-act="rttoggle" data-arg="${r.id}"></button></div>
      <span class="rt-sched">${esc(r.repeats)} at ${esc(r.time)}</span>
      <span class="caption">${r.on ? esc(r.next) : "Off · won’t run until you turn it on"}</span>
      <span class="rt-last">${icon(lastIcon[r.last[0]] || "Done", "ic-12")}<span class="caption">${esc(r.last[1])}</span>${r.last[0] === "Failed" ? `<button class="link caption" data-act="rthistory" data-arg="${r.id}">Details</button>` : ""}</span>
      <div class="actions">${running ? `<button class="btn ghost s" data-act="rtstop" data-arg="${r.id}" aria-label="Stop this run">${icon("Stop")}Stop</button>` : `<button class="btn ghost s" data-act="rtrun" data-arg="${r.id}" aria-label="Run ${esc(r.name)} now" ${S.rrun[bot] ? "disabled" : ""}>${icon("Run now")}Run now</button>`}<span class="spacer"></span>
      <span class="bot-menu-wrap"><button class="icon-btn s" data-act="menu" data-arg="rt-${r.id}" aria-label="Options for ${esc(r.name)}">${icon("More")}</button>${S.menu === "rt-" + r.id ? `<div class="menu-pop right" role="menu"><button class="menu-item" data-act="rtedit" data-arg="${r.id}">${icon("Edit file")}<span class="tx">Edit</span></button><button class="menu-item" data-act="rthistory" data-arg="${r.id}">${icon("History")}<span class="tx">History</span></button><div class="menu-sep"></div><button class="menu-item danger" data-act="rtdelete" data-arg="${r.id}">${icon("Delete")}<span class="tx">Delete routine</span></button></div>` : ""}</span></div></div>`;
  };
  const REPEATS = ["Every day", "Every weekday", "Every Monday", "Every Friday"];
  const nextFor = (rep, time) => `Next: ${rep === "Every day" || rep === "Every weekday" ? "tomorrow" : rep.replace("Every ", "")} ${time}`;
  BB.panels.routines = (p) => {
    const nm = esc(name(p.bot)), list = rts(p.bot);
    if (p.view === "history") {
      const r = list.find((x) => x.id === p.rid);
      return { title: r.name, bot: `${name(p.bot)} · Routine history`, body: `<div><button class="btn ghost s" data-act="rtlist">${icon("Back")}Routines</button></div><span class="caption">${esc(r.repeats)} at ${esc(r.time)}${r.skip ? " · Skip if late is on" : ""}</span>
        <ul class="hist">${r.history.map(([res, t, out, d]) => `<li class="hist-row ${res.toLowerCase()}">${icon(lastIcon[res])}<div class="tx"><span>${esc(t)}</span><span class="caption">${esc(out)}</span></div>${res === "Failed" ? `<button class="link caption" data-act="auditbot" data-arg="${S.sidePanel ? S.sidePanel.bot : ""}">Details</button>` : `<span class="caption">${esc(d)}</span>`}</li>`).join("")}</ul>` };
    }
    if (p.view === "edit") {
      const f = p.f, e = p.errors || {};
      return { title: p.rid ? "Edit routine" : "New routine", bot: name(p.bot), body: `
        <label class="field"><span class="flabel">Name</span><input id="rt-name" data-key="rt-name" class="${e.name ? "err" : ""}" value="${esc(f.name)}" placeholder="For example, Morning PR review">${e.name ? `<span class="ferr">${icon("Failed", "ic-12")}${e.name}</span>` : ""}</label>
        <label class="field"><span class="flabel">What ${nm} does</span><textarea id="rt-prompt" data-key="rt-prompt" class="${e.prompt ? "err" : ""}" rows="3" placeholder="For example, review open pull requests and comment on anything risky.">${esc(f.prompt)}</textarea>${e.prompt ? `<span class="ferr">${icon("Failed", "ic-12")}${e.prompt}</span>` : `<span class="caption">Write it the way you’d ask ${nm} in a chat.</span>`}</label>
        <div class="rt-when"><label class="field" style="flex:1"><span class="flabel">Repeats</span><span class="select"><select id="rt-rep" data-key="rt-rep">${REPEATS.map((r) => `<option ${r === f.repeats ? "selected" : ""}>${r}</option>`).join("")}</select>${icon("Chevron down")}</span></label>
          <label class="field" style="width:120px"><span class="flabel">Time</span><input id="rt-time" data-key="rt-time" type="time" value="${esc(f.time)}"></label></div>
        <span class="caption">${esc(f.repeats)} at ${esc(f.time)} · ${esc(nextFor(f.repeats, f.time))}, even while Bee Bot is closed</span>
        <label class="check"><input type="checkbox" id="rt-skip" ${f.skip ? "checked" : ""}><span><b>Skip if late</b><span class="caption">If ${nm}’s computer was asleep at ${esc(f.time)}, skip that run instead of running late.</span></span></label>
        <span class="caption">Try it once now and watch it, then turn it on to run by itself.</span>`,
        foot: `<span class="spacer"></span><button class="btn ghost" data-act="rtlist">Cancel</button><button class="btn secondary" data-act="rtsave" data-arg="on">Save and turn on</button><button class="btn primary" data-act="rtsave" data-arg="try">Run now to try it</button>` };
    }
    const body = list.length ? `<p class="sub">${nm} runs these on schedule, even while Bee Bot is closed.</p><div><button class="btn secondary s" data-act="rtnew">${icon("Add")}New routine</button></div>` + list.map((r) => card(r, p.bot)).join("")
      : `<div class="empty"><span class="ring">${icon("Routine", "ic-20")}</span><h2 class="h-s">No routines yet</h2><p>A routine runs ${nm} on a schedule, even while Bee Bot is closed. For example: review pull requests every weekday at 09:00.</p><button class="btn primary" data-act="rtnew">New routine</button></div>`;
    return { title: "Routines", bot: name(p.bot), body };
  };
  const find = (id) => rts(P().bot).find((r) => r.id === id);
  Object.assign(BB.acts, {
    rtlist: () => { P().view = "list"; P().errors = null; BB.render(); },
    rthistory: (id) => { S.menu = null; P().view = "history"; P().rid = id; BB.render(); },
    rtnew: () => { P().view = "edit"; P().rid = null; P().f = { name: "", prompt: "", repeats: "Every weekday", time: "09:00", skip: true }; P().errors = {}; BB.render(); const n = document.getElementById("rt-name"); n && n.focus(); },
    rtedit: (id) => { S.menu = null; const r = find(id); P().view = "edit"; P().rid = id; P().f = { name: r.name, prompt: r.prompt, repeats: r.repeats, time: r.time, skip: r.skip }; P().errors = {}; BB.render(); },
    rttoggle: (id) => { const r = find(id), bot = P().bot; r.on = !r.on; if (r.on) r.next = nextFor(r.repeats, r.time); BB.render();
      if (!r.on) BB.toast(`${r.name} off`, { label: "Undo", run: () => { r.on = true; BB.render(); } }); else BB.toast(`${r.name} on · ${r.next}`); },
    rtrun: (id) => { const r = find(id), bot = P().bot; if (S.rrun[bot]) return; S.rrun[bot] = r.name; r.runT = 0; BB.say(`${r.name} is running`); BB.render();
      r.timer = setInterval(() => { r.runT++; const el = document.querySelector("[data-rrun]"); if (el) el.textContent = fmtT(r.runT); if (r.runT >= 6) { clearInterval(r.timer); delete S.rrun[bot]; r.last = ["Done", `Last: today ${BB.now()} · ran for ${r.runT}s`]; r.history.unshift(["Ran", `Today ${BB.now()}`, "Finished (sample result)", r.runT + "s"]); BB.toast(`${r.name} finished`); BB.render(); } }, 1000); },
    rtstop: (id) => { const r = find(id), bot = P().bot; clearInterval(r.timer); delete S.rrun[bot]; r.last = ["Skipped", `Interrupted today ${BB.now()} · after ${r.runT}s`]; r.history.unshift(["Skipped", `Today ${BB.now()}`, "Interrupted by You", ""]); BB.render(); },
    rtsave: (how) => { const p = P(), f = p.f; p.errors = {};
      if (!f.name.trim()) p.errors.name = "Give the routine a name."; if (!f.prompt.trim()) p.errors.prompt = "Tell " + name(p.bot) + " what to do.";
      if (Object.keys(p.errors).length) { BB.render(); BB.say(p.errors.name || p.errors.prompt, true); const el = document.getElementById(p.errors.name ? "rt-name" : "rt-prompt"); el && el.focus(); return; }
      let r = p.rid && find(p.rid);
      if (!r) { r = { id: nid(), history: [], last: ["Done", "Not run yet"] }; rts(p.bot).unshift(r); }
      Object.assign(r, { name: f.name.trim(), prompt: f.prompt.trim(), repeats: f.repeats, time: f.time, skip: f.skip, on: how === "on" || (r.on && how !== "try"), next: nextFor(f.repeats, f.time) });
      p.view = "list"; BB.render(); BB.toast(how === "on" ? `${r.name} saved and on` : `${r.name} saved`); if (how === "try") BB.acts.rtrun(r.id); },
    rtdelete: (id) => { S.menu = null; S.delId = id; BB.acts.overlay("rtdel"); const c = document.querySelector('[data-key="rd-cancel"]'); c && c.focus(); },
    rtdeletego: () => { const bot = S.sidePanel.bot, r = find(S.delId); S.routines[bot] = rts(bot).filter((x) => x.id !== S.delId); S.overlay = null; BB.render(); BB.toast(`${r.name} deleted`); },
  });
  BB.overlays.rtdel = () => { const r = S.sidePanel && rts(S.sidePanel.bot).find((x) => x.id === S.delId); return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s" role="alertdialog" aria-modal="true" aria-labelledby="rd-t">
    <div class="dialog-head"><h2 id="rd-t">Delete ${esc(r ? r.name : "this routine")}?</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close">${icon("Close")}</button></div>
    <p style="margin:0">It won’t run again. Its history stays in Audit.</p>
    <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="rd-cancel">Cancel</button><button class="btn danger" data-act="rtdeletego">Delete routine</button></div></div>`; };
  BB.afterRender.push(() => {
    const p = S.sidePanel; if (!p || p.type !== "routines" || p.view !== "edit") return;
    const b = (id, k, ev = "oninput", re) => { const el = document.getElementById(id); if (el) el[ev] = () => { p.f[k] = el.type === "checkbox" ? el.checked : el.value; if (p.errors && p.errors[k]) { delete p.errors[k]; re = true; } if (re) BB.render(); }; };
    b("rt-name", "name"); b("rt-prompt", "prompt"); b("rt-rep", "repeats", "onchange", true); b("rt-time", "time", "onchange", true); b("rt-skip", "skip", "onchange");
  });

  /* ---------- F7.3 Log in a boxed bot (opened from Edit bot) ---------- */
  BB.loginRow = (bot) => { const st = S.login[bot] || "out"; return `<div class="set-row"><div class="tx"><b>Login for the box</b><span class="caption">${st === "in" ? "Logged in · Claude subscription" : "Not logged in · needed to run in a box"}</span></div><button class="btn secondary s" data-act="loginpanel" data-arg="${bot}">${st === "in" ? "Check" : "Log in"}</button></div>`; };
  const TERM = ["$ claude login", "Open this link in your browser to log in:", "https://claude.ai/login/device?code=8K2F-QW7M", "Waiting for you to finish…"];
  BB.panels.login = (p) => {
    const nm = esc(name(p.bot)), st = S.login[p.bot] || "out";
    const status = (ic, cls, t) => `<div class="login-status ${cls}">${icon(ic, cls === "progress" ? "spin" : "")}<b>${t}</b></div>`;
    let body;
    if (st === "out" || st === "failed") body = status("Lock", "", `${nm} isn’t logged in`) + (st === "failed"
      ? `<div class="inline-error" role="alert">${icon("Failed")}<div class="ie-body"><span>The login didn’t finish.</span><div class="actions"><button class="btn secondary" data-act="loginstart">Try again</button><button class="btn ghost" data-act="soon" data-arg="Details (sample: device code expired)">Details</button></div></div></div>`
      : `<p class="sub">${nm} runs in a box, so it needs its own login to your Claude subscription. Bee Bot opens a terminal in the box; you finish in your browser.</p><div><button class="btn primary" data-act="loginstart" data-key="login-start">Log in</button></div>`);
    else if (st === "progress") body = status("Working", "progress", "Waiting for you to finish in your browser") + `<pre class="terminal">${TERM.slice(0, p.lines || 1).map(esc).join("\n")}</pre>
      <div class="actions"><button class="btn primary" data-act="loginopen" ${(p.lines || 1) < 3 ? "disabled" : ""}>Open the link</button><button class="btn secondary" data-act="copy" ${(p.lines || 1) < 3 ? "disabled" : ""}>Copy link</button></div><span class="caption">The terminal output is a sample; engineering to confirm the real login steps.</span>`;
    else body = status("Done", "ok", `${nm} is logged in`) + `<span class="caption">Claude subscription · logged in today at ${esc(p.at || BB.now())}</span><div><button class="btn secondary" data-act="closepanel">Done</button></div>`;
    return { title: "Log in", bot: name(p.bot), body };
  };
  Object.assign(BB.acts, {
    loginstart: () => { const p = P(); S.login[p.bot] = "progress"; p.lines = 1; BB.render(); const t = setInterval(() => { if (!S.sidePanel || S.sidePanel.type !== "login" || p.lines >= 4) { clearInterval(t); return; } p.lines++; BB.render(); }, 700); },
    loginopen: () => { const p = P(); BB.toast("Opened the login page in your browser (prototype)"); setTimeout(() => { if (S.proto.loginFails) { S.login[p.bot] = "failed"; S.proto.loginFails = false; BB.say("The login didn’t finish", true); } else { S.login[p.bot] = "in"; p.at = BB.now(); BB.say(`${name(p.bot)} is logged in`); } BB.render(); }, 1500); },
  });
})();
