// Shared geometry for the engraved wave and the DOM elements it reaches.
export const FRONT_ORIGIN = 10;
export const FRONT_DECELERATION = 2.45;
export const waveFront = (reach: number, life: number) =>
  FRONT_ORIGIN + reach * (1 - (1 - life) ** FRONT_DECELERATION);

type Box = { left: number; top: number; right: number; bottom: number };
const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const fract = (v: number) => v - Math.floor(v);
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

function phase(x: number, y: number) {
  let a = fract(Math.floor(x / 9) * 123.34);
  let b = fract(Math.floor(y / 9) * 456.21);
  const dot = a * (a + 45.32) + b * (b + 45.32);
  a += dot;
  b += dot;
  return fract(a * b) * 6.28318;
}

export function contactPoint(x: number, y: number, b: Box, radius = 0) {
  let px = clamp(x, b.left, b.right);
  let py = clamp(y, b.top, b.bottom);
  if (px === x && py === y) {
    // When tapped inside a card, wait for the nearest edge, not its center.
    const distances = [x - b.left, b.right - x, y - b.top, b.bottom - y];
    const side = distances.indexOf(Math.min(...distances));
    if (side === 0) px = b.left;
    if (side === 1) px = b.right;
    if (side === 2) py = b.top;
    if (side === 3) py = b.bottom;
  }
  const r = Math.min(radius, (b.right - b.left) / 2, (b.bottom - b.top) / 2);
  if (r > 0) {
    const cx = clamp(px, b.left + r, b.right - r);
    const cy = clamp(py, b.top + r, b.bottom - r);
    const n = Math.hypot(px - cx, py - cy);
    if (n > r) {
      px = cx + (px - cx) * r / n;
      py = cy + (py - cy) * r / n;
    }
  }
  return { x: px, y: py };
}

export function waveReaches(x: number, y: number, px: number, py: number, front: number, life: number) {
  const dx = px - x, dy = py - y, a = Math.atan2(dy, dx + .00001), s = phase(x, y);
  const bend = smoothstep(0, .18, life) * (6 * Math.sin(5 * a + s + life) + 3 * Math.sin(9 * a - s - life * 2));
  // Leading edge thickness, matching the shader's smoothstep for the front.
  return Math.hypot(dx, dy) + bend <= front + 1.8;
}

export function createImpacts(contact: HTMLElement, footer?: HTMLElement) {
  const card = footer ? contact.querySelector<HTMLElement>("[data-tilt-target]") : null;
  const labels = footer ? [
    ...contact.querySelectorAll<HTMLElement>("#contact-title, p[data-light-calm]"),
    ...footer.querySelectorAll<HTMLElement>("p[data-light-calm], a, button"),
  ] : [...contact.querySelectorAll<HTMLElement>(".hero-why li, .hero-actions a, .hero-phone")];
  const targets = [
    ...(card ? [{ el: card, isCard: true }] : []),
    ...labels.map((el) => ({ el, isCard: false })),
  ];
  const active = new Map<HTMLElement, Animation>();
  const touched: Set<HTMLElement>[] = [];
  const textBox = (el: HTMLElement) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  const react = (el: HTMLElement, cardHit: boolean, hitX: number, hitY: number) => {
    active.get(el)?.cancel();
    const animation = cardHit
      ? el.animate([
          { offset: 0, borderColor: "rgb(255 210 26 / .25)", boxShadow: "inset 0 0 0 rgb(255 210 26 / 0), 0 0 0 rgb(255 210 26 / 0)" },
          {
            offset: .19,
            borderColor: "rgb(255 225 102 / .80)",
            boxShadow: `inset ${-hitX * 11}px ${-hitY * 11}px 31px -21px rgb(255 210 26 / .62), ${hitX * 3}px ${hitY * 3}px 24px -8px rgb(255 210 26 / .41)`,
            translate: `${-hitX * 1.55}px ${-hitY * 1.55}px`,
          },
          { offset: .55, borderColor: "rgb(255 210 26 / .34)", boxShadow: "inset 0 0 12px -9px rgb(255 210 26 / .22), 0 0 13px -4px rgb(255 210 26 / .29)", translate: "0 0" },
          { offset: 1, borderColor: "var(--color-line-dark)", boxShadow: "inset 0 0 0 rgb(255 210 26 / 0), 0 0 0 rgb(255 210 26 / 0)", translate: "0 0" },
        ], { duration: 720, easing: "cubic-bezier(.24,.62,.34,1)" })
      : el.animate([
          { textShadow: "0 0 0 rgb(255 210 26 / 0)" },
          { offset: .2, textShadow: "0 0 .50em rgb(255 210 26 / .57), 0 0 .14em rgb(255 225 133 / .34)" },
          { textShadow: "0 0 0 rgb(255 210 26 / 0)" },
        ], { duration: 590, easing: "ease-out" });
    active.set(el, animation);
    const clear = () => { if (active.get(el) === animation) active.delete(el); };
    animation.addEventListener("finish", clear, { once: true });
    animation.addEventListener("cancel", clear, { once: true });
  };

  return {
    reset(slot: number) { touched[slot] = new Set(); },
    update(data: Float32Array, lifeSeconds: number, reach: number, zone: DOMRect) {
      const hits = targets.map((target) => {
        const { el, isCard } = target;
        const r = isCard ? el.getBoundingClientRect() : textBox(el);
        return { ...target, r, radius: isCard ? parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0 : 0 };
      });
      for (let o = 0; o < data.length; o += 3) {
        const x = data[o]!, y = data[o + 1]!, life = data[o + 2]! / lifeSeconds;
        const seen = touched[o / 3];
        if (!seen || life < .035 || life > .91) continue;
        const front = waveFront(reach, life);
        for (const { el, isCard, r, radius } of hits) {
          if (seen.has(el) || r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight) continue;
          const p = contactPoint(x, y, {
            left: r.left - zone.left, right: r.right - zone.left,
            top: r.top - zone.top, bottom: r.bottom - zone.top,
          }, radius);
          if (!waveReaches(x, y, p.x, p.y, front, life)) continue;
          seen.add(el);
          const hitX = clamp((p.x + zone.left - (r.left + r.right) / 2) / (r.width / 2), -1, 1);
          const hitY = clamp((p.y + zone.top - (r.top + r.bottom) / 2) / (r.height / 2), -1, 1);
          react(el, isCard, hitX, hitY);
        }
      }
    },
    clear() { active.forEach((animation) => animation.cancel()); active.clear(); },
  };
}
