// Inline SVG icons built from design-system/icons/icon-set.json (the only icon source).
// Strokes are switched to currentColor so each icon takes its token colour from CSS.
window.BBIcons = { set: {}, ready: null };
BBIcons.ready = fetch("icon-set.json")
  .then((r) => r.json())
  .then((j) => {
    for (const [name, v] of Object.entries(j.icons)) {
      BBIcons.set[name] = v.svg.replace(/stroke="#[0-9A-Fa-f]{3,6}"/g, 'stroke="currentColor"').replace(/fill="#[0-9A-Fa-f]{3,6}"/g, 'fill="currentColor"');
    }
  });
// icon("Needs you", "ic-12") -> <span class="ic ic-12">svg</span>
window.icon = (name, cls = "") => `<span class="ic ${cls}" aria-hidden="true">${BBIcons.set[name] || ""}</span>`;
