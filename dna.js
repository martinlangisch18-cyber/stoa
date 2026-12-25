// Design-DNA: Glas mit Lichtbrechung und dezente Bewegung. Am Ende von <body> laden:
//   <script src="design/dna.js"></script>
// Inhalte, die erst später ins Dokument kommen, mit dnaBeobachten(element) anmelden.
(() => {
function glasKarte(w, h, radius, band) {
  const c = document.createElement("canvas");
  const kw = Math.max(2, Math.round(w / 2)), kh = Math.max(2, Math.round(h / 2));
  c.width = kw; c.height = kh;
  const x = c.getContext("2d");
  const bild = x.createImageData(kw, kh);
  for (let j = 0; j < kh; j++) {
    for (let i = 0; i < kw; i++) {
      const px = (i + 0.5) / kw * w - w / 2, py = (j + 0.5) / kh * h - h / 2;
      const qx = Math.abs(px) - (w / 2 - radius), qy = Math.abs(py) - (h / 2 - radius);
      const aussen = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
      const abstand = radius - aussen - Math.min(Math.max(qx, qy), 0);
      const staerke = Math.pow(1 - Math.min(Math.max(abstand / band, 0), 1), 2);
      let nx = 0, ny = 0;
      if (qx > 0 && qy > 0) { nx = qx / (aussen || 1); ny = qy / (aussen || 1); }
      else if (qx > qy) nx = 1;
      else ny = 1;
      const o = (j * kw + i) * 4;
      bild.data[o] = 128 - Math.sign(px) * nx * staerke * 127;
      bild.data[o + 1] = 128 - Math.sign(py) * ny * staerke * 127;
      bild.data[o + 2] = 128;
      bild.data[o + 3] = 255;
    }
  }
  x.putImageData(bild, 0, 0);
  return c.toDataURL("image/png");
}
let glasBeobachter = null;
function glasAnbringen() {
  if (glasBeobachter) return;
  const istChromium = /Chrome\//.test(navigator.userAgent) && !/Firefox/.test(navigator.userAgent);
  const passt = window.matchMedia("(min-width: 861px) and (pointer: fine)").matches
    && !window.matchMedia("(prefers-reduced-transparency: reduce)").matches;
  if (!istChromium || !passt) return;

  document.documentElement.classList.add("glas-echt");
  const NS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("width", "0"); svg.setAttribute("height", "0");
  svg.style.position = "absolute";
  document.body.appendChild(svg);

  let nummer = 0;
  glasBeobachter = new ResizeObserver((eintraege) => {
    for (const eintrag of eintraege) {
      const el = eintrag.target;
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h) continue;
      if (!el.dataset.glasId) el.dataset.glasId = "glas-" + (++nummer);
      svg.querySelector("#" + el.dataset.glasId)?.remove();
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 18;
      const filter = document.createElementNS(NS, "filter");
      filter.id = el.dataset.glasId;
      filter.setAttribute("x", "0"); filter.setAttribute("y", "0");
      filter.setAttribute("width", "100%"); filter.setAttribute("height", "100%");
      filter.setAttribute("primitiveUnits", "userSpaceOnUse");
      filter.setAttribute("color-interpolation-filters", "sRGB");
      const karte = document.createElementNS(NS, "feImage");
      karte.setAttribute("href", glasKarte(w, h, radius, 30));
      karte.setAttribute("x", "0"); karte.setAttribute("y", "0");
      karte.setAttribute("width", w); karte.setAttribute("height", h);
      karte.setAttribute("preserveAspectRatio", "none");
      karte.setAttribute("result", "karte");
      const brechung = document.createElementNS(NS, "feDisplacementMap");
      brechung.setAttribute("in", "SourceGraphic"); brechung.setAttribute("in2", "karte");
      brechung.setAttribute("scale", "120");
      brechung.setAttribute("xChannelSelector", "R"); brechung.setAttribute("yChannelSelector", "G");
      filter.append(karte, brechung);
      svg.appendChild(filter);
      const wert = `url(#${el.dataset.glasId}) blur(2.5px) brightness(.6) saturate(1.2)`;
      el.style.backdropFilter = wert;
      el.style.webkitBackdropFilter = wert;
    }
  });
  const auswahl = ".glas, .glas-nav";
  document.querySelectorAll(auswahl).forEach((el) => glasBeobachter.observe(el));
}

window.dnaBeobachten = () => {};
if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.documentElement.classList.add("bewegung");
  const beobachter = new IntersectionObserver((eintraege) => {
    for (const e of eintraege) if (e.isIntersecting) { e.target.classList.add("da"); beobachter.unobserve(e.target); }
  }, { rootMargin: "0px 0px -6% 0px" });
  const auswahl = "[data-zeigen], .hervor";
  window.dnaBeobachten = (el) => { if (el.matches?.(auswahl)) beobachter.observe(el); el.querySelectorAll(auswahl).forEach((x) => beobachter.observe(x)); };
  dnaBeobachten(document);
}
glasAnbringen();
})();
