// M9 Computers wall: F9.1 Scan all bots and open one.
// Owner answers (2026-11-14): Q34 tiles keep the sidebar order · Q35 Private desktop and Browser bots get a tile,
// a This PC bot gets "On your screen", Off bots are listed under the grid · Q36 an idle bot shows its last frame, dimmed.
(() => {
  const S = BB.S, esc = BB.esc;
  S.wall = { eight: false, rexOff: false, noneUse: false, lost: {}, loading: false };

  /* ---------- prototype-only extra bots for the 8-computer wall (Figma F9.1 1) ---------- */
  const EXTRA = [{ id: "nova", name: "Nova", where: "thispc" }, { id: "otto", name: "Otto" }, { id: "sol", name: "Sol", where: "browser" }];
  Object.assign(BBData.avatars, { nova: "12-indigo-antenna", otto: "02-mint-sprout", sol: "06-sky-cloud" });
  const setEight = (on) => {
    BBData.bots = BBData.bots.filter((b) => !EXTRA.some((x) => x.id === b.id));
    if (on) { BBData.bots.push(...EXTRA.map((b) => ({ ...b }))); EXTRA.forEach((b) => (S.chats[b.id] = S.chats[b.id] || [])); S.wall.lost.sol = true; }
    else delete S.wall.lost.sol;
  };

  /* ---------- where each bot works (M5 "Where it works") ---------- */
  const where = (b) => {
    if (S.wall.noneUse) return "off";
    if (b.id === "pip" && !b.where) return S.wall.eight ? "browser" : "off";  // sample: Pip has no computer (Figma F9.1 2)
    return b.where || "private";
  };

  /* ---------- statuses for the extra bots and the switches (same words as the sidebar, P11) ---------- */
  const baseBots = BB.botsView;
  BB.botsView = () => baseBots().map((b) => {
    if (S.shell === "error") return b;
    if (b.id === "nova" && !S.paused.nova) return { ...b, status: "working", detail: "", time: "2m" };
    if (b.id === "otto" && !S.paused.otto) return { ...b, status: "queued", detail: "", time: "" };
    if (S.wall.lost[b.id] && b.status !== "waiting") return { ...b, status: "lost", detail: "", time: "" };
    if (b.id === "rex" && S.wall.rexOff && b.status !== "waiting") return { ...b, status: "offline", detail: "", time: "" };
    return b;
  });

  /* ---------- the tile's state (Bee Bot / Wall tile) ---------- */
  const tileState = (b) => {
    const c = S.comp && S.comp[b.id];
    if (where(b) === "thispc") return "thispc";
    if (S.shell === "error") return b.id === "rex" && S.wall.rexOff ? "offline" : "frozen";
    if (c && c.state === "control") return "control";
    if (b.status === "waiting") return "waiting";
    if (S.wall.lost[b.id] || (c && c.state === "lost")) return "lost";
    if (c && c.state === "booting") return "booting";
    if (b.status === "queued") return "queued";
    if (b.status === "paused") return "paused";
    if (b.status === "offline") return "offline";
    if (b.status === "working") return "live";
    return "idle";  // Done, Failed, Interrupted: the last frame, dimmed (Q36)
  };
  const chip = (b, st) => {
    if (st === "control") return `<span class="status waiting loud">${icon("Waiting", "ic-12")}<span class="word">You have control</span></span>`;
    const d = b.detail || (b.time && b.time !== "now" ? b.time : b.time === "now" ? "now" : "");
    return BB.statusLine({ status: b.status, detail: d });
  };
  const frame = (dim) => `<div class="ts-live${dim ? " " + dim : ""}"><span class="ts-bar"></span><span class="sk-static" style="width:75%"></span><span class="sk-static" style="width:55%"></span><span class="sk-static" style="width:75%"></span><span class="sk-static" style="width:55%"></span><span class="sk-static ts-block"></span></div>`;
  const screen = (b, st) => ({
    live: frame(""), waiting: frame(""), control: frame(""), booting: frame(""),
    idle: frame("dim-idle"), frozen: frame("dim-idle"), paused: frame("dim-paused"),
    queued: `<div class="ts-msg queued">Starts when the computer is free</div>`,
    offline: `<div class="ts-msg">${icon("Power off")}<span>Computer is off</span></div>`,
    thispc: `<div class="ts-msg">${icon("This PC")}<span>On your screen</span></div>`,
    lost: `<div class="ts-msg">${icon("Failed", "err")}<span>Lost connection</span><button class="btn ghost s" data-act="wallreconnect" data-arg="${b.id}" data-key="reconnect-${b.id}" aria-label="Reconnect to ${esc(b.name)}’s computer">Reconnect</button></div>`,
  }[st]);
  const label = (b, st) => {
    const word = st === "control" ? "you have control" : st === "thispc" ? "on your screen, " + BB.STATUS[b.status].word.toLowerCase() : BB.STATUS[b.status].word.toLowerCase();
    return `${b.name}, ${word}${b.detail && st !== "control" ? ", " + b.detail : ""}. Open chat.`;
  };
  const tile = (b) => {
    const st = tileState(b);
    return `<div class="tile ${st}" role="link" tabindex="0" data-tile="${b.id}" data-act="wallopen" data-arg="${b.id}" data-key="tile-${b.id}" aria-label="${esc(label(b, st))}">
      <div class="tile-screen" aria-hidden="true">${screen(b, st)}</div>
      <div class="tile-who">${BB.avatar(b.id, 32)}<div class="tile-tx"><span class="tile-name">${esc(b.name)}</span>${chip(b, st)}</div></div></div>`;
  };

  /* ---------- setup on the wall (same steps as F6.3) ---------- */
  const STEPS = [["Check this computer", "This PC can run computers for your bots."], ["Get the desktop image", "The system each computer starts from. You can keep using Bee Bot."], ["Start your bots’ computers", "Bots can now use a private desktop."]];
  const setupHtml = () => {
    const s = S.setup;
    const rows = STEPS.map(([t, d], i) => {
      const state = i < s.i ? "done" : i === s.i ? (s.failed ? "failed" : "working") : "blocked";
      const ic = { done: icon("Done"), working: icon("Working", "spin"), failed: icon("Failed"), blocked: '<span class="ring-s"></span>' }[state];
      const desc = state === "blocked" ? `Waits for: ${STEPS[i - 1][0]}` : d;
      return `<li class="setup-row ${state}">${ic}<div class="tx"><b>${state === "failed" ? "This PC can’t run computers for bots yet." : t}</b>${state === "failed" ? `<div class="actions"><button class="btn secondary s" data-act="setupretry" data-key="setup-retry">Try again</button><button class="btn ghost s" data-act="soon" data-arg="Details (engineering to supply the real reason)">Details</button></div>` : `<span class="caption">${desc}</span>`}</div><span class="caption">${state === "done" ? s.times[i] || "" : state === "working" ? `<span data-setup-t>0:0${s.t || 0}</span>` : ""}</span></li>`;
    }).join("");
    return `<div class="wall-setup" aria-live="polite"><div class="setup-head"><b>Setting up computers</b><span class="caption">${s.failed ? "Needs your help" : `${Math.min(s.i + 1, 3)} of 3`}</span></div><ol class="setup-list">${rows}</ol></div>`;
  };
  // When setup finishes while the wall is open, the tiles appear (Figma: F9.1 6 → F9.1 2)
  BB.beforeRender.push(() => {
    if (S.view.type === "computers" && S.setup && S.setup.i >= STEPS.length) { S.proto.computers = true; S.setup = null; setTimeout(() => BB.toast("Computers are set up"), 0); }
  });

  /* ---------- the page ---------- */
  const empty = (ic, title, body, act, btn) => `<div class="empty wall-empty"><span class="ring">${icon(ic, "ic-20")}</span><h2>${title}</h2><p>${body}</p><button class="btn primary l" data-act="${act}" data-key="wall-empty-btn">${icon("Add")}${btn}</button></div>`;
  BB.views.computers = () => {
    const bots = BB.botsView();
    const withPc = bots.filter((b) => where(b) !== "off"), without = bots.filter((b) => where(b) === "off");
    const waiting = withPc.filter((b) => tileState(b) === "waiting").length;
    const n = withPc.length;
    const loading = S.wall.loading || S.shell === "loading";
    let sub = "";
    if (!loading && S.proto.computers && n) sub = S.shell === "error" ? `${n} ${n === 1 ? "computer" : "computers"} · screens last updated 2m ago` : `${n} ${n === 1 ? "computer" : "computers"}${waiting ? ` · ${waiting} waiting on you` : ""}`;
    const head = `<header class="page-head">${BB.narrowStart()}<h1>Computers</h1>${sub ? `<span class="wall-sub">${sub}</span>` : ""}</header>`;
    let body;
    if (loading) body = `<div class="wall-grid" aria-busy="true" aria-label="Loading computers">${(n ? withPc : [1, 2, 3, 4]).map(() => `<span class="sk wall-sk"></span>`).join("")}</div>`;
    else if (!S.proto.computers && !S.setup) body = empty("Private desktop", "Computers aren’t set up yet", "A private desktop gives each bot a computer of its own, apart from yours. You set it up once.", "setupgo", "Set up computers");
    else if (!S.proto.computers) body = setupHtml();
    else if (!n) body = empty("Computers", "No bot uses a computer yet", "Choose Private desktop or Browser when you create or edit a bot.", "newbot", "New bot");
    else body = `<div class="wall-grid" role="list" aria-label="Computers">${withPc.map((b) => `<div role="listitem">${tile(b)}</div>`).join("")}</div>${without.length ? `<p class="wall-none">No computer: ${without.map((b) => esc(b.name)).join(", ")}</p>` : ""}`;
    return head + `<div class="scroll wall">${body}</div>`;
  };

  /* ---------- actions ---------- */
  const baseGo = BB.acts.go;
  BB.acts.go = (arg) => {
    if (arg === "computers" && S.view.type !== "computers" && S.shell !== "error") { S.wall.loading = true; setTimeout(() => { S.wall.loading = false; if (S.view.type === "computers") BB.render(); }, 700); }
    baseGo(arg);
  };
  Object.assign(BB.acts, {
    // Open the bot's chat with its computer showing (F9.1 step 4). This PC bots go to the chat; the Live banner already shows.
    wallopen: (id, el, e) => {
      if (e && e.target.closest("[data-act='wallreconnect']")) return;
      const b = BBData.bots.find((x) => x.id === id);
      baseGo("chat:" + id);
      if (b && where(b) !== "thispc") BB.acts.computer();
    },
    wallreconnect: (id) => {
      delete S.wall.lost[id]; if (S.comp[id]) S.comp[id].state = "booting"; else S.comp[id] = { state: "booting", tab: "Screen", last: BB.now() };
      BB.say(`Reconnecting to ${BB.bot(id).name}’s computer`); BB.render();
      setTimeout(() => { if (S.comp[id] && S.comp[id].state === "booting") S.comp[id].state = S.runs[id] ? "live" : "idle"; BB.render(); }, 2000);
    },
    walllose: () => { S.wall.lost.max = true; BB.render(); },
  });

  /* ---------- keyboard: arrow keys move around the grid, Enter opens (wall tile spec) ---------- */
  BB.keys.push((e, mod) => {
    if (S.view.type !== "computers" || mod || S.overlay) return false;
    const cur = e.target.closest && e.target.closest(".tile"); if (!cur || e.target !== cur) return false;
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); BB.acts.wallopen(cur.dataset.tile); return true; }
    const tiles = [...document.querySelectorAll(".wall .tile")], i = tiles.indexOf(cur);
    const cols = tiles.filter((t) => t.offsetTop === tiles[0].offsetTop).length || 1;
    const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
    if (step === undefined) return false;
    const n = tiles[i + step]; if (n) n.focus(); e.preventDefault(); return true;
  });

  /* ---------- This PC: Nova on your screen shows the app-wide Live banner (F6.2 3) ---------- */
  const baseBanner = BB.banner;
  BB.banner = () => {
    const h = baseBanner();
    const nova = S.wall.eight && S.shell !== "error" && !S.paused.nova && BB.bot("nova");
    if (!nova || h.includes("using your screen")) return h;
    return h + `<div class="banner live" role="status">${icon("This PC")}<span class="t">Nova is using your screen</span><span>You can take control at any time.</span><span class="spacer"></span><button class="btn secondary" data-act="go" data-arg="chat:nova">Watch</button></div>`;
  };

  /* ---------- prototype-only switches ---------- */
  Object.assign(BB.acts, {
    walleight: () => { S.wall.eight = !S.wall.eight; setEight(S.wall.eight); BB.render(); },
    wallrexoff: () => { S.wall.rexOff = !S.wall.rexOff; BB.render(); },
    wallnone: () => { S.wall.noneUse = !S.wall.noneUse; BB.render(); },
    wallload: () => { S.wall.loading = true; BB.render(); setTimeout(() => { S.wall.loading = false; BB.render(); }, 1500); },
  });
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, label, on) => `<button data-act="${act}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Computers wall</span>
      ${b("walleight", "8 computers (adds Nova, Otto, Sol): " + (S.wall.eight ? "on" : "off"), S.wall.eight)}
      ${b("wallrexoff", "Rex’s computer is off: " + (S.wall.rexOff ? "yes" : "no"), S.wall.rexOff)}
      ${b("walllose", "Lose Max’s connection", false)}
      ${b("wallnone", "No bot uses a computer: " + (S.wall.noneUse ? "yes" : "no"), S.wall.noneUse)}
      ${b("wallload", "Show the wall loading", false)}`);
  };
})();
