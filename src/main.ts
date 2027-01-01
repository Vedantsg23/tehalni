import { World, type Weather } from "./draw/world";
import { sunAt } from "./draw/sun";
import { type Fort, Land } from "./land/land";
import landFile from "./land/land.bin?url";
import { unpack } from "./land/unpack";
import { css, DARK, fogAt, light, PALE } from "./page/colours";
import { type Mark, Names } from "./page/names";
import { Strip } from "./page/strip";
import { sentence } from "./page/words";
import { PLACES } from "./places";
import { Sound } from "./sound";
import { apart, Tour } from "./tour";

const root = document.documentElement,
  $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T,
  options = new URLSearchParams(location.search),
  calm = matchMedia("(prefers-reduced-motion: reduce)"),
  touch = matchMedia("(pointer: coarse)").matches,
  canvas = $<HTMLCanvasElement>("view");

/** What the three kinds of weather look like. How high the clouds reach depends on the fort. */
const SKIES: Record<string, (f: Fort) => Weather> = {
  clear: () => ({ sea: 220, closed: 0.7, wild: 1, haze: 0.85, thin: 0.0012, patchy: 0, cover: 0.42, high: 0.55, grey: 0, rain: 0 }),
  sea: (f) => ({
    sea: Math.min(960, f.y - 240),
    closed: 1,
    wild: 1,
    haze: 1.05,
    thin: 0.0012,
    patchy: 0,
    cover: 0,
    high: 0.5,
    grey: 0,
    rain: 0,
  }),
  rain: (f) => ({ sea: f.y - 280, closed: 0.6, wild: 1.2, haze: 6, thin: 0.0004, patchy: 0.9, cover: 0, high: 1, grey: 1, rain: 1 }),
};

let alive = false;
if (!options.has("flat")) begin().catch(flat);

/** No 3D here: leave the page as it is, with its pictures. */
function flat(why: unknown) {
  if (import.meta.env.DEV) console.log("pictures only:", why);
  alive = false;
  root.classList.remove("live", "ready", "flying", "away");
  root.removeAttribute("style");
  $("first")?.remove();
}

