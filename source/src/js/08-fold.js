// ---------- fold-away content: links that open a drawer, open or close a whole group ----------
(function () {
  // dragging to select caption text ends in a click; that click should not toggle the note
  $$(".fold > summary").forEach((s) => s.addEventListener("click", (e) => { if (String(window.getSelection && getSelection())) e.preventDefault(); }));

  // a link to something inside a closed drawer opens the drawer before the browser scrolls to it
  document.addEventListener("click", (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    const t = document.getElementById(a.getAttribute("href").slice(1));
    if (t) reveal(t);
  });
  const fromHash = () => {
    if (location.hash.length < 2) return;
    let t = null;
    try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { t = null; }
    if (!t) return;
    const closed = (t.tagName === "DETAILS" && !t.open) || (t.parentElement && t.parentElement.closest("details:not([open])"));
    if (closed) { reveal(t); t.scrollIntoView({ block: "start" }); }
  };
  window.addEventListener("hashchange", fromHash);
  fromHash();
  // a page opened on a link into a drawer: scroll again once images and charts have their final height
  if (location.hash.length > 1) window.addEventListener("load", () => {
    let t = null;
    try { t = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { t = null; }
    if (t && (t.closest("details") || t.tagName === "DETAILS")) setTimeout(() => t.scrollIntoView({ block: "start" }), 250);
  }, { once: true });

  // "Open all" / "Close all" for the drawers of one section
  $$("[data-sx-all]").forEach((btn) => {
    const sec = btn.closest("section") || document, lab = $("span", btn) || btn;
    const all = () => $$("details.sx", sec);
    const sync = () => {
      const open = all().every((d) => d.open);
      btn.setAttribute("aria-pressed", open ? "true" : "false");
      lab.textContent = open ? "Close all" : "Open all";
    };
    btn.addEventListener("click", () => { const open = btn.getAttribute("aria-pressed") !== "true"; all().forEach((d) => { d.open = open; }); sync(); });
    all().forEach((d) => d.addEventListener("toggle", sync));
    sync();
  });
})();
