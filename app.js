// Bee Bot prototype core: state, app shell (M1), theme, keyboard, toasts, announcements.
// Views register in BB.views; actions in BB.acts; overlays in BB.overlays. Everything renders from BB.S.
window.BB = {
  views: {}, acts: {}, keys: [], overlays: {}, afterRender: [], beforeRender: [], onAnswered: [], onScenario: [],
  S: {
    view: { type: "chat", id: "ada" },  // opens where the owner left off (Q23)
    scenario: "many",                    // many | one | none (prototype states)
    shell: "normal",                     // normal | loading | nobots | error
    meter: "normal",                     // normal | near | limit | unknown
    nyLoading: false,
    items: BBData.needsYou(),
    answered: {},                        // itemId -> "allowed" | "denied" | "always" | "expired"
    collapsed: false, drawer: false, overlay: null,
    theme: "light",
    settings: { width: "Default", text: "Default", density: "Comfortable", sounds: { waiting: true, failed: true, finished: false }, volume: "Normal" },
    chats: {}, runs: {}, ends: {}, paused: {}, drafts: {}, prefs: {}, allowed: {}, held: {},
    proto: { adaCard: "command", failNext: false, computers: true },
  },
};
const S = BB.S;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
BB.esc = esc;
BB.now = () => { const d = new Date(); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`; };

/* ---------- theme ---------- */
BB.setTheme = (t) => {
  S.theme = t;
  if (t === "system") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
  try { localStorage.setItem("bb-theme", t); } catch (e) {}
};
try { const t = localStorage.getItem("bb-theme"); S.theme = t === "dark" || t === "system" ? t : "light"; } catch (e) {}

/* ---------- derived data ---------- */
const REASON = { command: "command", continuation: "keep working", open: "more access", handoff: "hand-off" };  // short, so the sidebar row never cuts the reason (heuristic review 2026-11-14)
BB.blocked = () => S.items.filter((i) => i.group === "blocked");
BB.bot = (id) => BBData.bots.find((b) => b.id === id);
BB.botsView = () => {
  if (S.shell === "nobots") return [];
  const base = {
    ada: { status: "done", time: "4m" }, max: { status: "done", time: "12m", unread: true }, juno: { status: "working", time: "1m" },
    rex: S.scenario === "many" ? { status: "failed", detail: "tests broke", time: "1h", unread: true } : { status: "done", time: "1h", unread: true },
    pip: { status: "done", time: "2h" },
  };
  return BBData.bots.map((b) => {
    let r = { ...b, ...(base[b.id] || { status: "done" }) };
    const end = S.ends[b.id];
    if (end === "interrupted") r = { ...r, status: "interrupted", detail: "", time: "now" };
    if (end === "failed") r = { ...r, status: "failed", detail: S.endDetail && S.endDetail[b.id] || "", time: "now" };
    if (end === "done") r = { ...r, status: "done", detail: "", time: "now" };
    if (S.runs[b.id]) r = { ...r, status: "working", detail: "", time: "now" };
    if (S.rrun && S.rrun[b.id]) r = { ...r, status: "working", detail: S.rrun[b.id], time: "now" };  // a routine running (M7)
    if (S.paused[b.id]) r = { ...r, status: "paused", detail: "", time: "" };
    if (S.comp && S.comp[b.id] && S.comp[b.id].state === "control") r = { ...r, status: "waiting", detail: "you have control", time: "now" };
    const it = BB.blocked().find((i) => i.bot === b.id);
    if (it) r = { ...r, status: "waiting", detail: REASON[it.type], time: it.age || "4m" };
    if (S.read && S.read[b.id]) r.unread = false;
    if (S.shell === "error") r = { ...r, status: "offline", detail: "", time: "" };
    return r;
  });
};

/* ---------- small renderers ---------- */
BB.avatarFile = (id) => BBData.avatars[id] || BBData.avatarSet[0];
BB.avatar = (id, size = 20, dot) => {
  const tight = size <= 24 ? " tight" : "";
  const url = `avatars/${BB.avatarFile(id)}.png`;
  return `<span class="avatar av-${size}${tight}" style="background-image:url('${url}')" aria-hidden="true">${dot ? `<span class="sdot" style="background:var(${dot})"></span>` : ""}</span>`;
};
BB.youAvatar = (size = 24) => `<span class="avatar you-av av-${size}" aria-hidden="true">S</span>`;
const STATUS = BB.STATUS = {
  waiting: { word: "Waiting on you", icon: "Waiting", loud: true },
  working: { word: "Working", icon: "Working" },
  done: { word: "Done", icon: "Done" },
  failed: { word: "Failed", icon: "Failed", loud: true },
  paused: { word: "Paused", icon: "Paused" },
  interrupted: { word: "Interrupted", icon: "Stop" },
  offline: { word: "Offline", icon: "Offline" },
  lost: { word: "Lost connection", icon: "Offline" },
};
BB.statusLine = (b) => {
  const s = STATUS[b.status];
  const spin = b.status === "working" ? " spin" : "";
  return `<span class="status ${b.status}${s.loud ? " loud" : ""}">${icon(s.icon, "ic-12" + spin)}<span class="word">${s.word}</span>${b.detail ? `<span>· ${esc(b.detail)}</span>` : ""}</span>`;
};
BB.dotVar = (st) => ({ waiting: "--bb-color-status-waiting", working: "--bb-color-status-success", done: "--bb-color-status-success", failed: "--bb-color-status-error" }[st] || "--bb-color-status-neutral");
BB.logo = () => `<span class="logo"><svg viewBox="0 0 64 64" shape-rendering="crispEdges" aria-hidden="true">
  <path style="fill:var(--bb-color-logo-head)" d="M17 2H22V7H17ZM42 2H47V7H42ZM22 7H27V12H22ZM37 7H42V12H37ZM12 12H52V17H12ZM7 17H57V22H7ZM7 22H17V27H7ZM22 22H42V27H22ZM47 22H57V27H47ZM7 27H17V32H7ZM22 27H42V32H22ZM47 27H57V32H47ZM2 32H62V37H2ZM7 42H57V47H7ZM12 52H52V57H12ZM12 57H17V62H12ZM27 57H37V62H27ZM47 57H52V62H47Z"/>
  <path style="fill:var(--bb-color-logo-visor)" d="M17 22H22V27H17ZM42 22H47V27H42ZM17 27H22V32H17ZM42 27H47V32H42ZM7 37H57V42H7ZM7 47H57V52H7Z"/>
</svg>Bee Bot</span>`;
BB.keysHtml = (list) => `<span class="keys">${list.map((k) => `<span class="key">${esc(k)}</span>`).join("")}</span>`;
const isCur = (type, id) => S.view.type === type && (id === undefined || S.view.id === id);

/* ---------- sidebar ---------- */
function themeSwitch() {
  const opts = [["light", "Light", "Light"], ["dark", "Dark", "Dark"], ["system", "System theme", "Match system"]];
  return `<div class="seg icons" role="radiogroup" aria-label="Theme">${opts.map(([v, ic, tip]) =>
    `<button role="radio" aria-checked="${S.theme === v}" data-act="theme" data-arg="${v}" data-tip="${tip}" aria-label="${tip}" data-key="theme-${v}">${icon(ic)}</button>`).join("")}</div>`;
}
function meter() {
  const m = { normal: ["Plan · 62% of this week", 62, ""], near: ["81% used · resets Mon 09:00", 81, ""], limit: ["Limit reached · resets Mon 09:00", 100, "--bb-color-status-error"], unknown: ["Not checked yet", 0, ""] }[S.meter];
  return `<div class="meter"><div class="lab"${S.meter === "limit" ? ' style="color:var(--bb-color-text-error)"' : ""}>${m[0]}</div><div class="track"><div class="fill" style="width:${m[1]}%${m[2] ? `;background:var(${m[2]})` : ""}"></div></div></div>`;
}
function footer() {
  const eng = S.shell === "error" ? `<div class="engine error">${icon("Failed")}Can’t reach Claude</div>`
    : S.shell === "loading" ? `<div class="engine">${icon("Working", "spin")}Connecting to Claude…</div>`
    : `<div class="engine">${icon("Done")}Claude ready</div>`;
  return `<div class="sb-foot">${eng}${meter()}<div class="foot-controls">${themeSwitch()}<span class="spacer"></span>
    <button class="icon-btn" data-act="go" data-arg="settings" aria-label="Settings" data-tip="Settings" data-key="gear" ${isCur("settings") ? 'aria-current="page"' : ""}>${icon("Settings")}</button></div></div>`;
}
function sidebarFull() {
  const n = BB.blocked().length;
  const bots = BB.botsView();
  const nav = (id, ic, label, extra = "") => `<button class="nav-item" data-act="go" data-arg="${id}" data-key="nav-${id}" ${isCur(id) ? 'aria-current="page"' : ""}>${icon(ic)}<span class="label">${label}</span>${extra}</button>`;
  let list = nav("needs", "Needs you", "Needs you", n ? `<span class="count waiting" aria-label="${n} ${n === 1 ? "item needs" : "items need"} you">${n}</span>` : "");
  list += `<div class="gap-8"></div><div class="sec-head"><span class="label">Bots</span><button class="icon-btn s" data-tip="New bot" aria-label="New bot" data-act="newbot" data-key="new-bot">${icon("Add")}</button></div>`;
  if (S.shell === "loading") list += [1, 2, 3, 4, 5].map(() => `<div class="sk-row"><span class="sk c"></span><span class="sk" style="flex:1;height:28px"></span></div>`).join("");
  else if (!bots.length) list += `<div class="empty-line">No bots yet</div>`;
  else list += bots.map((b) => `<button class="bot-row" data-row data-act="go" data-arg="chat:${b.id}" data-key="bot-${b.id}" ${isCur("chat", b.id) ? 'aria-current="page"' : ""}
      aria-label="${b.name}, ${STATUS[b.status].word.toLowerCase()}${b.detail ? ", " + b.detail : ""}${b.unread ? ", unread" : ""}">
      ${BB.avatar(b.id, 20)}<span class="lines"><span class="l1"><span class="name">${esc(b.name)}</span>${b.time ? `<span class="time">${b.time}</span>` : ""}${b.unread ? '<span class="dot-unread"></span>' : ""}</span>${BB.statusLine(b)}</span></button>`).join("");
  list += `<div class="gap-8"></div><div class="sec-head"><span class="label">Rooms</span><button class="icon-btn s" data-tip="New room" aria-label="New room" data-act="newroom" data-key="new-room">${icon("Add")}</button></div>`;
  if (S.shell === "loading") list += [1, 2].map(() => `<div class="sk-row"><span class="sk c"></span><span class="sk" style="flex:1;height:16px"></span></div>`).join("");
  else if (S.shell === "nobots" || !BBData.rooms.length) list += `<div class="empty-line">No rooms yet</div>`;
  else list += BBData.rooms.map((r) => `<button class="room-row" data-row data-act="go" data-arg="room:${r.id}" data-key="room-${r.id}" ${isCur("room", r.id) ? 'aria-current="page"' : ""}>${icon("Room")}<span class="label">${r.name}</span>${r.unread ? '<span class="dot-unread" aria-label="unread"></span>' : ""}</button>`).join("");
  list += `<div class="gap-8"></div>` + nav("computers", "Computers", "Computers") + nav("usage", "Usage", "Usage") + nav("audit", "Audit", "Audit");
  const close = `<button class="icon-btn narrow-only" data-act="drawer" data-arg="0" aria-label="Close sidebar" data-key="drawer-close">${icon("Close")}</button>`;
  return `<nav class="sidebar" aria-label="Sidebar"><div class="sb-head">${BB.logo()}<span class="spacer"></span>
    <button class="icon-btn wide-only" data-act="collapse" aria-label="Collapse sidebar" data-tip="Collapse sidebar · Ctrl B" data-tip-pos="below" data-key="collapse">${icon("Sidebar")}</button>${close}</div>
    <div class="sb-list">${list}</div>${footer()}</nav>`;
}
function sidebarRail() {
  const n = BB.blocked().length;
  const bots = BB.botsView();
  return `<nav class="sidebar" aria-label="Sidebar"><div class="rail">
    <button class="icon-btn" data-act="collapse" aria-label="Expand sidebar" data-tip="Expand sidebar · Ctrl B" data-tip-pos="right" data-key="collapse">${icon("Sidebar")}</button>
    <button class="icon-btn" data-act="go" data-arg="needs" aria-label="Needs you${n ? `, ${n} waiting` : ""}" data-tip="Needs you" data-tip-pos="right" data-key="nav-needs">${icon("Needs you")}</button>
    ${n ? `<span class="count waiting">${n}</span>` : ""}
    ${bots.map((b) => `<button data-row data-act="go" data-arg="chat:${b.id}" data-key="bot-${b.id}" aria-label="${b.name}, ${STATUS[b.status].word}" data-tip="${b.name} · ${STATUS[b.status].word}${b.detail ? " · " + b.detail : ""}" data-tip-pos="right">${BB.avatar(b.id, 24, BB.dotVar(b.status))}</button>`).join("")}
    <span class="spacer"></span>
    <div class="rail-foot">${["Computers", "Usage", "Audit"].map((p) => `<button class="icon-btn" data-act="go" data-arg="${p.toLowerCase()}" aria-label="${p}" data-tip="${p}" data-tip-pos="right">${icon(p)}</button>`).join("")}
    <button class="icon-btn" data-act="go" data-arg="settings" aria-label="Settings" data-tip="Settings" data-tip-pos="right">${icon("Settings")}</button></div>
  </div></nav>`;
}
// Narrow-window header start: sidebar button + Needs you count (F1.3)
BB.narrowStart = () => {
  const n = BB.blocked().length;
  return `<button class="icon-btn narrow-only" data-act="drawer" data-arg="1" aria-label="Open sidebar" data-key="drawer-open">${icon("Sidebar")}</button>
    <button class="icon-btn narrow-only" style="width:auto;padding:0 6px;gap:4px" data-act="go" data-arg="needs" aria-label="Needs you${n ? `, ${n} ${n === 1 ? "item needs" : "items need"} you` : ""}">${icon("Needs you")}${n ? `<span class="count waiting">${n}</span>` : ""}</button>
    <span class="narrow-only" style="width:1px;height:20px;background:var(--bb-color-border-subtle);margin:0 4px"></span>`;
};
BB.banner = () => S.shell === "error" ? `<div class="banner" role="alert">${icon("Failed")}<span class="t">Can’t reach Claude</span><span>Bots are paused until it’s back.</span><span class="spacer"></span>
  <button class="btn secondary" data-act="shell" data-arg="normal">Try again</button><button class="btn ghost" data-act="soon" data-arg="Engine details">Details</button></div>` : "";

/* ---------- render ---------- */
BB.panel = () => "";  // the side panel slot (M3 Always allowed, M5 bot panel) fills this
BB.render = () => {
  BB.beforeRender.forEach((f) => f());
  const keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
  const app = document.getElementById("app");
  app.className = "app" + (S.collapsed ? " collapsed" : "") + (S.drawer ? " drawer-open" : "");
  const view = (BB.views[S.view.type] || BB.views.placeholder)();
  app.innerHTML = (S.collapsed ? sidebarRail() : sidebarFull()) + `<main class="main" id="main">${BB.banner()}${view}</main>` + BB.panel();
  document.getElementById("layer").innerHTML = (S.drawer ? `<div class="overlay narrow-only" data-act="drawer" data-arg="0"></div>` : "") + (S.overlay ? BB.overlays[S.overlay]() : "");
  if (keep) { const el = document.querySelector(`[data-key="${keep}"]`); if (el) { el.focus({ preventScroll: true }); if (el.setSelectionRange && el.value !== undefined) { const l = el.value.length; try { el.setSelectionRange(l, l); } catch (e) {} } } }
  BB.afterRender.forEach((f) => f());
  BB.renderProto();
};

/* ---------- toasts, announcements ---------- */
BB.toast = (msg, action) => {
  const w = document.getElementById("toasts");
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status");
  t.innerHTML = `${icon("Done", "ok")}<span class="msgt">${esc(msg)}</span>${action ? `<button class="btn ghost s undo">${esc(action.label)}</button>` : ""}<button class="icon-btn s close" aria-label="Dismiss">${icon("Close")}</button>`;
  t.querySelector(".close").onclick = () => t.remove();
  if (action) t.querySelector(".undo").onclick = () => { t.remove(); action.run(); };
  w.appendChild(t); setTimeout(() => t.remove(), action ? 8000 : 5000);
  return t;
};
BB.say = (msg, urgent) => { const el = document.getElementById(urgent ? "live-assertive" : "live-polite"); el.textContent = ""; setTimeout(() => (el.textContent = msg), 50); };

/* ---------- actions ---------- */
Object.assign(BB.acts, {
  theme: (v) => { BB.setTheme(v); BB.render(); },
  go: (arg) => {
    const [type, id] = arg.includes(":") ? arg.split(":") : [arg];
    S.view = { type, id }; S.drawer = false; S.overlay = null; S.sidePanel = null; S.menu = null;
    if (type === "chat") (S.read = S.read || {})[id] = true;  // the Unread dot clears when the owner opens the chat (F1.1)
    if (type === "needs" && S.shell !== "error") { S.nyLoading = true; setTimeout(() => { S.nyLoading = false; BB.render(); }, 700); }
    BB.render();
  },
  collapse: () => { S.collapsed = !S.collapsed; BB.render(); },
  drawer: (v) => { S.drawer = v === "1"; BB.render(); if (S.drawer) { const c = document.querySelector('[data-key="drawer-close"]'); c && c.focus(); } else { const o = document.querySelector('[data-key="drawer-open"]'); o && o.focus(); } },
  shell: (v) => { S.shell = v; if (v === "loading") setTimeout(() => { if (S.shell === "loading") { S.shell = "normal"; BB.render(); } }, 2500); BB.render(); },
  overlay: (v) => { S.overlay = v || null; BB.render(); },
  soon: (what) => BB.toast(`${what} is designed in a later module (prototype)`),
  meter: (v) => { S.meter = v; BB.render(); },
  scenario: (v) => {
    S.scenario = v; S.answered = {}; S.ends = {}; S.runs = {};
    const all = BBData.needsYou();
    S.items = v === "many" ? all : v === "one" ? all.filter((i) => i.id === "ada-cmd") : [];
    BB.onScenario.forEach((f) => f());
    BB.render();
  },
  protoset: (arg) => { const [k, v] = arg.split(":"); S.proto[k] = v === "true" ? true : v === "false" ? false : v; BB.onScenario.forEach((f) => f(k)); BB.render(); },
});
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
  const f = BB.acts[el.dataset.act]; if (f) { e.preventDefault(); f(el.dataset.arg, el, e); }
});

/* ---------- keyboard (principle 9) ---------- */
const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.target.isContentEditable;
document.addEventListener("keydown", (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === "k") { e.preventDefault(); BB.acts.overlay(S.overlay === "palette" ? "" : "palette"); return; }
  if (e.key === "Escape") {
    if (S.overlay) { BB.acts.overlay(""); return; }
    if (S.menu) { S.menu = null; BB.render(); return; }
    if (S.dialog) { S.dialog = null; BB.render(); return; }
    if (S.fullscreen) { S.fullscreen = false; BB.render(); return; }
    if (e.target && e.target.id === "mem-edit" && BB.acts.memcancel) { BB.acts.memcancel(); return; }  // Esc cancels an edit before it closes the panel
    if (S.sidePanel) { S.sidePanel = null; BB.render(); return; }
    if (S.drawer) { BB.acts.drawer("0"); return; }
  }
  if (S.overlay === "palette") return; // the palette handles its own keys
  for (const h of BB.keys) if (h(e, mod)) return;
  if (mod && !e.shiftKey && e.key.toLowerCase() === "b") { e.preventDefault(); BB.acts.collapse(); return; }
  if (mod && e.key === "1") { e.preventDefault(); BB.acts.go("needs"); return; }
  if (typing(e) || mod || e.altKey) return;
  if (e.key === "?") { e.preventDefault(); BB.acts.overlay("sheet"); return; }
  if (e.key === "j" || e.key === "k") {
    const rows = [...document.querySelectorAll(".sidebar [data-row]")]; if (!rows.length) return;
    const i = rows.indexOf(document.activeElement);
    const n = e.key === "j" ? Math.min(rows.length - 1, i + 1) : Math.max(0, i < 0 ? 0 : i - 1);
    rows[n].focus(); e.preventDefault();
  }
});

/* ---------- prototype states menu (prototype only) ---------- */
BB.renderProto = () => {
  const b = (act, arg, label, on) => `<button data-act="${act}" data-arg="${arg}" aria-pressed="${!!on}">${label}</button>`;
  const P = S.proto;
  document.getElementById("proto-panel").innerHTML = `<b>Prototype only</b>
    <span class="caption">App shell</span>
    ${b("shell", "normal", "Normal", S.shell === "normal")}${b("shell", "loading", "Loading (connecting)", S.shell === "loading")}
    ${b("shell", "nobots", "No bots yet", S.shell === "nobots")}${b("shell", "error", "Engine error (offline)", S.shell === "error")}
    <span class="caption">Needs you (resets chats)</span>
    ${b("scenario", "many", "Many items", S.scenario === "many")}${b("scenario", "one", "One item", S.scenario === "one")}${b("scenario", "none", "Nothing needs you", S.scenario === "none")}
    <span class="caption">Chat</span>
    ${b("protoset", "adaCard:command", "Ada asks to run a command", P.adaCard === "command")}${b("protoset", "adaCard:handoff", "Ada needs a hand-off", P.adaCard === "handoff")}
    ${b("protoset", "failNext:" + !P.failNext, "Next run fails: " + (P.failNext ? "on" : "off"), P.failNext)}
    <span class="caption">Computer</span>
    ${b("protoset", "computers:" + !P.computers, "Computers set up: " + (P.computers ? "yes" : "no"), !P.computers)}
    ${b("protoset", "setupFails:" + !P.setupFails, "Setup fails once: " + (P.setupFails ? "on" : "off"), P.setupFails)}
    ${b("protoset", "adaThisPC:" + !P.adaThisPC, "Ada uses This PC: " + (P.adaThisPC ? "yes" : "no"), P.adaThisPC)}
    ${b("complost", "", "Lose the connection (open panel)", false)}
    <span class="caption">Bot panels</span>
    ${b("protoset", "loginFails:" + !P.loginFails, "Next login fails: " + (P.loginFails ? "on" : "off"), P.loginFails)}
    <span class="caption">Plan meter</span>
    ${b("meter", "normal", "Normal", S.meter === "normal")}${b("meter", "near", "Near limit", S.meter === "near")}${b("meter", "limit", "At limit", S.meter === "limit")}${b("meter", "unknown", "Not checked yet", S.meter === "unknown")}`;
};

/* ---------- usability test mode (prototype only) ----------
   Test mode hides the states menu so participants never see it. Turn it on with ?test in the link,
   or with Ctrl+Alt+U (Ctrl+Option+U on Mac), which this browser remembers until pressed again.
   In test mode, Ctrl+Alt+M shows the menu for the moderator. ?test starts in Light; ?test&theme=dark in Dark. */
(() => {
  const root = document.documentElement, params = new URLSearchParams(location.search);
  let stored = false; try { stored = localStorage.getItem("bb-test") === "1"; } catch (e) {}
  if (params.has("test")) S.theme = params.get("theme") === "dark" ? "dark" : "light";
  root.classList.toggle("test-mode", params.has("test") || stored);
  document.addEventListener("keydown", (e) => {
    if (!((e.ctrlKey || e.metaKey) && e.altKey)) return;
    if (e.code === "KeyM" && root.classList.contains("test-mode")) {
      e.preventDefault(); e.stopImmediatePropagation(); root.classList.toggle("show-proto");
    } else if (e.code === "KeyU") {
      e.preventDefault(); e.stopImmediatePropagation();
      const on = !root.classList.contains("test-mode");
      root.classList.toggle("test-mode", on); root.classList.remove("show-proto");
      try { on ? localStorage.setItem("bb-test", "1") : localStorage.removeItem("bb-test"); } catch (err) {}
      BB.toast(on ? "Test mode on: the states menu is hidden" : "Test mode off");
    }
  }, true);
})();

BB.start = () => BBIcons.ready.then(() => { BB.setTheme(S.theme); BB.onScenario.forEach((f) => f()); BB.render(); });
