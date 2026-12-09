// M11 Audit: F11.1 Inspect the log. One row per run, plain words, raw records only under Details,
// who started it and whether anyone watched (principle 15). Q1 (owner, 2026-11-14): the log records when a bot asked and when you answered.
(() => {
  const S = BB.S, esc = BB.esc;
  S.audit = { bot: "all", type: "all", nobody: false, explain: false, loading: false, open: {}, returnKey: null, proto: { empty: false, broken: false } };
  const A = S.audit;

  /* ---------- sample log (ux/flows/F11.1-audit.md), newest first ---------- */
  const ev = (t, kind, ic, text, raw) => ({ t, kind, ic, text, raw });
  const RUNS = [
    { id: "ada-tests", result: "needs", bot: "ada", summary: "Writing tests for the footer links", started: "You", watched: true, counts: "", when: "Today 10:42", dur: "2m", approvals: 1,
      facts: { result: "Waiting on you · command" }, events: [
        ev("10:42:01", "action", "Run now", "Started by You"), ev("10:42:05", "action", "Read file", "Read src/components/Footer.tsx", 'tool: "read_file"\npath: "src/components/Footer.tsx"'),
        ev("10:43:30", "action", "Waiting", "Ada asked to run a command: npm install --save-dev vitest @testing-library/react", 'tool: "bash"\ncommand: "npm install --save-dev vitest @testing-library/react"\nasked_at: "2026-11-14T10:43:30Z"')] },
    { id: "max-notes", result: "running", bot: "max", summary: "Writing the release notes", started: "You", watched: true, counts: "6 steps", when: "Today 10:31", dur: "11m",
      events: [ev("10:31:00", "action", "Run now", "Started by You"), ev("10:31:04", "action", "Read file", "Read CHANGELOG.md", 'tool: "read_file"\npath: "CHANGELOG.md"'), ev("10:33:12", "action", "Edit file", "Edited docs/release-notes/2.4.md", 'tool: "edit_file"\npath: "docs/release-notes/2.4.md"\nlines: "+38"')] },
    { id: "juno-deploy", result: "completed", bot: "juno", summary: "Deployed the site to staging", started: "routine Nightly deploy", watched: false, counts: "14 steps · 1 approval · waited 3m", when: "Today 03:00", dur: "6m", approvals: 1,
      events: [ev("03:00:00", "action", "Routine", "Started by routine Nightly deploy"), ev("03:00:20", "action", "Terminal", "Ran npm run build", 'tool: "bash"\ncommand: "npm run build"\nexit_code: 0'),
        ev("03:01:02", "action", "Waiting", "Juno asked to run a command: ./deploy.sh staging", 'tool: "bash"\ncommand: "./deploy.sh staging"\nasked_at: "2026-11-14T03:01:02Z"'), ev("03:04:10", "decision", "Allow", "Allowed once by You · waited 3m"), ev("03:06:01", "action", "Done", "Deployed the site to staging")] },
    { id: "rex-tests", result: "failed", bot: "rex", summary: "Ran the footer tests", started: "You", watched: true, counts: "9 steps", failed: "1 failed", when: "Yesterday 17:20", dur: "1m",
      events: [ev("17:20:00", "action", "Run now", "Started by You"), ev("17:20:31", "action", "Terminal", "Ran npx vitest run", 'tool: "bash"\ncommand: "npx vitest run"\nexit_code: 1'),
        ev("17:20:44", "failed", "Failed", "The tests failed: 1 of 6", 'FAIL src/components/Footer.test.tsx > Privacy link opens in the same tab\nExpected target to be undefined, received "_blank"')] },
    { id: "setting", result: "setting", bot: null, summary: "changed Juno’s permissions to Full access", when: "Yesterday 16:58" },
    { id: "ada-pr", result: "completed", bot: "ada", summary: "Opened 2 pull requests", started: "routine Morning PR review", context: "Morning PR review", watched: false, counts: "12 steps · 2 approvals · waited 4m", when: "Yesterday 09:00", dur: "8m", approvals: 2,
      events: [ev("09:00:02", "action", "Routine", "Started by routine Morning PR review"), ev("09:00:05", "action", "Read file", "Read 3 open issues", 'tool: "github.list_issues"\nstate: "open"\ncount: 3'),
        ev("09:01:40", "action", "Terminal", "Ran npx vitest run", 'tool: "bash"\ncommand: "npx vitest run"\nexit_code: 0'),
        ev("09:02:10", "action", "Waiting", "Ada asked to sign in to github.com with a saved login", 'tool: "vault.sign_in"\nsite: "github.com"\nlogin: "alex@acme.dev"\nasked_at: "2026-11-13T09:02:10Z"\nanswered_at: "2026-11-13T09:04:12Z"'),
        ev("09:04:12", "decision", "Allow", "Allowed once by You · waited 2m"), ev("09:04:20", "action", "Terminal", "Ada signed in to github.com with a saved login · Allowed once by You", 'tool: "vault.sign_in"\nsite: "github.com"\nresult: "signed_in"'),
        ev("09:05:02", "action", "Waiting", "Ada asked to run a command: git push origin fix/footer-links", 'tool: "bash"\ncommand: "git push origin fix/footer-links"\nasked_at: "2026-11-13T09:05:02Z"'), ev("09:07:01", "decision", "Allow", "Allowed once by You · waited 2m"), ev("09:08:02", "action", "Done", "Pushed fix/footer-links")] },
    { id: "max-room", result: "completed", bot: "max", summary: "Answered in Research desk", started: "You in Research desk", watched: true, counts: "4 steps", when: "Yesterday 08:41", dur: "40s",
      events: [ev("08:41:00", "action", "Room", "Started by You in Research desk"), ev("08:41:12", "action", "Read file", "Read docs/release-notes/2.4.md"), ev("08:41:40", "action", "Done", "Replied in Research desk")] },
    { id: "pip-links", result: "completed", bot: "pip", summary: "Checked the site for broken links", started: "You", watched: true, counts: "5 steps", when: "Yesterday 08:12", dur: "1m",
      events: [ev("08:12:00", "action", "Run now", "Started by You"), ev("08:12:10", "action", "Browse", "Opened the staging site", 'tool: "browser.open"\nurl: "https://staging.example.com"'), ev("08:13:02", "action", "Done", "Checked 42 links and found none broken")] },
  ];
  const run = (id) => RUNS.find((r) => r.id === id);
  const name = (id) => (BB.bot(id) || { name: id }).name;

  /* ---------- filtering ---------- */
  const visible = () => (A.proto.empty ? [] : RUNS.filter((r) => {
    if (A.bot !== "all" && r.bot !== A.bot) return false;
    if (A.type === "runs" && r.result === "setting") return false;
    if (A.type === "approvals" && !r.approvals) return false;
    if (A.type === "settings" && r.result !== "setting") return false;
    if (A.nobody && (r.result === "setting" || r.watched)) return false;
    return true;
  }));
  const filtered = () => A.bot !== "all" || A.type !== "all" || A.nobody;

  /* ---------- rows (Bee Bot / Audit run row) ---------- */
  const RESULT = { completed: ["Done", "Done"], failed: ["Failed", "Failed"], running: ["Working", "Working"], needs: ["Waiting", "Waiting on you"], setting: ["Edit file", "Setting changed"] };
  const row = (r) => {
    const [ic, word] = RESULT[r.result];
    const sel = S.sidePanel && S.sidePanel.type === "audit" && S.sidePanel.run === r.id;
    if (r.result === "setting") return `<li class="a-row setting"><span class="a-ic">${icon(ic)}</span><div class="a-tx"><div class="l1"><b>You</b><span>${esc(r.summary)}</span></div></div><span class="a-time caption">${r.when}</span><span class="a-chev"></span></li>`;
    const watch = r.watched ? "Watched by You" : `${icon("Hide", "ic-12")}Nobody watching`;
    const l2 = [r.result === "needs" ? `<span class="wait">Waiting on you · command</span>` : "", `Started by ${esc(r.started)}`, `<span class="watch">${watch}</span>`, r.counts ? esc(r.counts) : "", r.failed ? `<span class="fail">${r.failed}</span>` : ""].filter(Boolean).join(" · ");
    const label = `${name(r.bot)}, ${r.summary.toLowerCase()}, ${r.when.toLowerCase()}, ${word.toLowerCase()}, started by ${r.started}, ${r.watched ? "watched by you" : "nobody watching"}`;
    return `<li><button class="a-row ${r.result}${sel ? " selected" : ""}" data-act="aopen" data-arg="${r.id}" data-key="arow-${r.id}" aria-label="${esc(label)}" ${sel ? 'aria-current="true"' : ""}>
      <span class="a-ic">${icon(ic, r.result === "running" ? "spin" : "")}</span><span class="a-tx"><span class="l1">${BB.avatar(r.bot, 20)}<b>${esc(name(r.bot))}</b><span>· ${esc(r.summary)}</span></span><span class="l2 caption">${l2}</span></span>
      <span class="a-time caption"><span>${r.when}</span><span>${r.dur}</span></span><span class="a-chev">${icon("Chevron right")}</span></button></li>`;
  };

  /* ---------- the page ---------- */
  const sel = (id, label, val, opts) => `<label class="field a-sel"><span class="flabel">${label}</span><span class="select"><select id="${id}" data-key="${id}">${opts.map(([v, l]) => `<option value="${v}" ${v === val ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>${icon("Chevron down")}</span></label>`;
  BB.views.audit = () => {
    const empty = A.proto.empty;
    const list = visible();
    const chain = A.proto.broken
      ? `<div class="banner-inline a-chain broken" role="alert">${icon("Failed")}<span><b>Chain broken</b>Records after Yesterday 09:02 may have been changed. Export the log to keep a copy.</span><span class="spacer"></span><button class="btn secondary s" data-act="aexport" data-arg="log">Export log</button><button class="btn ghost s" data-act="soon" data-arg="Chain check details (engineering to define)">Details</button></div>`
      : `<div class="banner-inline a-chain">${icon("Chain intact")}<span><b>Chain intact</b>No record has been changed.</span></div>`;
    let body;
    if (A.loading) body = `<ul class="a-list" aria-busy="true">${[1, 2, 3, 4, 5, 6].map(() => `<li class="a-sk"><span class="sk" style="display:block;width:320px;height:14px"></span><span class="sk" style="display:block;width:480px;max-width:100%;height:12px"></span></li>`).join("")}</ul>`;
    else if (empty) body = `<div class="empty a-empty"><span class="ring">${icon("Audit", "ic-20")}</span><h2 class="h-s">Nothing in the log yet</h2><p>Runs, approvals and setting changes show up here as your bots work.</p></div>`;
    else if (!list.length) body = `<div class="empty a-empty"><span class="ring">${icon("Search", "ic-20")}</span><h2 class="h-s">No runs match these filters</h2><p>Try another bot or type.</p><button class="btn secondary" data-act="aclear" data-key="a-clear">Clear filters</button></div>`;
    else body = `<ul class="a-list" aria-label="Audit log">${list.map(row).join("")}</ul>`;
    return `<header class="page-head">${BB.narrowStart()}<h1>Audit</h1><span class="spacer"></span><button class="icon-btn" data-act="arefresh" aria-label="Refresh" data-tip="Refresh" data-tip-pos="below" data-key="a-refresh">${icon("Reload")}</button></header>
      <div class="scroll"><div class="column a-col">
        <div class="a-filters">${sel("a-bot", "Bot", A.bot, [["all", "All bots"], ...BBData.bots.map((b) => [b.id, b.name])])}${sel("a-type", "Type", A.type, [["all", "All types"], ["runs", "Runs"], ["approvals", "Approvals"], ["settings", "Setting changes"]])}
          <label class="check a-nobody"><input type="checkbox" id="a-nobody" data-key="a-nobody" ${A.nobody ? "checked" : ""} ${empty ? "disabled" : ""}><span>Only runs nobody watched</span></label></div>
        ${empty || A.loading ? "" : chain}
        <button class="btn ghost s a-explain" data-act="aexplain" aria-expanded="${A.explain}" aria-controls="a-explain" data-key="a-explain">What this log records${icon(A.explain ? "Chevron up" : "Chevron down", "ic-12")}</button>
        ${A.explain ? `<p id="a-explain" class="a-explain-text">Every run, approval and setting change, with who started it and whether anyone was watching. Each record is linked to the one before it, so a change to an old record breaks the chain. Records stay on this computer.</p>` : ""}
        <div aria-live="polite" class="sr-only">${A.loading ? "" : filtered() ? `${list.length} ${list.length === 1 ? "entry" : "entries"}` : ""}</div>
        ${body}</div></div>`;
  };

  /* ---------- the run drawer (Bee Bot / Audit drawer) ---------- */
  BB.panels.audit = (p) => {
    const r = run(p.run);
    const facts = [["Started by", r.started.replace(/^routine /, "Routine ")], ["Watched by", r.watched ? "You" : "Nobody"], ["Started", r.when], ["Duration", r.dur],
      ["Result", (r.facts && r.facts.result) || [RESULT[r.result][1], r.counts, r.failed].filter(Boolean).join(" · ")]];
    const chain = A.proto.broken
      ? `<div class="banner-inline a-chain broken">${icon("Failed")}<span><b>Chain broken</b>Records after Yesterday 09:02 may have been changed.</span></div>`
      : `<div class="banner-inline a-chain">${icon("Chain intact")}<span><b>Chain intact</b>This run’s record hasn’t been changed.</span></div>`;
    const evs = r.events.map((e, i) => { const k = `${r.id}-${i}`, open = !!A.open[k];
      return `<li class="a-ev ${e.kind}"><span class="caption t">${e.t}</span>${icon(e.ic)}<span class="tx">${esc(e.text)}</span>${e.raw ? `<button class="link caption" data-act="araw" data-arg="${k}" aria-expanded="${open}" data-key="raw-${k}">${open ? "Hide details" : "Details"}</button>` : ""}${open ? `<pre class="raw">${esc(e.raw)}</pre>` : ""}</li>`; }).join("");
    return { title: "Run details", bot: `${name(r.bot)}${r.context ? " · " + r.context : ""}`,
      body: `<dl class="a-facts">${facts.map(([k, v]) => `<div><dt class="caption">${k}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>${chain}<h3 class="a-tl">Timeline</h3><ol class="a-timeline">${evs}</ol>`,
      foot: `<button class="btn ghost s" data-act="aexport" data-arg="run">${icon("Export")}Export run</button><button class="btn ghost s" data-act="go" data-arg="chat:${r.bot}">${icon("External link")}Open chat</button>` };
  };

  /* ---------- actions ---------- */
  const load = () => { A.loading = true; BB.render(); setTimeout(() => { A.loading = false; if (S.view.type === "audit") BB.render(); }, 700); };
  const focusKey = (k) => { const el = document.querySelector(`[data-key="${k}"]`); el && el.focus(); };
  Object.assign(BB.acts, {
    aopen: (id) => { A.returnKey = "arow-" + id; S.sidePanel = { type: "audit", run: id }; BB.render(); focusKey("panel-close"); },
    araw: (k) => { A.open[k] = !A.open[k]; BB.render(); focusKey("raw-" + k); },
    aexplain: () => { A.explain = !A.explain; BB.render(); },
    aclear: () => { Object.assign(A, { bot: "all", type: "all", nobody: false }); BB.render(); focusKey("a-bot"); },
    arefresh: () => { load(); BB.say("Audit log refreshed"); },
    aexport: (what) => BB.toast(what === "log" ? "Exporting the log: the file format is for engineering to define (prototype)" : "Exporting this run: the file format is for engineering to define (prototype)"),
    // M7 routine history "Details" opens this bot's runs here
    auditbot: (bot) => { Object.assign(A, { bot: bot || "all", type: "runs", nobody: false }); S.sidePanel = null; BB.acts.go("audit"); },
  });
  const baseGo = BB.acts.go;
  BB.acts.go = (arg) => { const entering = arg === "audit" && S.view.type !== "audit"; baseGo(arg); if (entering && S.shell !== "error") load(); };

  // Filters change at once; focus goes back to the row when the drawer closes (Close or Esc)
  BB.afterRender.push(() => {
    if (S.view.type !== "audit") return;
    const b = document.getElementById("a-bot"), t = document.getElementById("a-type"), n = document.getElementById("a-nobody");
    if (b) b.onchange = () => { A.bot = b.value; S.sidePanel = null; BB.render(); };
    if (t) t.onchange = () => { A.type = t.value; S.sidePanel = null; BB.render(); };
    if (n) n.onchange = () => { A.nobody = n.checked; S.sidePanel = null; BB.render(); };
    if (!S.sidePanel && A.returnKey) { const k = A.returnKey; A.returnKey = null; setTimeout(() => focusKey(k), 0); }
  });
  // J and K move through the rows (Enter opens, since rows are buttons)
  BB.keys.push((e, mod) => {
    if (S.view.type !== "audit" || mod || S.overlay || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName) || e.target.closest(".sidebar")) return false;
    if (e.key !== "j" && e.key !== "k") return false;
    const rows = [...document.querySelectorAll(".a-list button.a-row")]; if (!rows.length) return false;
    const i = rows.indexOf(document.activeElement); const n = e.key === "j" ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
    rows[i < 0 ? 0 : n].focus(); e.preventDefault(); return true;
  });

  /* ---------- prototype-only switches ---------- */
  Object.assign(BB.acts, {
    aempty: () => { A.proto.empty = !A.proto.empty; S.sidePanel = null; BB.render(); },
    abroken: () => { A.proto.broken = !A.proto.broken; BB.render(); },
    aload: () => load(),
  });
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, label, on) => `<button data-act="${act}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Audit</span>
      ${b("abroken", "Chain broken: " + (A.proto.broken ? "yes" : "no"), A.proto.broken)}
      ${b("aempty", "Log is empty: " + (A.proto.empty ? "yes" : "no"), A.proto.empty)}
      ${b("aload", "Show the log loading", false)}`);
  };
})();
