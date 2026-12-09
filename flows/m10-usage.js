// M10 Usage: F10.1 Check usage, F10.2 Manage API keys (with Boxes setup).
// Owner answers (2026-11-14): Q15 usage per bot plus "Outside Bee Bot" · Q37 three tabs · Q38 a key can be removed, asks first ·
// Q39 a key is checked when it's saved. Principle 10: every number adds up to the chart, and the Limits number is the sidebar's number (S.meter).
(() => {
  const S = BB.S, esc = BB.esc;
  S.usage = {
    tab: "limits", period: "7d", unit: "tokens", loading: false, checked: "2m ago", subOpen: false,
    keys: { anthropic: { state: "none" }, openai: { state: "none" } },
    machine: "beebot", boxes: null,   // null = not set up · { i, failed, times } while running · { done: true }
    proto: { noUsage24h: true, rejectKey: false, boxFails: false },
  };
  const U = S.usage;

  /* ---------- sample data (ux/flows/F10.1-F10.2-usage.md) ---------- */
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const PERIODS = {
    "24h": { label: "Past 24h", stat: "past 24h", note: "Since this time yesterday", max: 4, y: ["0", "2k", "4k"], ey: ["$0", "$0.14", "$0.27"],
      vals: [0, 0, 0, 0, 0, 0, 0.2, 0.8, 1.6, 2.9, 3.4, 2.1, 1.2, 2.6, 3.8, 3.1, 2.4, 1.9, 1.1, 0.6, 0.4, 0.2, 0, 0],
      x: { 0: "00:00", 6: "06:00", 12: "12:00", 18: "18:00", 23: "Now" }, tip: (i) => `${String(i).padStart(2, "0")}:00` },
    "7d": { label: "7 days", stat: "last 7 days", note: "12% more than the 7 days before", max: 200, y: ["0", "100k", "200k"], ey: ["$0", "$7", "$14"],
      vals: [120, 182, 96, 140, 60, 30, 150], x: Object.fromEntries(DAYS.map((d, i) => [i, d])), tip: (i) => `${DAYS[i]} ${10 + i}` },
    "30d": { label: "30 days", stat: "last 30 days", note: "8% more than the 30 days before", max: 200, y: ["0", "100k", "200k"], ey: ["$0", "$7", "$14"],
      vals: [55, 70, 64, 92, 40, 0, 0, 88, 131, 110, 75, 52, 18, 9, 97, 124, 143, 101, 66, 25, 12, 83, 105, 120, 182, 96, 140, 60, 30, 150],
      x: { 0: "18 Oct", 7: "25 Oct", 14: "1 Nov", 21: "8 Nov", 28: "15 Nov" }, tip: (i) => { const d = new Date(2026, 9, 18 + i); return `${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}`; } },
    "90d": { label: "90 days", stat: "last 90 days", note: "Weekly use grew most weeks", max: 1000, y: ["0", "500k", "1M"], ey: ["$0", "$34", "$68"],
      vals: [210, 340, 295, 410, 520, 480, 610, 560, 700, 690, 640, 693, 778], x: { 0: "18 Aug", 4: "15 Sep", 8: "13 Oct", 12: "10 Nov" },
      tip: (i) => { const d = new Date(2026, 7, 18 + i * 7); return `Week of ${d.getDate()} ${d.toLocaleString("en-GB", { month: "short" })}`; } },
  };
  // Shares of the 7-day sample: [tokens k, token share %, estimate $ at 7 days, estimate share %]
  const TYPES = [["Cache read", 702, 90, 8, 15], ["Output", 38.4, 5, 29, 55], ["Cache write", 24.9, 3, 11, 21], ["Input", 12.7, 2, 5, 9]];
  const BOTS = [["Ada", "ada", 257, 33, 17, 32], ["Max", "max", 218, 28, 15, 28], ["Juno", "juno", 148, 19, 10, 19], ["Rex", "rex", 78, 10, 5, 9], ["Pip", "pip", 39, 5, 3, 6], ["Outside Bee Bot", null, 38, 5, 3, 6]];
  const MODELS = [["Opus 5.5", 467, 60, 41, 77], ["Sonnet 5.5", 264, 34, 11, 21], ["Haiku 5.5", 47, 6, 1, 2]];
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  const fmtK = (k) => (k >= 1000 ? (Math.round(k / 10) / 100).toString().replace(/\.?0+$/, "") + "M" : k >= 100 ? Math.round(k) + "k" : k === 0 ? "0" : (Math.round(k * 10) / 10) + "k");
  const fmtD = (d) => (d >= 10 || Math.abs(d - Math.round(d)) < 0.005 ? "$" + Math.round(d) : "$" + d.toFixed(2));

  /* ---------- limits (the same numbers as the sidebar meter, S.meter) ---------- */
  const meter = (label, pct, state) => {
    const st = state || { normal: "pace", near: "ahead", limit: "limit", unknown: "unknown" }[S.meter];
    const src = st === "unknown" ? "From your Claude plan" : `From your Claude plan · checked ${U.checked}`;
    const line = { pace: `On pace · resets Mon 09:00`, ahead: `${icon("Warning", "ic-12")}Ahead of pace · at this rate you’ll reach the limit Thu`, limit: "Limit reached · resets Mon 09:00", unknown: `Not checked yet <button class="btn ghost s" data-act="ucheck" data-key="u-check-${label.length}">Check now</button>` }[st];
    return `<div class="u-meter ${st}" role="meter" aria-valuemin="0" aria-valuemax="100" ${st === "unknown" ? "" : `aria-valuenow="${pct}"`} aria-label="${esc(label)}">
      <div class="u-row"><b>${esc(label)}</b><span>${st === "unknown" ? "—" : pct + "%"}</span></div>
      <div class="u-track">${st === "unknown" ? "" : `<i style="width:${pct}%"></i><span class="pace" style="left:64%" title="Where you’d be at an even pace"></span>`}</div>
      <div class="caption u-line">${line}</div><div class="caption">${src}</div></div>`;
  };
  const limitsTab = () => {
    const main = { normal: [62, "pace"], near: [81, "ahead"], limit: [100, "limit"], unknown: [0, "unknown"] }[S.meter];
    return `${meter("Weekly limit", main[0], main[1])}${meter("Weekly limit · Fable 5.2", 12, S.meter === "unknown" ? "unknown" : "pace")}
      <p class="caption">Bee Bot checks when you open this page, when you refresh, and after a run, at most once a minute.</p>`;
  };

  /* ---------- usage ---------- */
  const seg = (group, opts, val) => `<div class="seg" role="radiogroup" aria-label="${group}">${opts.map(([v, l]) => `<button role="radio" aria-checked="${v === val}" data-act="u${group.toLowerCase()}" data-arg="${v}" data-key="u-${group}-${v}">${l}</button>`).join("")}</div>`;
  const rows = (title, list, est) => {
    const max = Math.max(...list.map((r) => r.v));
    return `<section class="u-sec"><h2>${title}</h2>${list.map((r) => `<div class="u-brow">${r.bot ? BB.avatar(r.bot, 20) : ""}<span class="nm">${esc(r.name)}</span><span class="bt"><i style="width:${max ? Math.max(1, (r.v / max) * 100) : 0}%"></i></span><span class="val">${r.label}</span></div>`).join("")}</section>`;
  };
  const chart = (P, empty, est, ratio) => {
    const n = P.vals.length, slot = 100 / n, wf = n > 20 ? 0.7 : n > 7 ? 0.6 : 0.47;
    const unit = (v) => (est ? fmtD(v * 53 / 778) : fmtK(v));
    const bars = empty ? "" : P.vals.map((v, i) => v ? `<span class="u-bar" style="left:${slot * i + slot * (1 - wf) / 2}%;width:${slot * wf}%;height:${(v / P.max) * 100}%" data-tip="${esc(P.tip(i))} · ${est ? unit(v) : fmtK(v) + " tokens"}"></span>` : "").join("");
    const xl = Object.entries(P.x).map(([i, l]) => `<span style="left:${slot * i + slot / 2}%">${l}</span>`).join("");
    const hi = P.vals.indexOf(Math.max(...P.vals));
    const summary = empty ? "No usage in this period" : `Highest: ${P.tip(hi)}, ${est ? unit(P.vals[hi]) : fmtK(P.vals[hi]) + " tokens"}`;
    return `<section class="u-sec"><h2>${est ? "Estimate over time" : "Tokens over time"}</h2><div class="u-chart" role="img" aria-label="${esc(summary)}">
      <div class="u-y">${(est ? P.ey : P.y).slice().reverse().map((l) => `<span>${l}</span>`).join("")}</div>
      <div class="u-plot"><i class="g" style="top:0"></i><i class="g" style="top:50%"></i><i class="g base" style="top:100%"></i>${bars}${empty ? `<span class="u-nodata caption">No usage in this period</span>` : ""}<div class="u-x">${xl}</div><span class="u-tip" hidden></span></div></div></section>`;
  };
  const usageTab = () => {
    const P = PERIODS[U.period], est = U.unit === "estimate";
    const empty = U.period === "24h" && U.proto.noUsage24h;
    const total = empty ? 0 : sum(P.vals), r = total / 778, cost = 53 * r;
    const head = `<div class="u-switch">${seg("Period", [["24h", "Past 24h"], ["7d", "7 days"], ["30d", "30 days"], ["90d", "90 days"]], U.period)}<span class="spacer"></span>${seg("Unit", [["tokens", "Tokens"], ["estimate", "Estimate"]], U.unit)}</div>`;
    if (U.loading) return head + `<div class="u-stats" aria-busy="true">${["Tokens", "Cost", "Output", "Cache hit rate"].map((l) => `<div class="u-stat"><span class="caption">${l}${l === "Tokens" || l === "Cost" ? " · " + P.stat : ""}</span><span class="sk" style="display:block;width:120px;height:24px;margin:6px 0"></span><span class="sk" style="display:block;width:160px;height:12px"></span></div>`).join("")}</div>
      <section class="u-sec"><h2>Token types</h2>${[1, 2, 3, 4].map(() => `<span class="sk" style="display:block;height:16px;margin:8px 0"></span>`).join("")}</section>
      <section class="u-sec"><h2>Tokens over time</h2><span class="sk" style="display:block;width:640px;max-width:100%;height:240px"></span></section>`;
    const stat = (label, val, note, badge) => `<div class="u-stat"><span class="caption">${label}</span><span class="v">${val}${badge ? ' <span class="badge">Estimate</span>' : ""}</span><span class="caption">${note}</span></div>`;
    let h = head + `<div class="u-stats">${stat("Tokens · " + P.stat, fmtK(total), empty ? "No usage in this period" : P.note)}${stat("Cost · " + P.stat, fmtD(cost), "API-equivalent estimate", true)}${stat("Output", fmtK(38.4 * r), "Tokens the bots wrote")}${stat("Cache hit rate", empty ? "—" : "94%", empty ? "Shows once there’s usage" : "Read from cache, so cheaper")}</div>`;
    const lab = (k, pct, d, dp) => (est ? `${fmtD(d * r)} · ${dp}%` : `${fmtK(k * r)} · ${pct}%`);
    if (!empty) h += rows("Token types", TYPES.map(([n, k, p, d, dp]) => ({ name: n, v: est ? d : k, label: lab(k, p, d, dp) })));
    h += chart(P, empty, est, r);
    if (!empty) h += rows("By bot", BOTS.map(([n, bot, k, p, d, dp]) => ({ name: n, bot, v: est ? d : k, label: lab(k, p, d, dp) }))) + rows("By model", MODELS.map(([n, k, p, d, dp]) => ({ name: n, v: est ? d : k, label: lab(k, p, d, dp) })));
    return h;
  };

  /* ---------- keys and boxes ---------- */
  const PROV = { anthropic: ["Anthropic", "Used by bots that run in a box with Claude", "sk-ant-"], openai: ["OpenAI", "Used by bots that run in a box with Codex", "sk-"] };
  const keyRow = (id) => {
    const k = U.keys[id], [nm, detail, prefix] = PROV[id];
    const top = `<div class="k-top">${icon("API key")}<div class="k-tx"><b>${nm}</b><span class="caption">${detail}</span></div>`;
    if (k.state === "none") return `<div class="k-row">${top}<span class="caption">No key saved</span><button class="btn secondary s" data-act="kadd" data-arg="${id}" data-key="k-add-${id}">${icon("Add")}Add key</button></div></div>`;
    if (k.state === "saved") return `<div class="k-row">${top}<code class="k-mask" aria-label="${nm} key ending in ${k.last}">${prefix}…${k.last}</code><span class="caption">· Saved today</span>
      <button class="btn secondary s" data-act="kadd" data-arg="${id}" data-key="k-replace-${id}" aria-label="Replace the ${nm} key">Replace</button><button class="btn danger s" data-act="kremove" data-arg="${id}" data-key="k-remove-${id}" aria-label="Remove the ${nm} key">Remove</button></div></div>`;
    const busy = k.state === "checking", bad = k.state === "invalid";
    return `<div class="k-row editing">${top}</div><label class="field"><span class="flabel">${nm} API key</span>
      <span class="secret${bad ? " err" : ""}${busy ? " dis" : ""}">${icon("Lock")}<input id="k-in-${id}" data-key="k-in-${id}" type="${k.show ? "text" : "password"}" placeholder="${prefix}…" value="${esc(k.draft || "")}" autocomplete="off" ${busy ? "disabled" : ""} aria-invalid="${bad}" aria-describedby="k-msg-${id}">
      <button class="icon-btn s" type="button" data-act="kshow" data-arg="${id}" aria-label="${k.show ? "Hide" : "Show"} the key" ${busy ? "disabled" : ""}>${icon(k.show ? "Hide" : "Show")}</button></span>
      <span id="k-msg-${id}" class="caption${bad ? " ferr" : ""}" ${bad ? 'role="alert"' : ""}>${bad ? `${icon("Failed", "ic-12")}${nm} didn’t accept this key. Check you copied all of it.` : busy ? "Checking the key…" : ""}</span></label>
      <div class="k-actions"><button class="btn primary s" data-act="ksave" data-arg="${id}" data-key="k-save-${id}" ${busy ? 'disabled aria-busy="true"' : ""}>${busy ? icon("Working", "spin") : ""}Save key</button><button class="btn ghost s" data-act="kcancel" data-arg="${id}" data-key="k-cancel-${id}">Cancel</button></div></div>`;
  };
  const SUB = ["A bot that runs on its own, on a schedule or while you’re away, uses your API key.", "Bee Bot keeps the key encrypted on this computer and adds it to the bot’s requests itself. The bot never sees it. You pay the vendor’s normal API rates.", "Anthropic’s consumer terms don’t allow automated access to a Claude subscription unless Anthropic permits it, and OpenAI says to use API keys for automation. Nobody has said whether a bot that runs all day on a subscription is allowed.", "If you run one on your subscription anyway, the risk to your account is yours. Those terms bind you, not Bee Bot."];
  const STEPS = [["Find the machine", "Bee Bot looks for the Podman machine named above."], ["Build the box image", "The system each box starts from."], ["Install the box daemon", "Lets Bee Bot start boxes on this computer."]];
  const boxesHtml = () => {
    const b = U.boxes, anyKey = Object.values(U.keys).some((k) => k.state === "saved");
    const rowsH = STEPS.map(([t, d], i) => {
      let st = !b ? "todo" : b.done || i < b.i ? "done" : i === b.i ? (b.failed ? "failed" : "working") : "blocked";
      if (st === "failed") return `<li class="setup-row failed"><div class="inline-error" role="alert">${icon("Failed")}<div><span>The daemon couldn’t install: permission was denied.</span><div class="actions"><button class="btn secondary s" data-act="bretry" data-key="b-retry">Try again</button><button class="btn ghost s" data-act="soon" data-arg="Details (engineering to supply the real reason)">Details${icon("Chevron down", "ic-12")}</button></div></div></div></li>`;
      const ic = { done: icon("Done"), working: icon("Working", "spin"), blocked: '<span class="ring-s"></span>', todo: '<span class="ring-s"></span>' }[st];
      const desc = st === "blocked" ? `Waits for: ${STEPS[i - 1][0]}` : i === 1 && st === "working" ? d + " You can keep using Bee Bot." : d;
      return `<li class="setup-row ${st}">${ic}<div class="tx"><b>${t}</b><span class="caption">${desc}</span></div><span class="caption">${st === "done" ? (b.times[i] || "") : st === "working" ? "0:0" + (b.t || 0) : ""}</span></li>`;
    }).join("");
    const head = !b ? "" : b.done ? "Boxes are ready · 3 of 3" : b.failed ? "Setting up boxes · needs your help" : `Setting up boxes · ${b.i + 1} of 3`;
    return `<section class="u-sec boxes"><h2>Boxes</h2><p class="caption">A bot that runs in a box works in its own container, away from your files, and can run on its own: on a schedule or while you’re away. Boxes run in a Podman machine.</p>
      <label class="field"><span class="flabel">Podman machine</span><input id="b-machine" data-key="b-machine" value="${esc(U.machine)}" ${b && !b.done && !b.failed ? "disabled" : ""}></label>
      ${anyKey ? "" : `<div class="banner-inline">${icon("Info")}<span><b>Boxed bots need an API key.</b>Add an Anthropic or OpenAI key above.</span></div>`}
      ${head ? `<p class="caption" aria-live="polite">${head}</p>` : ""}<ol class="setup-list">${rowsH}</ol>
      ${!b ? `<div><button class="btn primary" data-act="bgo" data-key="b-go">Set up boxes</button></div>` : ""}</section>`;
  };
  const keysTab = () => `<section class="u-sec"><h2>API keys</h2><p class="caption">Bots that run in a box use these. Bee Bot shows whether a key is saved, never the key.</p>
    ${keyRow("anthropic")}${keyRow("openai")}
    <button class="btn ghost s u-disc" data-act="usub" aria-expanded="${U.subOpen}" aria-controls="u-sub" data-key="u-sub">Why not my subscription?${icon(U.subOpen ? "Chevron up" : "Chevron down", "ic-12")}</button>
    ${U.subOpen ? `<ul class="u-subnote" id="u-sub">${SUB.map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}</section>${boxesHtml()}`;

  /* ---------- the page ---------- */
  const TABS = [["limits", "Limits"], ["usage", "Usage"], ["keys", "Keys and boxes"]];
  BB.views.usage = () => `<header class="page-head">${BB.narrowStart()}<h1>Usage</h1><span class="spacer"></span>
      <button class="icon-btn" data-act="urefresh" aria-label="Refresh" data-tip="Refresh" data-tip-pos="below" data-key="u-refresh">${icon("Reload")}</button></header>
    <div class="scroll"><div class="column u-col">
      <div class="tabs" role="tablist" aria-label="Usage">${TABS.map(([v, l]) => `<button role="tab" id="ut-${v}" aria-selected="${U.tab === v}" aria-controls="up-${v}" tabindex="${U.tab === v ? 0 : -1}" data-act="utab" data-arg="${v}" data-key="ut-${v}">${l}</button>`).join("")}</div>
      <div class="u-panel" role="tabpanel" id="up-${U.tab}" aria-labelledby="ut-${U.tab}">${{ limits: limitsTab, usage: usageTab, keys: keysTab }[U.tab]()}</div></div></div>`;

  /* ---------- actions ---------- */
  const load = () => { U.loading = true; BB.render(); setTimeout(() => { U.loading = false; if (S.view.type === "usage") BB.render(); }, 600); };
  const focusKey = (k) => { const el = document.querySelector(`[data-key="${k}"]`); el && el.focus(); };
  Object.assign(BB.acts, {
    utab: (v) => { U.tab = v; if (v === "usage") load(); else BB.render(); focusKey("ut-" + v); },
    uperiod: (v) => { U.period = v; load(); },
    uunit: (v) => { U.unit = v; BB.render(); },
    urefresh: () => { U.checked = "just now"; if (S.meter === "unknown") S.meter = "normal"; BB.render(); BB.say("Usage checked just now"); },
    ucheck: () => { S.meter = "normal"; U.checked = "just now"; BB.render(); BB.say("Limits checked just now"); },
    usub: () => { U.subOpen = !U.subOpen; BB.render(); },
    kadd: (id) => { const k = U.keys[id]; k.prev = k.state === "saved" ? { last: k.last } : null; Object.assign(k, { state: "editing", draft: "", show: false }); BB.render(); focusKey("k-in-" + id); },
    kshow: (id) => { U.keys[id].show = !U.keys[id].show; BB.render(); focusKey("k-in-" + id); },
    kcancel: (id) => { const k = U.keys[id]; if (k.prev) Object.assign(k, { state: "saved", last: k.prev.last }); else k.state = "none"; k.draft = ""; BB.render(); focusKey(k.state === "saved" ? "k-replace-" + id : "k-add-" + id); },
    ksave: (id) => {
      const k = U.keys[id], [nm, , prefix] = PROV[id], v = (k.draft || "").trim();
      if (!v) { focusKey("k-in-" + id); BB.toast("Paste the key first (prototype)"); return; }
      k.state = "checking"; BB.render(); BB.say("Checking the key");
      setTimeout(() => {
        const ok = !U.proto.rejectKey && v.startsWith(prefix) && v.length >= 20;
        if (ok) { Object.assign(k, { state: "saved", last: v.slice(-4), draft: "", prev: null }); BB.render(); BB.toast(`${nm} key saved`); focusKey("k-replace-" + id); }
        else { k.state = "invalid"; BB.render(); focusKey("k-in-" + id); }
      }, 1200);
    },
    kremove: (id) => { U.removing = id; BB.acts.overlay("kremove"); focusKey("kr-cancel"); },
    kremovego: () => { const id = U.removing, nm = PROV[id][0]; U.keys[id] = { state: "none" }; S.overlay = null; BB.render(); BB.toast(`${nm} key removed`); focusKey("k-add-" + id); },
    bgo: () => { U.boxes = { i: 0, t: 0, times: [], failed: false }; BB.render(); run(); },
    bretry: () => { U.boxes.failed = false; U.boxes.failedOnce = true; BB.render(); run(); },
  });
  function run() {
    const b = U.boxes; clearInterval(b.timer); b.t = 0;
    const need = [2, 4, 2];
    b.timer = setInterval(() => {
      b.t++;
      if (b.i === 2 && U.proto.boxFails && !b.failedOnce && b.t >= 1) { b.failed = true; clearInterval(b.timer); BB.say("Box setup needs your help", true); if (S.view.type === "usage") BB.render(); return; }
      if (b.t >= need[b.i]) { b.times[b.i] = ["2s", "1m 12s", "8s"][b.i]; b.i++; b.t = 0; if (b.i >= 3) { b.done = true; clearInterval(b.timer); BB.say("Boxes are ready"); } }
      if (S.view.type === "usage" && U.tab === "keys") BB.render();
    }, 700);
  }
  BB.overlays.kremove = () => { const nm = PROV[U.removing][0]; return `<div class="overlay" data-act="overlay" data-arg=""></div><div class="dialog s" role="alertdialog" aria-modal="true" aria-labelledby="kr-t" aria-describedby="kr-d">
    <div class="dialog-head"><h2 id="kr-t">Remove the ${nm} key?</h2><button class="icon-btn" data-act="overlay" data-arg="" aria-label="Close">${icon("Close")}</button></div>
    <p id="kr-d" style="margin:0">Bots that run in a box can’t work on their own until you add a key again.</p>
    <div class="dialog-foot"><button class="btn secondary" data-act="overlay" data-arg="" data-key="kr-cancel">Cancel</button><button class="btn danger" data-act="kremovego">Remove key</button></div></div>`; };

  // Typing in the key field and the machine field; Enter saves; arrow keys move between tabs; the chart's hover label.
  BB.afterRender.push(() => {
    if (S.view.type !== "usage") return;
    for (const id of Object.keys(PROV)) { const i = document.getElementById("k-in-" + id); if (i) { i.oninput = () => (U.keys[id].draft = i.value); i.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); BB.acts.ksave(id); } else if (e.key === "Escape") { e.stopPropagation(); BB.acts.kcancel(id); } }; } }
    const m = document.getElementById("b-machine"); if (m) m.oninput = () => (U.machine = m.value);
    const plot = document.querySelector(".u-plot"); if (plot) { const tip = plot.querySelector(".u-tip");
      plot.onmouseover = (e) => { const b = e.target.closest(".u-bar"); plot.classList.toggle("hovering", !!b); plot.querySelectorAll(".u-bar.on").forEach((x) => x.classList.remove("on")); if (!b) { tip.hidden = true; return; } b.classList.add("on"); tip.textContent = b.dataset.tip; tip.hidden = false; tip.style.left = `calc(${b.style.left} + ${parseFloat(b.style.width) / 2}%)`; tip.style.bottom = `calc(${b.style.height} + 8px)`; };
      plot.onmouseleave = () => { plot.classList.remove("hovering"); tip.hidden = true; plot.querySelectorAll(".u-bar.on").forEach((x) => x.classList.remove("on")); }; }
  });
  BB.keys.push((e) => {
    if (S.view.type !== "usage" || !e.target.matches || !e.target.matches('[role="tab"]')) return false;
    const i = TABS.findIndex(([v]) => v === U.tab), d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return false;
    e.preventDefault(); BB.acts.utab(TABS[(i + d + TABS.length) % TABS.length][0]); return true;
  });

  // M5's "Connect in Usage" takes you to Keys and boxes (Q37)
  const baseGo = BB.acts.go;
  BB.acts.go = (arg) => { if (arg === "usage" && S.view.type !== "usage" && U.tab === "usage") { U.loading = true; setTimeout(() => { U.loading = false; if (S.view.type === "usage") BB.render(); }, 600); } baseGo(arg); };
  BB.acts.connectusage = () => { U.tab = "keys"; S.sidePanel = null; baseGo("usage"); };

  /* ---------- prototype-only switches ---------- */
  Object.assign(BB.acts, {
    u24: () => { U.proto.noUsage24h = !U.proto.noUsage24h; BB.render(); },
    ureject: () => { U.proto.rejectKey = !U.proto.rejectKey; BB.render(); },
    uboxfail: () => { U.proto.boxFails = !U.proto.boxFails; BB.render(); },
    uboxreset: () => { if (U.boxes) clearInterval(U.boxes.timer); U.boxes = null; BB.render(); },
  });
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, label, on) => `<button data-act="${act}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Usage (limits use “Plan meter” above)</span>
      ${b("u24", "Past 24h has no usage: " + (U.proto.noUsage24h ? "yes" : "no"), U.proto.noUsage24h)}
      ${b("ureject", "Next key is rejected: " + (U.proto.rejectKey ? "on" : "off"), U.proto.rejectKey)}
      ${b("uboxfail", "Box daemon install fails once: " + (U.proto.boxFails ? "on" : "off"), U.proto.boxFails)}
      ${b("uboxreset", "Reset boxes to not set up", false)}`);
  };
})();
