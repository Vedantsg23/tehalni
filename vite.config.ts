import { readFileSync } from "node:fs";
import { defineConfig } from "vite";
import { Land } from "./src/land/land";
import { unpack } from "./src/land/unpack";
import { sentence } from "./src/page/words";
import { PLACES } from "./src/places";

/** Writes the forts into the page itself, for browsers without 3D or scripts, and for search engines. */
function forts() {
  const b = readFileSync("src/land/land.bin"),
    land = new Land(unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer));
  return land.forts
    .map(
      (f) => `<section id="${f.id}">
        <img loading="lazy" src="/stills/${f.id}.webp" width="1600" height="900" alt="${f.name} from the air" />
        <div>
          <h2>${f.name} <span lang="mr">${f.marathi}</span></h2>
          <p>${f.height.toLocaleString("en-IN")} m. ${PLACES[f.id].text}</p>
          <p>${sentence(f, land)}</p>
        </div>
      </section>`,
    )
    .join("\n      ");
}

export default defineConfig({
  plugins: [{ name: "forts", transformIndexHtml: { order: "pre", handler: (html) => html.replace("<!--forts-->", forts()) } }],
  build: { assetsInlineLimit: 0 },
});
