import { apart, bearing } from "../tour";
import type { Fort } from "../land/land";

export type Mark = { fort: Fort; x: number; y: number };

/** Names that stand slanted over the peaks, as on an old panorama, each on a thin line. */
export class Names {
  readonly items = new Map<string, { b: HTMLButtonElement; l: SVGLineElement; far: HTMLElement; on: boolean }>();
  private svg: SVGSVGElement;
  constructor(
    box: HTMLElement,
    forts: Fort[],
    readonly o: { gap: number; rise: number; quiet?: boolean; pick: (f: Fort) => void },
  ) {
    this.svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    this.svg.setAttribute("aria-hidden", "true");
    box.append(this.svg);
    for (const f of forts) {
      const b = document.createElement("button"),
        far = document.createElement("small"),
        l = document.createElementNS("http://www.w3.org/2000/svg", "line");
      b.type = "button";
      b.append(f.name, " ", far);
      b.addEventListener("click", () => o.pick(f));
      if (o.quiet) {
        // the same names are in the strip below, in reach of the keyboard
        b.tabIndex = -1;
        b.setAttribute("aria-hidden", "true");
      }
      box.append(b);
      this.svg.append(l);
      this.items.set(f.id, { b, l, far, on: false });
    }
  }

  /** How far away everything is from here. */
  from(at: Fort, forts: Fort[]) {
    for (const f of forts) {
      const i = this.items.get(f.id)!;
      if (f === at) continue;
      const km = Math.round(apart(at, f) / 1000) || 1;
      i.far.textContent = `${km} km`;
      i.b.setAttribute("aria-label", `${f.name} ${km} km ${wind(bearing(at, f))}, fly there`);
    }
  }

  show(marks: Mark[]) {
    marks.sort((a, b) => a.x - b.x);
    const x = marks.map((m) => m.x),
      { gap, rise } = this.o;
    // peaks close together: spread their names, keep the lines on the peaks
    for (let k = 0; k < 24; k++) {
      let ok = true;
      for (let i = 1; i < x.length; i++) {
        const lack = gap - (x[i] - x[i - 1]);
        if (lack > 0.3) {
          x[i] += lack / 2;
          x[i - 1] -= lack / 2;
          ok = false;
        }
      }
      if (ok) break;
    }
    const seen = new Set<string>();
    marks.forEach((m, i) => {
      const t = this.items.get(m.fort.id)!,
        y = m.y - rise - Math.abs(x[i] - m.x) * 0.25;
      seen.add(m.fort.id);
      t.b.style.transform = `translate(${x[i].toFixed(1)}px, ${y.toFixed(1)}px) rotate(var(--slant))`;
      t.l.setAttribute("x1", m.x.toFixed(1));
      t.l.setAttribute("y1", m.y.toFixed(1));
      t.l.setAttribute("x2", x[i].toFixed(1));
      t.l.setAttribute("y2", y.toFixed(1));
      if (!t.on) {
        t.on = true;
        t.b.classList.add("on");
        t.l.classList.add("on");
      }
    });
    for (const [id, t] of this.items)
      if (t.on && !seen.has(id)) {
        t.on = false;
        t.b.classList.remove("on");
        t.l.classList.remove("on");
      }
  }
}

export function wind(a: number) {
  return ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"][
    Math.round((((a % 360) + 360) % 360) / 45) % 8
  ];
}
