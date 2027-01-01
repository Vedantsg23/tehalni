import type { Fort, Land } from "../land/land";

const list = (n: string[]) => (n.length < 2 ? n.join("") : `${n.slice(0, -1).join(", ")} and ${n[n.length - 1]}`);

/** Who can be seen from here, in a sentence. */
export function sentence(at: Fort, land: Land) {
  const others = land.forts.filter((f) => f !== at),
    seen = others.filter((f) => land.sees(at, f)).map((f) => f.name),
    hidden = others.filter((f) => !land.sees(at, f)).map((f) => f.name);
  if (!hidden.length) return "It is the only one that can see all the others.";
  if (hidden.length <= 3) return `You can see all the other forts from here but ${list(hidden)}.`;
  return `From here you can see ${list(seen)}. Hills hide the rest.`;
}
