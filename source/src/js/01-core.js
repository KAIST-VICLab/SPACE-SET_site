"use strict";
// ---------- small helpers shared by every component ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const DATA = (name) => {
  const el = document.getElementById("data-" + name);
  try { return el ? JSON.parse(el.textContent) : null; } catch (e) { return null; }
};
const fmt = (v, d) => (v == null ? "–" : Number(v).toFixed(d));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SVGNS = "http://www.w3.org/2000/svg";
const svg = (tag, attrs = {}, parent) => {
  const el = document.createElementNS(SVGNS, tag);
  for (const k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(el);
  return el;
};
const h = (tag, attrs = {}, html) => {
  const el = document.createElement(tag);
  for (const k in attrs) if (attrs[k] != null) el.setAttribute(k, attrs[k]);
  if (html != null) el.innerHTML = html;
  return el;
};
// run fn once when el first scrolls into view (or immediately if observers are unavailable)
const onFirstView = (el, fn, threshold = 0.35) => {
  if (!("IntersectionObserver" in window)) { fn(); return; }
  const io = new IntersectionObserver((es) => {
    if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); }
  }, { threshold });
  io.observe(el);
};
// open every <details> that hides el, and el itself when it is one
const reveal = (el) => { for (let p = el; p; p = p.parentElement) if (p.tagName === "DETAILS" && !p.open) p.open = true; };
// exclusive toggle inside a segmented control; returns the pressed button
const segPress = (group, btn) => {
  $$("button", group).forEach((b) => b.setAttribute("aria-pressed", b === btn ? "true" : "false"));
  return btn;
};

// ---------- section nav: mark the section currently in view ----------
(function () {
  const links = $$("#nav-links a");
  if (!links.length || !("IntersectionObserver" in window)) return;
  const map = new Map(links.map((a) => [a.getAttribute("href").slice(1), a]));
  const seen = new Map();
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => seen.set(e.target.id, e.isIntersecting ? e.intersectionRatio : 0));
    let best = null, bv = 0;
    seen.forEach((v, id) => { if (v > bv) { bv = v; best = id; } });
    links.forEach((a) => a.removeAttribute("aria-current"));
    if (best && map.get(best)) {
      const a = map.get(best);
      a.setAttribute("aria-current", "true");
      const box = a.parentElement;
      if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: a.offsetLeft - box.clientWidth / 2 + a.offsetWidth / 2, behavior: "smooth" });
    }
  }, { rootMargin: "-20% 0px -55% 0px", threshold: [0, 0.01, 0.1, 0.3, 0.6] });
  map.forEach((_, id) => { const s = document.getElementById(id); if (s) io.observe(s); });
})();
