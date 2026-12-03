// When the prototype is shown inside another page (the designer's portfolio draws its own phone
// frame and status bar around it), tell that page what sits at the top of the screen, so its
// status bar can take the same colour, and whether the screen has scrolled, so it can blur what
// slides under the status bar. Opened on its own, the app does nothing here.

export type EmbedReport = { type: 'farmily:top'; color: string; scrolled: boolean };

const transparent = (c: string) => c === 'transparent' || /rgba\(.*,\s*0\)$/.test(c);

// Only a band that runs edge to edge counts: a header or the page itself. A card or banner with
// side margins (the green Sprout banner, the orange Fresh picks card) sliding past the top does not.
export const isFullBleed = (width: number, viewport: number) => width >= viewport - 1;

// The colour of the full-width band at the top: walk up from whatever is under the top edge to
// the first edge-to-edge element with a background of its own.
export function topColor(doc: Document = document): string {
 const w = doc.defaultView?.innerWidth ?? 402;
 let el = doc.elementFromPoint(w / 2, 1) as HTMLElement | null;
 while (el) {
  const bg = getComputedStyle(el).backgroundColor;
  if (!transparent(bg) && isFullBleed(el.getBoundingClientRect().width, w)) return bg;
  el = el.parentElement;
 }
 const body = getComputedStyle(doc.body).backgroundColor;
 return transparent(body) ? 'rgb(245, 245, 242)' : body;
}

// Whether the screen has scrolled: the scrolling box under the top edge, or the page itself.
export function hasScrolled(doc: Document = document): boolean {
 const w = doc.defaultView?.innerWidth ?? 402;
 let el = doc.elementFromPoint(w / 2, 40) as HTMLElement | null;
 while (el) {
  const oy = getComputedStyle(el).overflowY;
  if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight) return el.scrollTop > 0;
  el = el.parentElement;
 }
 return (doc.scrollingElement?.scrollTop ?? 0) > 0;
}

export function startEmbedReport(win: Window = window): void {
 if (win.parent === win) return;
 let last = '';
 const send = () => {
  const report: EmbedReport = { type: 'farmily:top', color: topColor(win.document), scrolled: hasScrolled(win.document) };
  const key = `${report.color}|${report.scrolled}`;
  if (key === last) return;
  last = key;
  win.parent.postMessage(report, '*');
 };
 // Screens change on taps and routes, and scrolling happens in inner boxes: a light check a few
 // times a second covers all of them without hooking into each screen.
 win.setInterval(send, 150);
 win.addEventListener('scroll', send, { capture: true, passive: true });
 send();
}
