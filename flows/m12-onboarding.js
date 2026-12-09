// M12 Onboarding: F12.1 First launch (v2, owner redesign 2026-11-14) and F12.2 Empty app.
// v2: loading → welcome → engine → download ("I already have it" skips) → install check → log in → connection hub (animated)
// → API key (optional, skip) → terms (I agree) → start from an example → bot in 3 steps + review → chat.
// Owner answers: Q40 Claude or Codex · Q41 an example fills the bot · Q43 terms with "I agree" · Q44 hub nodes · Q45 key matches the engine, bot in steps.
(() => {
  const S = BB.S, esc = BB.esc;
  S.onb = null;   // null = the app; otherwise the first-launch state
  S.fresh = null; // backup of the sample world while the prototype pretends to be a fresh install
  const P = { engineFails: false, claude: "ready" };   // prototype-only switches
  const STARTERS = [
    { id: "reviewer", label: "Code reviewer", desc: "Reviews pull requests carefully and explains each change it asks for.", icon: "Edit file", name: "Ada", pers: "Reviews pull requests carefully. Explains each change it asks for.", avatar: "01-blue-headphones" },
    { id: "notes", label: "Release notes writer", desc: "Writes clear release notes from the changelog and merged pull requests.", icon: "File", name: "Max", pers: "Writes clear release notes from the changelog and merged pull requests.", avatar: "03-orange-pocket" },
    { id: "checker", label: "Site checker", desc: "Checks the site for broken links and pages that don’t load.", icon: "Browse", name: "Pip", pers: "Checks the site for broken links and pages that don’t load, and tells you what it found.", avatar: "05-pink-bow" },
  ];
  const WHERE = [["private", "Private desktop", "A desktop of its own, apart from your computer.", "Private desktop"], ["browser", "Browser", "Only a browser, apart from your computer.", "Browse"], ["thispc", "This PC", "Uses your own screen, files and apps. You agree first.", "This PC"], ["off", "Off", "No computer. The bot only chats and edits files in its folder.", "Power off"]];
  const AV = (file) => `avatars/${file}.png`;
  const ENG = { claude: { tool: "Claude Code", ver: "2.1.322", install: "npm install -g @anthropic-ai/claude-code", login: "claude", account: "Claude", key: "Anthropic", prefix: "sk-ant-" },
                codex: { tool: "Codex", ver: "0.48", install: "npm install -g @openai/codex", login: "codex login", account: "ChatGPT", key: "OpenAI", prefix: "sk-" } };
  const reduced = () => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } };

  /* ---------- fresh install: no bots, rooms or requests (restorable) ---------- */
  const goFresh = () => {
    if (!S.fresh) S.fresh = { bots: BBData.bots.slice(), rooms: BBData.rooms.slice(), items: S.items.slice() };
    BBData.bots = []; BBData.rooms = []; S.items = []; S.shell = "normal"; S.sidePanel = null; S.view = { type: "chat", id: null };
  };
  const restore = () => { if (!S.fresh) return; BBData.bots = S.fresh.bots; BBData.rooms = S.fresh.rooms; S.items = S.fresh.items; S.fresh = null; S.onb = null; S.view = { type: "chat", id: "ada" }; };

  /* ---------- building blocks ---------- */
  const steps = (n) => `<div class="onb-steps" role="progressbar" aria-valuemin="0" aria-valuemax="6" aria-valuenow="${n}" aria-label="Step ${n} of 6">${[1, 2, 3, 4, 5, 6].map((i) => `<i class="${i <= n ? "on" : ""}"></i>`).join("")}</div>`;
  const card = ({ step, stepLine, title, body, content, foot, wide }) => `<section class="onb-card${wide ? " wide" : ""}" aria-labelledby="onb-t">
      ${step ? `${steps(step)}<span class="caption">${stepLine || `Step ${step} of 6`}</span>` : ""}<h1 id="onb-t" tabindex="-1">${title}</h1>${body ? `<p class="onb-body">${body}</p>` : ""}
      <div class="onb-content">${content || ""}</div><div class="onb-foot">${foot}</div></section>`;
  const btn = (cls, act, label, key, extra = "") => `<button class="btn ${cls}" data-act="${act}" data-key="${key}" ${extra}>${label}</button>`;
  const back = (to) => `${btn("ghost", "onbgo", "Back", "onb-back", `data-arg="${to}"`)}<span class="spacer"></span>`;
  const codeBlock = (cmd) => `<div class="code-block"><div class="cb-head"><span class="caption">Terminal</span><button class="icon-btn s" data-act="onbcopy" data-arg="${esc(cmd)}" aria-label="Copy the command">${icon("Copy")}</button></div><pre>${esc(cmd)}</pre></div>`;
  const problem = (msg) => `<div class="inline-error" role="alert">${icon("Failed")}<div><span>${msg}</span></div></div>`;
  const rcard = (group, val, sel, label, desc, ic, badge) => `<button class="rcard" role="radio" aria-checked="${sel}" data-act="${group}" data-arg="${val}" data-key="${group}-${val}"><span class="rdot"></span>${icon(ic)}<span class="tx"><b>${label}</b><span class="caption">${desc}</span>${badge ? '<span class="badge brand">Recommended</span>' : ""}</span></button>`;

  /* ---------- the connection hub (Bee Bot / Connection hub, Q44) ---------- */
  // v3 (2026-11-15): two app badges in dashed orbits, checks as chips on the orbits; dots travel between the badges, which join when connected.
  const NODES = [["computer", "tl", "This PC"], ["engine", "tr", "Terminal"], ["bots", "bl", "Bot"], ["desktops", "br", "Private desktop"]];
  const glyph = () => BB.logo().replace('<span class="logo">', '<span class="logo glyph">').replace("</svg>Bee Bot</span>", "</svg></span>");
  const hub = (o) => {
    const h = o.hub, E = ENG[o.engine], st = o.hubState;
    const label = { engine: E.tool, computer: "Your computer", desktops: "Computers", bots: "Your bots" };
    const alt = `Bee Bot and ${E.tool}: ${st === "connected" ? "connected" : st === "problem" ? "not connected" : "connecting"}. ` + NODES.map(([k]) => `${label[k]}: ${{ pending: "waiting", active: "checking", done: "connected", error: "problem", later: "set up later" }[h[k]]}`).join(", ");
    const note = (k) => k === "engine" && h[k] === "active" ? '<span class="n">Checking</span>' : k === "engine" && h[k] === "error" ? '<span class="n err">Not logged in</span>' : h[k] === "later" ? '<span class="n">Set up later</span>' : "";
    const mark = (k) => ({ active: icon("Working", "spin"), done: `<span class="ok">${icon("Done")}</span>`, error: `<span class="bad">${icon("Failed")}</span>` }[h[k]] || "");
    return `<div class="hub v3 ${st}" role="img" aria-label="${esc(alt)}">
      <svg viewBox="0 0 440 300" aria-hidden="true"><circle class="orbit" cx="176" cy="150" r="128"/><circle class="orbit r" cx="264" cy="150" r="128"/></svg>
      ${NODES.map(([k, pos, ic]) => `<span class="hub-chip ${pos} ${h[k]}">${icon(ic)}<span>${esc(label[k])}</span>${note(k)}${mark(k)}</span>`).join("")}
      <span class="hub-badge eng${h.engine === "error" ? " err" : ""}">${icon("Terminal")}</span>
      <span class="hub-badge bee">${glyph()}</span>
      ${st === "connected" ? `<span class="hub-joined">${icon("Done")}</span>` : `<span class="hub-dots${st === "problem" ? " off" : ""}"><i></i><i></i><i></i></span>`}
    </div>`;
  };

  /* ---------- screens ---------- */
  const screen = () => {
    const o = S.onb, E = ENG[o.engine];
    switch (o.screen) {
      case "loading": return `<div class="onb-center">${BB.logo()}<span class="onb-status" role="status">${icon("Working", "spin")}Getting Bee Bot ready…</span></div>`;
      case "cantstart": return `<div class="onb-center">${BB.logo()}<div class="inline-error onb-err" role="alert">${icon("Failed")}<div><span>Bee Bot couldn’t start its engine.</span><div class="actions"><button class="btn secondary s" data-act="onbstart" data-key="onb-retry">Try again</button><button class="btn ghost s" data-act="onbdetails" aria-expanded="${!!o.details}">Details${icon(o.details ? "Chevron up" : "Chevron down", "ic-12")}</button></div>${o.details ? `<pre class="raw">engine exited with code 1 before it was ready (sample raw detail)</pre>` : ""}</div></div></div>`;
      case "welcome": return card({ wide: true, title: "Welcome to Bee Bot", body: "Bots that work for you, on computers of their own, while you stay in charge.",
        content: `<ul class="onb-points">${[["Bot", "Each bot has its own chat and its own computer."], ["Needs you", "Bots ask before anything risky, and Needs you shows who’s waiting."], ["Lock", "Everything stays on this computer, with your own Claude login."]].map(([i, t]) => `<li><span class="ring">${icon(i)}</span><span>${t}</span></li>`).join("")}</ul>`,
        foot: `<span class="caption">Setup takes about 3 minutes.</span><span class="spacer"></span>${btn("primary", "onbgo", "Get started", "onb-start", 'data-arg="engine"')}` }).replace('<h1 id="onb-t"', `${BB.logo()}<h1 id="onb-t" class="big"`);
      case "engine": return card({ step: 1, title: "Choose your engine", body: "Bee Bot runs your bots with a coding tool you already use. You can add the other one later in Usage.",
        content: `<div class="rcards" role="radiogroup" aria-label="Engine">${rcard("onbengine2", "claude", o.engine === "claude", "Claude Code", "Anthropic’s coding tool. Uses your Claude plan.", "Terminal", true)}${rcard("onbengine2", "codex", o.engine === "codex", "Codex", "OpenAI’s coding tool. Uses your ChatGPT plan.", "Terminal", false)}</div>`,
        foot: back("welcome") + btn("primary", "onbgo", "Continue", "onb-next", 'data-arg="download"') });
      case "download": return card({ step: 2, title: `Get ${E.tool}`, body: `Download ${E.tool} from its official page, or install it with one command. Already have it? Skip this step.`,
        content: `<button class="btn secondary onb-dl" data-act="onbdownload" data-key="onb-dl">Open the download page${icon("External link", "ic-12")}</button><span class="caption">Or install it with a command</span>${codeBlock(E.install)}`,
        foot: back("engine") + btn("secondary", "onbcheck", "I already have it", "onb-have") + btn("primary", "onbcheck", "I’ve installed it", "onb-installed") });
      case "install": {
        const looking = o.install === "looking";
        return card({ step: 2, title: `Looking for ${E.tool}`, body: `Bee Bot checks this computer for ${E.tool}.`,
          content: looking ? `<ul class="onb-checks" aria-live="polite"><li class="onb-check working">${icon("Working", "spin")}<span class="tx">Looking for ${E.tool}</span><span class="caption">0:0${o.t || 1}</span></li></ul>`
            : `${problem(`${E.tool} isn’t installed on this computer yet.`)}${codeBlock(E.install)}<span class="caption">Run this in a terminal, then Check again.</span>`,
          foot: looking ? `${back("download")}${btn("primary", "noop", "Continue", "onb-next", 'disabled')}` : `${btn("ghost", "onbgo", "Back to download", "onb-back", 'data-arg="download"')}<span class="spacer"></span>${btn("primary", "onbcheck", "Check again", "onb-again")}` });
      }
      case "login": return card({ step: 3, title: `Log in to ${o.engine === "codex" ? "Codex" : "Claude"}`, body: `${E.tool} ${E.ver} is installed. Now log in with your ${E.account} account, so your bots use your own plan.`,
        content: `<ul class="onb-checks"><li class="onb-check done">${icon("Done")}<span class="tx">${E.tool} ${E.ver} installed</span></li></ul>${codeBlock(E.login)}<span class="caption">Run this in a terminal and log in when it asks.</span>`,
        foot: back("download") + btn("primary", "onbconnect", "I’ve logged in", "onb-loggedin") });
      case "hub": {
        const ok = o.hubState === "connected", bad = o.hubState === "problem";
        return card({ step: 3, title: ok ? `Bee Bot is connected to ${E.tool}` : `Connecting Bee Bot to ${E.tool}…`,
          body: ok ? "Logged in as sam@example.com. Computers can be set up later, when a bot needs one." : bad ? null : "Checking your login, this computer and your bots.",
          content: `${hub(o)}<div aria-live="polite" class="sr-only">${ok ? `Connected to ${E.tool}` : bad ? `${E.tool} isn’t logged in` : ""}</div>${bad ? problem(`${E.tool} isn’t logged in. Run this in a terminal, log in, then Check again.`) + codeBlock(E.login) : ""}`,
          foot: back("login") + (bad ? btn("primary", "onbconnect", "Check again", "onb-again") : btn("primary", "onbgo", "Continue", "onb-next", ok ? 'data-arg="apikey"' : 'disabled')) });
      }
      case "apikey": {
        const k = o.key;
        const body = `Bots that run on their own, on a schedule or while you’re away, use an API key. You can add it now or later in Usage.`;
        if (k.state === "saved") return card({ step: 4, title: "Add an API key (optional)", body, content: `<div class="k-row"><div class="k-top">${icon("API key")}<div class="k-tx"><b>${E.key}</b><span class="caption">Used by bots that run in a box</span></div><code class="k-mask">${E.prefix}…${k.last}</code><span class="caption">· Saved just now</span></div></div>`, foot: back("hub") + btn("primary", "onbgo", "Continue", "onb-next", 'data-arg="terms"') });
        const busy = k.state === "checking", bad = k.state === "invalid";
        return card({ step: 4, title: "Add an API key (optional)", body,
          content: `<label class="field"><span class="flabel">${E.key} API key</span><span class="secret${bad ? " err" : ""}${busy ? " dis" : ""}">${icon("Lock")}<input id="onb-key" data-key="onb-key" type="password" placeholder="${E.prefix}…" value="${esc(k.draft || "")}" autocomplete="off" ${busy ? "disabled" : ""} aria-invalid="${bad}" aria-describedby="onb-key-msg"></span>
            <span id="onb-key-msg" class="caption${bad ? " ferr" : ""}" ${bad ? 'role="alert"' : ""}>${bad ? `${icon("Failed", "ic-12")}${E.key} didn’t accept this key. Check you copied all of it.` : busy ? "Checking the key…" : "Bee Bot keeps it encrypted on this computer and never shows it again."}</span></label>`,
          foot: back("hub") + btn("ghost", "onbgo", "Skip, do it later", "onb-skip", 'data-arg="terms"') + btn("primary", "onbsavekey", `${busy ? icon("Working", "spin") : ""}Save key`, "onb-save", busy ? "disabled" : "") });
      }
      case "terms": return card({ step: 5, title: "Before you start", body: "A bot that runs on its own uses your API key, not your subscription. You pay the vendor’s normal API rates.",
        content: `<button class="btn ghost s onb-link" data-act="onbdetails" aria-expanded="${!!o.details}" aria-controls="onb-sub" data-key="onb-why">Why not my subscription?${icon(o.details ? "Chevron up" : "Chevron down", "ic-12")}</button>
          ${o.details ? `<ul class="u-subnote" id="onb-sub">${["A bot that runs on its own, on a schedule or while you’re away, uses your API key.", "Bee Bot keeps the key encrypted on this computer and adds it to the bot’s requests itself. The bot never sees it. You pay the vendor’s normal API rates.", "Anthropic’s consumer terms don’t allow automated access to a Claude subscription unless Anthropic permits it, and OpenAI says to use API keys for automation. Nobody has said whether a bot that runs all day on a subscription is allowed.", "If you run one on your subscription anyway, the risk to your account is yours. Those terms bind you, not Bee Bot."].map((t) => `<li>${t}</li>`).join("")}</ul>` : ""}
          <div class="onb-terms"><b>Bee Bot terms</b><ul>${["You’re responsible for what your bots do with your accounts.", "Your chats, keys and records stay on this computer.", "You can remove Bee Bot and its data at any time."].map((t) => `<li>${t}</li>`).join("")}</ul><button class="btn ghost s onb-link" data-act="soon" data-arg="The full Bee Bot terms (the client supplies the link)">Read the full terms${icon("External link", "ic-12")}</button></div>
          <label class="check"><input type="checkbox" id="onb-agree" data-key="onb-agree" ${o.agreed ? "checked" : ""}><span>I agree to the Bee Bot terms</span></label>`,
        foot: back("apikey") + (o.agreed ? "" : `<span class="caption" id="onb-agree-why">Tick the box to continue</span>`) + btn("primary", "onbgo", "Continue", "onb-next", o.agreed ? 'data-arg="examples"' : 'disabled aria-describedby="onb-agree-why"') });
      case "examples": return card({ step: 6, title: "Your first bot", body: "Start from an example, then change anything you like. Nothing is created until you press Create bot.",
        content: `<div class="rcards" role="radiogroup" aria-label="Start from an example">${STARTERS.map((s) => rcard("onbexample", s.id, o.f.starter === s.id, s.label, s.desc, s.icon)).join("")}</div><button class="btn ghost s onb-link" data-act="onbexample" data-arg="blank" data-key="onb-blank">Start blank</button>`,
        foot: back("terms") + btn("ghost", "onbnotnow", "Not now", "onb-notnow") + btn("primary", "onbgo", "Next", "onb-next", 'data-arg="bot1"') });
      case "bot1": return card({ step: 6, stepLine: "Step 6 of 6 · Your first bot · 1 of 3", title: "Name and look", body: "Give your bot a name and a look. You can change both later.",
        content: `<div class="bp-avatar"><span class="avatar av-64" style="background-image:url('${AV(o.f.avatar)}')" aria-hidden="true"></span><button class="icon-btn outline" data-act="onbshuffle" aria-label="Shuffle avatar" data-tip="Shuffle" data-key="onb-shuffle">${icon("Shuffle")}</button><span class="caption">Shuffle picks a new look.</span></div>
          <label class="field"><span class="flabel">Name</span><input id="onb-name" data-key="onb-name" class="${o.err ? "err" : ""}" value="${esc(o.f.name)}" placeholder="Ada" autocomplete="off" aria-invalid="${!!o.err}" ${o.err ? 'aria-describedby="onb-name-err"' : ""}>${o.err ? `<span id="onb-name-err" class="ferr" role="alert">${icon("Failed", "ic-12")}Give your bot a name.</span>` : ""}</label>`,
        foot: back("examples") + btn("primary", "onbbot1", "Next", "onb-next") });
      case "bot2": return card({ step: 6, stepLine: "Step 6 of 6 · Your first bot · 2 of 3", title: `How should ${esc(o.f.name)} work and talk?`, body: `A few words are enough. ${esc(o.f.name)} reads this before every task.`,
        content: `<label class="field"><span class="flabel">Personality</span><textarea id="onb-pers" data-key="onb-pers" rows="4" placeholder="Careful and brief. Checks with me before big changes.">${esc(o.f.pers)}</textarea></label>`,
        foot: back("bot1") + btn("primary", "onbgo", "Next", "onb-next", 'data-arg="bot3"') });
      case "bot3": return card({ step: 6, stepLine: "Step 6 of 6 · Your first bot · 3 of 3", title: `Where does ${esc(o.f.name)} work?`, body: `Where ${esc(o.f.name)} opens apps and websites. Private desktop keeps everything apart from your computer.`,
        content: `<div class="rcards" role="radiogroup" aria-label="Where it works">${WHERE.map(([v, l, d, ic]) => rcard("onbwhere", v, o.f.where === v, l, (o.f.name || "").trim() ? d.replace("The bot", esc(o.f.name.trim())) : d, ic, v === "private")).join("")}</div>`,
        foot: back("bot2") + btn("primary", "onbgo", "Next", "onb-next", 'data-arg="review"') });
      default: { // review
        const w = WHERE.find((x) => x[0] === o.f.where);
        const row = (l, v, to, extra = "") => `<div class="onb-rev"><span class="caption">${l}</span><span class="v">${extra}${v}</span><button class="btn ghost s" data-act="onbgo" data-arg="${to}" aria-label="Change ${l.toLowerCase()}">Change</button></div>`;
        return card({ step: 6, stepLine: "Step 6 of 6 · Your first bot · Review", title: `Ready to create ${esc(o.f.name)}?`, body: "Check the details. You can change any of them later in Edit bot.",
          content: row("Name and look", esc(o.f.name), "bot1", `<span class="avatar av-24" style="background-image:url('${AV(o.f.avatar)}')" aria-hidden="true"></span>`) + row("Personality", esc(o.f.pers || "Not set"), "bot2") + row("Where it works", w[1], "bot3"),
          foot: back("bot3") + btn("primary", "onbcreate", "Create bot", "onb-create") });
      }
    }
  };

  /* ---------- render: first launch replaces the whole window ---------- */
  const baseRender = BB.render;
  BB.render = () => {
    if (!S.onb) { document.getElementById("app").classList.remove("onb-mode"); return baseRender(); }
    const keep = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.key : null;
    const app = document.getElementById("app"); app.className = "app onb-mode";
    app.innerHTML = `<main class="onb" id="main">${screen()}</main>`; document.getElementById("layer").innerHTML = "";
    if (keep) { const el = document.querySelector(`[data-key="${keep}"]`); if (el && !el.disabled) el.focus({ preventScroll: true }); }
    const o = S.onb;
    const n = document.getElementById("onb-name"); if (n) n.oninput = () => { o.f.name = n.value; if (o.err && n.value.trim()) o.err = false; };
    const pz = document.getElementById("onb-pers"); if (pz) pz.oninput = () => (o.f.pers = pz.value);
    const kk = document.getElementById("onb-key"); if (kk) { kk.oninput = () => (o.key.draft = kk.value); kk.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); BB.acts.onbsavekey(); } }; }
    const ag = document.getElementById("onb-agree"); if (ag) ag.onchange = () => { o.agreed = ag.checked; BB.render(); };
    BB.renderProto();
  };
  const focusKey = (k) => { const el = document.querySelector(`[data-key="${k}"]`); el && el.focus(); };
  const go = (screen) => { Object.assign(S.onb, { screen, details: false }); BB.render(); const t = document.getElementById("onb-t"); t && t.focus(); };
  const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 150) : ms));

  Object.assign(BB.acts, {
    onbstart: () => {
      goFresh();
      const pending = { ready: [], notinstalled: ["notinstalled"], notloggedin: [] }[P.claude].slice();
      S.onb = { screen: "loading", engine: "claude", install: "looking", pendingInstall: pending, loginFails: P.claude === "notloggedin", hub: {}, hubState: "checking", key: { state: "none" }, agreed: false, details: false, err: false,
        f: { name: "", pers: "", avatar: "02-mint-sprout", where: "private", starter: null } };
      BB.render();
      setTimeout(() => { if (!S.onb || S.onb.screen !== "loading") return; if (P.engineFails) { P.engineFails = false; go("cantstart"); focusKey("onb-retry"); } else { go("welcome"); focusKey("onb-start"); } }, 1300);
    },
    onbgo: (to) => { go(to); if (to === "bot1") focusKey("onb-name"); if (to === "bot2") focusKey("onb-pers"); },
    onbengine2: (v) => { S.onb.engine = v; BB.render(); },
    onbdownload: () => BB.toast(`Opens the official ${ENG[S.onb.engine].tool} download page in your browser (prototype)`),
    onbcopy: (code) => { try { navigator.clipboard.writeText(code); } catch (e) {} BB.toast("Copied"); },
    // Install check: "I’ve installed it", "I already have it" and "Check again" all look for the tool
    onbcheck: async () => {
      const o = S.onb; o.install = "looking"; o.t = 1; if (o.screen !== "install") go("install"); else BB.render();
      const tick = setInterval(() => { if (!S.onb || S.onb.install !== "looking") return clearInterval(tick); o.t++; const d = document.querySelector(".onb-check.working .caption"); if (d) d.textContent = "0:0" + o.t; }, 700);
      await wait(1500); clearInterval(tick); if (!S.onb || S.onb.screen !== "install") return;
      const r = o.engine === "codex" ? "ok" : o.pendingInstall.shift() || "ok";
      if (r === "ok") { BB.say(`${ENG[o.engine].tool} found`); go("login"); focusKey("onb-loggedin"); }
      else { o.install = "notfound"; BB.render(); BB.say(`${ENG[o.engine].tool} isn’t installed yet`, true); focusKey("onb-again"); }
    },
    // The hub: each line lights up as its check passes; Private desktops stay "Set up later"
    onbconnect: async () => {
      const o = S.onb; o.hubState = "checking"; o.hub = { engine: "active", computer: "pending", desktops: "pending", bots: "pending" }; if (o.screen !== "hub") go("hub"); else BB.render();
      await wait(1100); if (!S.onb || S.onb.screen !== "hub") return;
      if (o.loginFails && o.engine === "claude") { o.loginFails = false; o.hub.engine = "error"; o.hubState = "problem"; BB.render(); BB.say(`${ENG[o.engine].tool} isn’t logged in`, true); focusKey("onb-again"); return; }
      for (const [k, v] of [["engine", "done"], ["computer", "done"], ["desktops", "later"], ["bots", "done"]]) { o.hub[k] = v; BB.render(); await wait(450); if (!S.onb || S.onb.screen !== "hub") return; }
      o.hubState = "connected"; BB.render(); BB.say(`Bee Bot is connected to ${ENG[o.engine].tool}`); focusKey("onb-next");
    },
    onbsavekey: () => {
      const o = S.onb, E = ENG[o.engine], v = (o.key.draft || "").trim();
      if (!v) { focusKey("onb-key"); BB.toast("Paste the key first, or Skip, do it later (prototype)"); return; }
      o.key.state = "checking"; BB.render();
      setTimeout(() => { if (!S.onb) return; if (v.startsWith(E.prefix) && v.length >= 20) { o.key = { state: "saved", last: v.slice(-4) }; BB.render(); BB.toast(`${E.key} key saved`); focusKey("onb-next"); } else { o.key.state = "invalid"; BB.render(); focusKey("onb-key"); } }, 1200);
    },
    onbdetails: () => { S.onb.details = !S.onb.details; BB.render(); },
    onbexample: (id) => { const o = S.onb; if (id === "blank") { Object.assign(o.f, { name: "", pers: "", starter: null }); go("bot1"); focusKey("onb-name"); return; } const s = STARTERS.find((x) => x.id === id); Object.assign(o.f, { name: s.name, pers: s.pers, avatar: s.avatar, starter: id }); BB.render(); BB.say(`${s.label} picked. Next to see it.`); },
    onbshuffle: () => { const f = S.onb.f, set = BBData.avatarSet; let n; do { n = set[Math.floor(Math.random() * set.length)]; } while (n === f.avatar); f.avatar = n; BB.render(); },
    onbbot1: () => { const o = S.onb; if (!o.f.name.trim()) { o.err = true; BB.render(); focusKey("onb-name"); return; } o.err = false; go("bot2"); focusKey("onb-pers"); },
    onbwhere: (v) => { S.onb.f.where = v; BB.render(); },
    onbcreate: () => {
      const f = S.onb.f, nm = f.name.trim();
      const id = nm.toLowerCase().replace(/[^a-z0-9]/g, "") + "-" + (Date.now() % 10000);
      BBData.bots.push({ id, name: nm, pers: f.pers, where: f.where }); BBData.avatars[id] = f.avatar; S.chats[id] = [];
      S.prefs[id] = { model: S.onb.engine === "codex" ? "Sonnet 5.5" : "Sonnet 5.5", effort: "Default", mode: "Build", perm: "Supervised" };
      S.onb = null; S.view = { type: "chat", id }; BB.render(); BB.toast(`${nm} is ready`); const m = document.getElementById("msg"); m && m.focus();
    },
    onbnotnow: () => { S.onb = null; S.view = { type: "chat", id: null }; BB.render(); },
    noop: () => {},
    // F12.2: an example opens the New bot panel filled in (Q41)
    emptystarter: (id) => { const s = STARTERS.find((x) => x.id === id); BB.acts.newbot(); const p = S.sidePanel; Object.assign(p.f, { name: s.name, pers: s.pers, avatar: Math.max(0, BBData.avatarSet.indexOf(s.avatar)) }); BB.render(); focusKey("bp-name"); },
    onbrestore: () => { restore(); BB.render(); BB.toast("Sample bots are back (prototype)"); },
    onbfresh: () => { goFresh(); BB.render(); },
  });
  BB.keys.unshift((e) => {
    if (!S.onb) return false;
    if (e.key === "Enter" && e.target.id === "onb-name") { e.preventDefault(); BB.acts.onbbot1(); return true; }
    return e.key === "j" || e.key === "k" || e.key === "?";   // the app's list shortcuts don't apply during setup
  });

  /* ---------- F12.2 Empty app (approved v1) ---------- */
  const emptyApp = () => `<header class="page-head">${BB.narrowStart()}</header><div class="empty onb-empty"><span class="ring">${icon("Bot", "ic-20")}</span><h2>No bots yet</h2>
    <p>A bot works for you on a computer of its own and asks before anything risky.</p><button class="btn primary l" data-act="newbot" data-key="empty-new">${icon("Add")}New bot</button>
    <div class="onb-starters" role="group" aria-label="Or start from"><span class="caption">Or start from</span>${STARTERS.map((s) => `<button class="btn secondary s" data-act="emptystarter" data-arg="${s.id}" data-key="empty-st-${s.id}">${s.label}</button>`).join("")}</div></div>`;
  const baseChat = BB.views.chat;
  BB.views.chat = () => (S.shell === "nobots" || (S.shell !== "loading" && !BBData.bots.length) ? emptyApp() : baseChat());
  const baseNewbot = BB.acts.newbot;
  BB.acts.newbot = () => { if (S.shell === "nobots") goFresh(); baseNewbot(); };

  /* ---------- prototype-only switches; ?onboard starts first launch ---------- */
  Object.assign(BB.acts, {
    onbengine: () => { P.engineFails = !P.engineFails; BB.render(); },
    onbclaude: () => { P.claude = { ready: "notinstalled", notinstalled: "notloggedin", notloggedin: "ready" }[P.claude]; BB.render(); },
  });
  const baseProto = BB.renderProto;
  BB.renderProto = () => {
    baseProto();
    const b = (act, label, on) => `<button data-act="${act}" aria-pressed="${!!on}">${label}</button>`;
    document.getElementById("proto-panel").insertAdjacentHTML("beforeend", `<span class="caption">Onboarding (fresh install)</span>
      ${b("onbstart", "Start first launch", false)}
      ${b("onbengine", "Engine fails to start once: " + (P.engineFails ? "on" : "off"), P.engineFails)}
      ${b("onbclaude", "Claude Code at first check: " + { ready: "ready", notinstalled: "not installed", notloggedin: "not logged in" }[P.claude], P.claude !== "ready")}
      ${b("onbfresh", "Empty app (no bots)", false)}
      ${S.fresh ? b("onbrestore", "Bring back the sample bots", false) : ""}`);
  };
  BB.onScenario.push((k) => { if (k === undefined && new URLSearchParams(location.search).has("onboard") && !S._onbAuto) { S._onbAuto = true; setTimeout(() => BB.acts.onbstart(), 0); } });
})();
