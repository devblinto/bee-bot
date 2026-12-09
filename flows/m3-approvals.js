// M3 Approvals: F3.1 command (Deny / Allow once / Always allow, Full access request), F3.2 continuation countdown, F3.3 hand-off.
// Answers go through BB.answer (m2), so Needs you, the sidebar and the chat always agree.
// Q4 (owner): at zero a request is denied and the bot is told. Q19 (owner): Always allow is per bot, exact command, revocable.
(() => {
  const S = BB.S, esc = BB.esc;
  const name = (id) => (BB.bot(id) || { name: "Bot" }).name;
  const short = (s) => (s.length > 34 ? s.slice(0, 32) + "…" : s);
  S.allowed = { ada: [{ cmd: "npm test", when: "Allowed today at 10:31 by You" }, { cmd: "npx vitest run", when: "Allowed 12 Nov by You" }, { cmd: "git status", when: "Allowed 10 Nov by You" }] };

  /* ---------- side panel slot (shared with M5) ---------- */
  BB.panels = {};
  BB.panel = () => {
    if (!S.sidePanel || (S.sidePanel.type === "allowed" && S.view.type !== "chat")) return "";
    const p = BB.panels[S.sidePanel.type](S.sidePanel);
    return `<aside class="side-panel${p.wide ? " wide" : ""}${p.full ? " full" : ""}" role="complementary" aria-label="${esc(p.title)}">
      <div class="sp-head"><div class="sp-titles">${p.bot ? `<span class="caption">${esc(p.bot)}</span>` : ""}<h2>${esc(p.title)}</h2></div>
      ${p.actions || ""}<button class="icon-btn" data-act="closepanel" aria-label="Close" data-key="panel-close">${icon("Close")}</button></div>
      <div class="sp-body">${p.body}</div>${p.foot ? `<div class="sp-foot">${p.foot}</div>` : ""}</aside>`;
  };
  BB.acts.closepanel = () => { S.sidePanel = null; BB.render(); };

  /* ---------- cards (waiting) ---------- */
  BB.cardHtml = (id) => {
    const it = S.items.find((i) => i.id === id && i.group === "blocked"); if (!it) return "";
    const nm = name(it.bot), off = S.shell === "error" ? "disabled" : "";
    const offTip = off ? ` data-tip="Can’t answer while Claude is unreachable"` : "";
    const risk = !!it.risk;
    let title = it.title, right = `<span class="caption">asked ${esc(it.age || "just now")} ago</span>`, body = "", actions = "", hint = "";
    if (it.type === "continuation") {
      title = `${nm} wants to keep working`;
      right = `<span class="countdown"><span class="t">${icon("Waiting", "ic-12")}<span data-cd="${it.id}">${Math.floor(it.seconds / 60)}:${String(it.seconds % 60).padStart(2, "0")} left</span></span><span class="bar"><i data-cdbar="${it.id}" style="width:${(it.seconds / 300) * 100}%"></i></span></span>`;
      body = `<div class="why">The run hit its time limit. Two sections of the release notes are left; about 30 more minutes.</div><div class="why"><b>Why:</b>To finish the release notes you asked for this morning.</div><div class="caption">Denied automatically when the timer ends.</div>`;
    } else if (it.type === "handoff") {
      right = `<span class="caption">asked ${esc(it.age)} ago</span>`;
      body = `<div class="why">${esc(it.step)}</div><div class="caption">${nm} waits until you answer.</div>`;
      actions = `<button class="btn primary" data-act="soon" data-arg="Take control (M6, F6.2)">Take control</button><button class="btn secondary" data-act="answer" data-arg="${it.id}:did" ${off}>I did it</button><button class="btn ghost" data-act="answer" data-arg="${it.id}:not" ${off}>Not done</button>`;
    } else {
      if (risk) { title = `${nm} asks for more access`; right = `<span class="badge risk" tabindex="0" data-tip="${nm} could run any command without asking">${icon("Full access")}${esc(it.risk)}</span><span class="spacer"></span><span class="caption">asked just now</span>`; }
      body = `<div class="code" title="${esc(it.command)}">${esc(it.command)}</div><div class="why"><b>Why:</b>${esc(it.reason)}</div><div class="caption">If no one answers in 5 minutes, it’s denied and ${nm} is told.</div>`;
    }
    if (!actions) {
      actions = `<span${offTip}><button class="btn secondary" data-act="answer" data-arg="${it.id}:denied" data-key="deny-${it.id}" ${off}>Deny</button></span><span${offTip}><button class="btn primary" data-act="answer" data-arg="${it.id}:allowed" ${off}>Allow once</button></span>`;
      if (it.type === "command" && !risk) actions += `<button class="btn ghost" data-act="answer" data-arg="${it.id}:always" ${off}>Always allow</button>`;
      if (!risk) hint = `<span class="spacer"></span><span class="caption">${BB.keysHtml(["Ctrl", "Enter"])} to allow once</span>`;
    }
    return `<section class="approval" data-item="${it.id}" aria-label="${esc(nm)} is waiting on you: ${esc(title)}"><div class="top">${icon("Waiting")}<span class="title">${esc(title)}</span>${risk ? "" : '<span class="spacer"></span>'}${right}</div>
      ${body}<div class="actions">${actions}${hint}</div></section>`;
  };

  /* ---------- markers (answered / expired) ---------- */
  BB.markerHtml = (e) => `<div class="marker${e.tone === "neutral" ? " neutral" : ""}">${icon(e.icon)}<span><b>${esc(e.text.split(" · ")[0])}</b>${e.text.includes(" · ") ? " · " + esc(e.text.split(" · ").slice(1).join(" · ")) : ""}${e.detail ? ` <span class="caption">${esc(e.detail)}</span>` : ""}</span>
    ${e.manage ? `<span class="spacer"></span><button class="btn ghost" data-act="allowedpanel" data-key="manage">Manage</button>` : ""}</div>`;

  const REPLY = {
    "ada-cmd": { denied: "OK, I won’t install them. I’ll write the tests with the tools that are already in the project.", run: "install" },
    "max-cont": { denied: "OK, I’ll stop here. The first sections of the release notes are saved.", expired: "No answer came in time, so I stopped. The first sections of the release notes are saved.", run: "notes" },
    "juno-perm": { denied: "OK. I’ll keep asking before each command.", run: "deploy" },
    "ada-hand": { not: "I couldn’t open the pull request without GitHub, so I pushed the branch fix/footer-links. You can open the pull request from it.", run: "githubDone" },
  };
  BB.onAnswered.push((it, verdict) => {
    if (it.room) return;  // asked in a room (M8, Q28): the room handles it
    const chat = S.chats[it.bot] = S.chats[it.bot] || [];
    const i = chat.findIndex((e) => e.t === "card" && e.id === it.id); if (i >= 0) chat.splice(i, 1);
    const t = BB.now(), detail = it.type === "continuation" ? "· keep working for 30 minutes" : it.command ? "· " + short(it.command) : "";
    const m = {
      allowed: { icon: "Allow", text: `Allowed once by You · ${t}`, detail },
      always: { icon: "Allow", text: `Always allowed by You · ${t}`, detail, manage: true },
      denied: { icon: "Deny", tone: "neutral", text: `Denied by You · ${t}`, detail },
      expired: { icon: "Paused", tone: "neutral", text: `Expired · denied automatically · ${t}`, detail },
      did: { icon: "Done", text: `I did it · ${name(it.bot)} resumed · ${t}` },
      not: { icon: "Continue", tone: "neutral", text: `Not done · ${name(it.bot)} continued without it · ${t}` },
    }[verdict];
    chat.push({ t: "marker", ...m });
    if (verdict === "always") (S.allowed[it.bot] = S.allowed[it.bot] || []).unshift({ cmd: it.command, when: `Allowed today at ${t} by You` });
    const rep = REPLY[it.id] || {};
    if (["allowed", "always", "did"].includes(verdict)) BB.startRun(it.bot, rep.run || "generic");
    else if (rep[verdict]) chat.push({ t: "turn", time: t, log: null, text: rep[verdict] });
  });

  /* ---------- Always allowed panel (F3.1 5, 6) ---------- */
  BB.panels.allowed = (p) => {
    const list = S.allowed[p.bot] || [], nm = name(p.bot);
    const body = list.length
      ? `<p class="sub">${esc(nm)} runs these exact commands without asking you. Other bots still ask.</p>` + list.map((a, i) => `<div class="allowed-row"><div class="tx"><code class="cmd">${esc(a.cmd)}</code><span class="caption">${esc(a.when)}</span></div><button class="btn secondary" data-act="revoke" data-arg="${i}" aria-label="Revoke ${esc(a.cmd)}">Revoke</button></div>`).join("")
      : `<div class="empty"><span class="ring">${icon("Allow", "ic-20")}</span><h2 class="h-s">Nothing is always allowed</h2><p>When you choose Always allow on one of ${esc(nm)}’s requests, the command shows here.</p></div>`;
    return { title: "Always allowed", bot: nm, body };
  };
  Object.assign(BB.acts, {
    allowedpanel: () => { S.sidePanel = { type: "allowed", bot: S.view.id }; BB.render(); const c = document.querySelector('[data-key="panel-close"]'); c && c.focus(); },
    revoke: (i) => { const id = S.sidePanel.bot, a = S.allowed[id].splice(+i, 1)[0]; BB.toast(`Revoked · ${name(id)} will ask before ${a.cmd}`); BB.render(); },
  });

  /* ---------- Ctrl+Enter allows the request in view, never a risk request (principle 9) ---------- */
  BB.keys.push((e, mod) => {
    if (!(mod && e.key === "Enter") || S.view.type !== "chat" || S.shell === "error") return false;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return false;  // never allow a request while the owner is typing somewhere
    const it = S.items.find((i) => i.bot === S.view.id && i.group === "blocked" && (i.type === "command" || i.type === "continuation") && !i.risk);
    if (!it) return false; e.preventDefault(); BB.answer(it.id, "allowed"); return true;
  });
})();
