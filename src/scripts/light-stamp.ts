// The same bear used by Logo.astro, printed under the footer content.
const MARK = "/medvweb-bear-solid.svg?v=bear-globe-3";
const WORDMARK = "/medvweb-domain-arc.svg?v=bear-globe-4";
const GLOBE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="5 5 90 90" fill="none" stroke="#ffd21a" stroke-width="1">
 <g opacity=".58"><circle cx="50" cy="50" r="44"/><ellipse cx="50" cy="50" rx="27" ry="44"/><ellipse cx="50" cy="50" rx="11" ry="44"/>
 <path d="M50 6v88M6 50h88M15 25.5c17 10 53 10 70 0M15 74.5c17-10 53-10 70 0"/></g>
 <g fill="#fff1a1" stroke="none"><circle cx="25" cy="32" r="2"/><circle cx="73" cy="33" r="2.1"/><circle cx="27" cy="68" r="1.8"/><circle cx="88" cy="50" r="1.75"/></g>
</svg>`;
const clamp = (v: number, min: number, max: number) => Math.min(Math.max(min, max), Math.max(min, v));

export function createBearStamps(contact: HTMLElement, footer?: HTMLElement) {
  const active = new Set<() => void>();
  return {
    print(x: number, y: number, zone: DOMRect, heroEdge?: (x: number) => number) {
      const foot = footer?.getBoundingClientRect();
      const inFooter = !!foot && y >= foot.top;
      const rect = inFooter ? foot : zone;
      const size = Math.min(clamp(zone.width * .15, 116, 154), rect.height - 14);
      const inset = size / 2 + 5;
      const originX = clamp(x, zone.left + inset, zone.right - inset);
      // Keep the impression whole, with no footer rule cutting across the bear.
      const diagonal = heroEdge ? heroEdge(originX - inset)
        : inFooter ? foot.top : zone.top + (originX - zone.left + inset) * .044;
      const bottom = heroEdge ? Math.min(rect.bottom, innerHeight) : rect.bottom;
      const originY = clamp(y, Math.min(bottom - inset, Math.max(diagonal, 0) + inset), bottom - inset);
      if (active.size >= 4) active.values().next().value?.();
      const copies: HTMLElement[] = [];
      const remove = () => { copies.forEach((node) => node.remove()); active.delete(remove); };
      active.add(remove);

      {
        const area = inFooter && footer ? footer : contact;
        const parent = document.createElement("span");
        parent.dataset.bearStamp = "";
        parent.setAttribute("aria-hidden", "true");
        Object.assign(parent.style, {
          position: "absolute", display: "block", width: `${size}px`, height: `${size}px`,
          left: `${originX - rect.left - size / 2}px`, top: `${originY - rect.top - size / 2}px`,
          zIndex: "-1", pointerEvents: "none",
        });
        const seal = document.createElement("span");
        Object.assign(seal.style, {
          position: "absolute", display: "grid", placeItems: "center",
          inset: "2%", borderRadius: "50%", opacity: "0",
          border: "1px solid rgb(255 217 62 / .88)",
          boxShadow: "0 0 16px -6px #ffd21a, inset 0 0 17px -9px #ffd21a",
          background: "radial-gradient(circle, #221b0c 4%, #15130e 57%, #111110 77%)",
        });
        const globe = document.createElement("span");
        globe.innerHTML = GLOBE;
        Object.assign(globe.style, {
          position: "absolute", inset: "0", aspectRatio: "1",
          filter: "drop-shadow(0 0 3px rgb(255 210 26 / .45))",
        });
        const globeSvg = globe.firstElementChild as SVGSVGElement;
        globeSvg.style.width = "100%";
        globeSvg.style.height = "100%";
        const bear = document.createElement("img");
        bear.src = MARK;
        bear.alt = "";
        bear.draggable = false;
        Object.assign(bear.style, {
          width: "59%", height: "59%", marginTop: "-13%",
          filter: "drop-shadow(0 0 5px rgb(255 210 26 / .29))",
        });
        const word = document.createElement("img");
        word.src = WORDMARK;
        word.alt = "";
        word.draggable = false;
        Object.assign(word.style, {
          position: "absolute", inset: "0", width: "100%", height: "100%",
        });
        seal.append(globe, bear, word);
        parent.append(seal);
        area.append(parent);
        copies.push(parent);
        const initial = "scale(.62)", final = "scale(1.055)";
        const steps: Keyframe[] = [
          { transform: initial, opacity: 0 },
          { offset: .10, transform: final, opacity: 1 },
          { offset: .20, transform: "scale(1)", opacity: .98 },
          { offset: .56, transform: "scale(1)", opacity: .88 },
          { transform: "scale(1.085)", opacity: 0 },
        ];
        const animation = seal.animate(steps, { duration: 1450, easing: "linear", fill: "none" });
        animation.addEventListener("finish", remove, { once: true });
      }
      return { x: originX - zone.left, y: originY - zone.top };
    },
    clear() { active.forEach((remove) => remove()); active.clear(); },
  };
}
