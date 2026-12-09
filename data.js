// Sample data from the approved flow files (M1 F1.1 to F1.5, M2 F2.1 to F2.2, M3 F3.1 to F3.3, M4 F4.1 to F4.3, M5 F5.1 to F5.3).
window.BBData = {
  // Every avatar in the set (Shuffle picks from these, plan 03b)
  avatarSet: ["01-blue-headphones", "02-mint-sprout", "03-orange-pocket", "04-purple-scarf", "05-pink-bow", "06-sky-cloud",
    "07-coral-mushroom", "08-brown-beanie", "09-olive-flower", "10-slate-glasses", "11-plum-crown", "12-indigo-antenna"],
  avatars: { ada: "01-blue-headphones", max: "03-orange-pocket", juno: "04-purple-scarf", rex: "10-slate-glasses", pip: "05-pink-bow" },
  bots: [{ id: "ada", name: "Ada" }, { id: "max", name: "Max" }, { id: "juno", name: "Juno" }, { id: "rex", name: "Rex" }, { id: "pip", name: "Pip" }],
  rooms: [{ id: "site", name: "Site launch", unread: true }, { id: "research", name: "Research" }],
  models: [
    { name: "Fable 5.2", desc: "Top model for the hardest work" },
    { name: "Opus 5.5", desc: "Deep, careful work", fav: true },
    { name: "Sonnet 5.5", desc: "Balanced for everyday work", fav: true },
    { name: "Haiku 5.5", desc: "Fastest for small tasks" },
  ],
  // Needs you items (F2.1). Blocked items are sorted by time left.
  needsYou: () => [
    { id: "max-cont", bot: "max", group: "blocked", type: "continuation", kind: "Continuation", seconds: 272,
      title: "Max wants to keep working on the release notes for another 30 minutes", reason: "The run hit its time limit with two sections left." },
    { id: "ada-cmd", bot: "ada", group: "blocked", type: "command", kind: "Command", age: "2m", title: "Ada wants to run a command",
      command: "npm install --save-dev vitest @testing-library/react", reason: "To install the test dependencies before running them." },
    { id: "juno-perm", bot: "juno", group: "blocked", type: "open", kind: "Permission", age: "6m", title: "Juno asks for more access to finish the deploy", risk: "Full access",
      command: "Run any command without asking for the rest of this chat", reason: "The deploy script runs many small commands in a row." },
    { id: "ada-mem", bot: "ada", group: "review", type: "review", kind: "Memory", age: "12m", title: "Ada wants to remember: the footer links are tested with vitest", verb: "Review memory" },
    { id: "rex-fail", bot: "rex", group: "review", type: "review", kind: "Failed run", age: "1h", title: "Rex couldn't finish: the tests broke after the footer change", verb: "See what failed" },
    { id: "pip-exp", bot: "pip", group: "review", type: "expired", kind: "Command", age: "3h", title: "Pip wanted to delete the old build folder" },
  ],
  // Work logs and runs (M4). A step: [icon, verb, target, extra, time] or { failed, text, raw }.
  logs: {
    adaTests: { summary: "Worked 18s · 7 steps", extra: "1 failed", steps: [
      ["Read file", "Read", "src/components/Footer.tsx", "", "1s"], ["Search", "Searched for", 'target="_blank"', "3 results", "1s"],
      ["Thinking", "Thought for 2s", "", "", "2s"], ["Edit file", "Edited", "Footer.test.tsx", "+48", "2s"], ["Terminal", "Ran", "npx vitest run", "exit 1", "6s"],
      { failed: true, text: "The Privacy link test failed: the link opened a new tab.", raw: "FAIL src/components/Footer.test.tsx > Privacy link opens in the same tab\nExpected target to be undefined, received \"_blank\"" },
      ["Edit file", "Edited", "Footer.tsx", "+1 −1", "1s"], ["Terminal", "Ran", "npx vitest run", "exit 0", "5s"]] },
  },
  runs: {
    install: { steps: [["Terminal", "Ran", "npm install --save-dev vitest @testing-library/react", "added 34 packages", "6s"], ["Edit file", "Edited", "Footer.test.tsx", "+48", "2s"], ["Terminal", "Ran", "npx vitest run", "exit 0", "5s"]],
      reply: "Done. I added tests for the three footer links in `Footer.test.tsx`, and **they all pass**.\n- Home and Contact open in the same tab\n- Privacy opened a new tab, so I fixed it\n- I didn't change any styles\n```bash\nnpm install --save-dev vitest @testing-library/react\nnpx vitest run src/components/Footer.test.tsx\n```",
      fail: { msg: "Ada couldn’t reach the package registry, so the install didn’t finish.", raw: "npm ERR! network request to https://registry.npmjs.org/vitest failed, reason: getaddrinfo ENOTFOUND registry.npmjs.org", detail: "couldn’t install" } },
    push: { steps: [["Read file", "Read", "CHANGELOG.md", "", "1s"], ["Edit file", "Edited", "CHANGELOG.md", "+1", "1s"], ["Terminal", "Ran", "git push origin main", "", "4s"]],
      reply: "Pushed. The changelog has the new entry under 2.4." },
    notes: { steps: [["Read file", "Read", "docs/release-notes/2.4.md", "", "1s"], ["Edit file", "Edited", "docs/release-notes/2.4.md", "+36", "8s"], ["Thinking", "Thought for 3s", "", "", "3s"]],
      reply: "The release notes are ready for review. I wrote the last two sections: **Fixes** and **Thanks**." },
    deploy: { steps: [["Terminal", "Ran", "npm run build", "exit 0", "12s"], ["Terminal", "Ran", "npm run deploy", "exit 0", "9s"]],
      reply: "Deployed. The site is live, and the smoke tests pass." },
    githubDone: { steps: [["Browse", "Opened", "github.com/acme/site/pulls", "", "2s"], ["Terminal", "Ran", "gh pr create --fill", "", "3s"]],
      reply: "Opened the pull request: **Fix footer links (#214)**." },
    generic: { steps: [["Thinking", "Thought for 2s", "", "", "2s"], ["Read file", "Read", "README.md", "", "1s"], ["Edit file", "Edited", "notes.md", "+6", "1s"]],
      reply: "Done. I made the change and checked it. Tell me if you want it done differently. (Sample reply in the prototype.)" },
  },
};