async function begin() {
  const soft = options.has("soft"),
    test = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: !soft });
  if (!test?.getExtension("EXT_color_buffer_float")) throw new Error("no WebGL 2 that can do this");
  test.getExtension("WEBGL_lose_context")?.loseContext();
  alive = true;
  root.classList.add("live");
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    flat("the graphics card went away");
  });

  // a picture to look at while the land is on its way
  const wanted = location.hash.slice(1),
    first = document.createElement("img");
  first.id = "first";
  first.alt = "";
  first.src = `${import.meta.env.BASE_URL}stills/${wanted in PLACES ? wanted : "rajgad"}.webp`;
  canvas.before(first);

  const answer = await fetch(landFile);
  if (!answer.ok) throw new Error("the land did not arrive");
  const land = new Land(unpack(await answer.arrayBuffer())),
    start = land.forts.find((f) => f.id === wanted) ?? land.forts[0],
    seen = new Map(land.forts.map((f) => [f, land.forts.filter((o) => o !== f && land.sees(f, o))])),
    world = new World(canvas, land, SKIES.sea(start), soft),
    tour = new Tour(start, land),
    strip = new Strip($<HTMLCanvasElement>("strip"), land),
    sound = new Sound();

  /* ---- going from fort to fort ---- */
  const go = (f: Fort) => {
    if (calm.matches) {
      world.prepare(f, true);
      strip.set(f);
      tour.jump(f);
      return;
    }
    if (!tour.fly(f)) return;
    root.classList.add("flying");
    later = () => {
      world.prepare(f);
      strip.next(f);
    };
  };
  let later: (() => void) | null = null;
  const peaks = new Names($("peaks"), land.forts, { gap: 27, rise: 46, quiet: true, pick: go }),
    names = new Names($("names"), land.forts, { gap: 23, rise: 11, pick: go });
  const arrive = (f: Fort) => {
    root.classList.remove("flying");
    $("name").textContent = f.name;
    $("marathi").textContent = f.marathi;
    $("text").textContent = `${f.height.toLocaleString("en-IN")} m. ${PLACES[f.id].text}`;
    $("sees").textContent = fires.size ? told() : sentence(f, land);
    peaks.from(f, land.forts);
    names.from(f, land.forts);
    strip.set(f);
    dirty = 3;
  };
  tour.onHalf = (f) => {
    world.shadeAround(f);
    root.classList.add("away");
  };
  tour.onLand = (f) => {
    arrive(f);
    history.replaceState(null, "", `#${f.id}`);
  };

  /* ---- time, weather, fire, sound ---- */
  const hour = $<HTMLInputElement>("hour"),
    clock = $("clock"),
    radios = [...document.querySelectorAll<HTMLInputElement>("#weather input")];
  let sky = "sea",
    want = Number(hour.value);
  world.hour = want;
  const say = () => {
    const h = Math.floor(want + 1 / 120),
      m = Math.floor((want + 1 / 120 - h) * 60),
      text = `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
    clock.textContent = text;
    hour.setAttribute("aria-valuetext", text);
  };
  hour.addEventListener("input", () => {
    want = Number(hour.value);
    say();
  });
  say();
  for (const r of radios) r.addEventListener("change", () => (sky = r.value));

  const fires = new Map<Fort, number>(), // when each one is lit
    burning = new Float32Array(48);
  let out = 0, // when they were put out
    asked: Fort | null = null;
  const lit = () => [...fires.values()].filter((t) => t <= world.time).length,
    told = () => {
      const n = lit() - 1;
      return n < 1 ? "The fire is lit. Who will see it?" : `${n === 11 ? "All 11" : n} ${n === 1 ? "fort has" : "forts have"} answered.`;
    };
  let answered = -1;
  const spread = (from: Fort) => {
    // whoever sees a fire lights one, too
    fires.clear();
    fires.set(from, world.time);
    const queue = [from];
    for (let f = queue.shift(); f; f = queue.shift())
      for (const o of seen.get(f)!) {
        const t = fires.get(f)! + 1.3 + apart(f, o) / 21000;
        if (t < (fires.get(o) ?? 1e9)) {
          fires.set(o, t);
          queue.push(o);
        }
      }
  };
  const fireButton = $<HTMLButtonElement>("fire"),
    fireText = fireButton.firstElementChild!;
  fireButton.addEventListener("click", () => {
    if (fires.size && !out) {
      out = world.time;
      fireText.textContent = "Light a fire";
      $("sees").textContent = sentence(tour.at, land);
      return;
    }
    fires.clear();
    out = 0;
    answered = -1;
    asked = tour.flight?.to ?? tour.at;
    fireText.textContent = "Put the fires out";
    if (want > 5.7 && want < 18.75) {
      // it needs the dark
      want = 19.25;
      hour.value = String(want);
      say();
    }
    if (sky === "rain") {
      sky = "clear";
      radios[0].checked = true;
    }
  });
  const soundButton = $("sound");
  soundButton.addEventListener("click", async () => {
    await sound.toggle();
    soundButton.textContent = sound.on ? "Sound on" : "Sound off";
    soundButton.setAttribute("aria-pressed", String(sound.on));
  });
  document.addEventListener("visibilitychange", () => document.hidden && sound.on && soundButton.click());

  /* ---- looking around ---- */
  let dirty = 3,
    idle = 0;
  const wide = () => 2 * Math.atan(Math.tan((world.cam.fov * Math.PI) / 360) * world.cam.aspect) * (180 / Math.PI);
  const drag = (el: HTMLElement, per: () => number, both: boolean) => {
    const held = new Map<number, { x: number; y: number }>();
    let last = 0,
      moved = 0,
      pulled = false,
      wideWas = 0;
    el.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      held.set(e.pointerId, { x: e.clientX, y: e.clientY });
      tour.spin = 0;
      moved = 0;
      pulled = held.size > 1;
      last = e.timeStamp;
      wideWas = 0;
    });
    // a name can be dragged, too. Only when nothing moved does it count as a click
    el.addEventListener("click", (e) => pulled && e.stopPropagation(), true);
    el.addEventListener("pointermove", (e) => {
      const p = held.get(e.pointerId);
      if (!p || tour.flight) return;
      const dx = e.clientX - p.x,
        dy = e.clientY - p.y;
      if (!pulled) {
        if (Math.hypot(dx, dy) < 5) return;
        pulled = true;
        root.classList.add("turning");
      }
      if (!el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      p.x = e.clientX;
      p.y = e.clientY;
      if (held.size === 2) {
        const [a, b] = [...held.values()],
          w = Math.hypot(a.x - b.x, a.y - b.y);
        if (wideWas) tour.zoom(wideWas / w);
        wideWas = w;
        return;
      }
      const k = per();
      tour.look(-dx * k, both ? dy * k : 0);
      const dt = Math.max(1, e.timeStamp - last) / 1000;
      last = e.timeStamp;
      moved = moved * 0.6 + ((-dx * k) / dt) * 0.4;
      idle = 0;
    });
    const end = (e: PointerEvent) => {
      if (!held.delete(e.pointerId)) return;
      if (!held.size) {
        root.classList.remove("turning");
        if (e.timeStamp - last < 60 && !calm.matches) tour.spin = Math.max(-150, Math.min(150, moved));
      }
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };
  drag(canvas, () => wide() / innerWidth, true);
  drag($("round"), () => 1 / strip.per, false);
  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) tour.look((e.deltaX * wide()) / innerWidth, 0);
      else tour.zoom(Math.exp(e.deltaY * (e.deltaMode ? 0.03 : 0.0011)));
      idle = 0;
    },
    { passive: false },
  );
  addEventListener("keydown", (e) => {
    if (tour.flight || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element).closest?.("input")) return;
    const k = e.key;
    if (k === "ArrowLeft") tour.turnTo(tour.heading - 24);
    else if (k === "ArrowRight") tour.turnTo(tour.heading + 24);
    else if (k === "ArrowUp") tour.look(0, 3);
    else if (k === "ArrowDown") tour.look(0, -3);
    else if (k === "+" || k === "=") tour.zoom(0.8);
    else if (k === "-") tour.zoom(1.25);
    else return;
    e.preventDefault();
    idle = 0;
  });
  addEventListener("hashchange", () => {
    const f = land.forts.find((o) => o.id === location.hash.slice(1));
    if (f) go(f);
  });

  /* ---- the picture ---- */
  let share = 1, // of the full resolution
    view = { w: 0, h: 0, free: 0 };
  const fit = () => {
    const w = innerWidth,
      h = innerHeight,
      panel = $("panel").offsetHeight,
      free = Math.max(h * 0.4, h - panel * 0.86),
      most = touch ? 1.5e6 : 3.2e6,
      px = Math.min(devicePixelRatio || 1, 2, Math.sqrt(most / (w * h))) * share * (Number(options.get("px")) || 1);
    view = { w, h, free };
    canvas.width = Math.round(w * px);
    canvas.height = Math.round(h * px);
    world.resize(canvas.width, canvas.height);
    strip.resize();
    tour.back = Math.max(1, Math.min(1.45, (free / w) * 0.62 + 0.55));
    world.cam.shift = 0.5 - free / 2 / h;
    // the horizon a third of the way down, but never so high that the names over it are cut off
    const down = Math.min(0.5, Math.max(0.32, 168 / free)),
      level = (-Math.atan((0.5 - down) * 2 * Math.tan((19 * Math.PI) / 180)) * 180) / Math.PI;
    tour.tilt += level - tour.level;
    tour.level = level;
    peaks.o.rise = h < 520 ? 16 : 46;
    dirty = 3;
  };
  addEventListener("resize", fit);

  const paint = () => {
    // colours that go with the light outside
    const e = (Math.asin(sunAt(world.hour)[1]) * 180) / Math.PI,
      grey = world.weather.grey,
      fog = fogAt(e, grey),
      ink = light(fog) > 0.19 ? DARK : PALE,
      s = root.style;
    s.setProperty("--fog", css(fog));
    s.setProperty("--ink", css(ink));
    s.setProperty("--sky-ink", css(e > 1.6 || (grey > 0.5 && e > -2) ? DARK : PALE));
    s.setProperty("--sun", e > -1 ? "var(--saffron)" : css(PALE));
    return { fog, ink, e };
  };
  const aboutLink = document.querySelector("#about summary")!;
  let marks: Mark[] = [],
    was = "";
  const labels = () => {
    const cam = world.cam,
      { w, h, free } = view,
      f = tour.flight,
      { fog, ink, e } = paint(),
      sun = sunAt(world.hour),
      key = [
        tour.heading.toFixed(2),
        tour.fov.toFixed(1),
        f?.t.toFixed(3),
        world.hour.toFixed(3),
        world.weather.grey.toFixed(2),
        dirty,
      ].join();
    if (!f) {
      // no names over the title, nor over the introduction while it is there
      const taken = (root.classList.contains("away") ? $("title") : $("how").parentElement!).getBoundingClientRect(),
        about = aboutLink.getBoundingClientRect();
      marks = [];
      for (const o of seen.get(tour.at)!) {
        const p = cam.spot(o.x, o.y + 6, o.z);
        if (!p || p.x < 0 || p.x * w > w - 84 || p.y < 0.06 || p.y * h > free) continue;
        const m = { fort: o, x: p.x * w, y: p.y * h };
        const top = m.y - peaks.o.rise - 104;
        if (m.x < taken.right + 12 && top < taken.bottom) continue;
        if (m.x + 96 > about.left && top < about.bottom) continue;
        marks.push(m);
      }
      peaks.show(marks);
    }
    if (key === was) return;
    was = key;
    const mix = f ? Math.min(1, Math.max(0, (f.t - 0.15) / 0.7)) : 0;
    strip.draw(
      tour.heading,
      wide(),
      mix * mix * (3 - 2 * mix),
      fog,
      ink,
      { a: (Math.atan2(sun[0], -sun[2]) * 180) / Math.PI, e },
      getComputedStyle(root).getPropertyValue("--saffron"),
    );
    if (!f) names.show(strip.marks(tour.at, seen.get(tour.at)!, tour.heading));
  };

  const step = (dt: number) => {
    world.time += calm.matches ? 0 : dt;
    tour.step(dt);
    // the hour and the weather go over smoothly
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 5),
      slow = calm.matches ? 1 : 1 - Math.exp(-dt * 1.15);
    world.hour = Math.abs(want - world.hour) < 0.002 ? want : world.hour + (want - world.hour) * k;
    const to = SKIES[sky](tour.flight && tour.flight.t > 0.3 ? tour.flight.to : tour.at),
      now = world.weather;
    for (const n of Object.keys(to) as (keyof Weather)[]) {
      const d = to[n] - now[n];
      now[n] = Math.abs(d) < 1e-3 * Math.max(1, Math.abs(to[n])) ? to[n] : now[n] + d * slow;
    }
    // fires
    if (asked && world.night > 0.35) {
      spread(asked);
      asked = null;
    }
    if (fires.size) {
      let i = 0,
        near = 0;
      const gone = out ? Math.max(0, 1 - (world.time - out) / 1.6) : 1,
        here = tour.flight && tour.flight.t > 0.5 ? tour.flight.to : tour.at;
      for (const [f, t] of fires) {
        const strong = Math.min(1, Math.max(0, (world.time - t) / 1.8)) * gone;
        burning.set([f.x, f.y, f.z, strong], i);
        i += 4;
        if (f === here) near = strong;
      }
      world.fires = burning.subarray(0, i);
      world.fire = near;
      world.fireAt = [here.x, here.y + 7, here.z];
      if (!gone) {
        fires.clear();
        out = 0;
        world.fires = burning.subarray(0, 0);
        world.fire = 0;
      } else if (!out && answered !== lit()) {
        answered = lit();
        $("sees").textContent = told();
      }
    }
    sound.follow(world.time, sky === "rain" ? 0.9 : tour.flight ? 1 : 0.5, world.weather.rain, world.fire);
  };

  const draw = () => {
    const cam = world.cam,
      { h, free, w } = view;
    tour.place(cam);
    // the angle is meant for the part above the panel
    const t = Math.max(Math.tan((tour.fov * Math.PI) / 360), Math.tan((tour.fov * 0.84 * Math.PI) / 360) * (free / w));
    cam.fov = (Math.atan((t * h) / free) * 360) / Math.PI;
    world.draw();
    labels();
    if (dirty) dirty--;
  };

  fit();
  arrive(start);
  await world.ready();
  if (!alive) return;
  world.prepare(start, true);
  world.shadeAround(start);
  if (options.has("still")) {
    root.classList.add("ready");
    first.remove();
    const set = (h: number, s: string) => {
      want = world.hour = h;
      sky = s;
      Object.assign(world.weather, SKIES[s](tour.at));
      tell();
    };
    const tell = () => {
      hour.value = String(want);
      for (const r of radios) r.checked = r.value === sky;
      say();
    };
    Object.assign(window, {
      world, tour, land,
      page: { step, draw, go, fit, set, fire: () => fireButton.click(), hour: (h: number) => ((want = world.hour = h), tell()), weather: (s: string) => ((sky = s), tell()) },
    }); // prettier-ignore
    return;
  }
  draw();
  root.classList.add("ready");
  setTimeout(() => first.remove(), 1500);

  let last = 0,
    turn = 0,
    took = 16,
    calmFor = 0;
  const loop = (now: number) => {
    if (!alive) return;
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - (last || now)) / 1000);
    if (last) took += (Math.min(120, now - last) - took) * 0.05;
    last = now;
    if (later && tour.flight && tour.flight.t > 0.02) {
      later();
      later = null;
    }
    idle += dt;
    step(dt);
    // when nobody touches anything, every second picture is enough for clouds and flags
    turn++;
    const busy = tour.moving || idle < 1.5 || Math.abs(want - world.hour) > 0.001 || fires.size > 0;
    if (!busy && (calm.matches ? !dirty : turn & 1)) return;
    draw();
    // a slow graphics card gets fewer points, not fewer pictures
    calmFor += dt;
    if (busy && calmFor > 1.6) {
      if (took > 26 && share > 0.42) share = Math.max(0.42, share * 0.82);
      else if (took < 15 && share < 1 && calmFor > 9) share = Math.min(1, share * 1.15);
      else return;
      calmFor = 0;
      fit();
    }
  };
  requestAnimationFrame(loop);
}
