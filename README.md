# Tehalni

**[tehalni.vercel.app](https://tehalni.vercel.app)**: twelve hill forts near Pune in real 3D terrain, and which of them can see each other.

<a href="https://tehalni.vercel.app"><img src="docs/tehalni.webp" alt="Sunrise over a sea of cloud. Rajgad throws its shadow on it, with Torna behind. The view flies to Torna, the clouds sink and the day goes by, then it flies on to Sinhagad. Night falls, a fire is lit there, and the other forts answer with fires of their own." width="100%"></a>

Tehalni (टेहळणी) is Marathi for keeping a lookout. You stand above a fort, look around, and fly to any other fort that you can see from there.

- Drag to look around. Scroll or pinch to look closer.
- Pick a name on the horizon to fly there.
- Move the sun, from five in the morning to half past eight at night.
- Let clouds fill the valleys, or let it rain.
- Light a fire, and every fort that sees it lights one too.

## The hills are real

The heights come from NASA's Shuttle Radar Topography Mission: one for every 30 metres, measured from space in 2000.

- **The map.** [`tools/terrain.py`](tools/terrain.py) joins eight tiles, takes out the horns and holes that the radar saw at cliffs, and packs everything into 1.9 MB. That is 82 by 82 km round the forts, and 245 by 245 km for the horizon.
- **Who can see whom.** For each pair, the page walks along the line between two towers and looks for land in the way. It counts in the curve of the earth and the way air bends light. 41 of the 66 pairs can see each other. Torna, the first fort Shivaji took, sees all eleven others. See [`land.ts`](src/land/land.ts).
- **A check.** [A trekking guide](https://www.indiahikes.com/documented-trek/rajgad-trek) lists the forts you can see from Rajgad on a clear day. Nine of them are on this page, and the numbers find all nine.
- **The horizon.** The drawing at the bottom is the skyline of the fort you are on, once round, worked out from the same heights.

Some things are not in the data, so I added them:

- Lingana is a needle of rock. It is narrower than NASA's radar could see, so the data shows a hill 165 metres too low. I built the needle back up to its surveyed height. Other narrow summits got their last metres back the same way.
- Between two heights 30 metres apart, the page fills in gullies that follow the slope, and cliffs and ledges like those that old lava flows left in these hills.
- The walls stand where the land falls away steepest round each summit ([`tools/walls.py`](tools/walls.py)). They follow the real plateaus, but they are not a survey of the real walls.

## How it is drawn

There is no 3D library here. It is WebGL 2 and 40 KB of script.

- **Land.** Small squares of ground near you, large ones far away, and points that slide into place so that you never see them change. When you set off for a fort, the graphics card works out the land around it to four metres ([`shape.glsl`](src/shaders/shape.glsl)).
- **Shadows.** For every place on the map: how high would you have to climb to see the sun? Looking 1, 2, 4, 8 steps towards the sun and so on answers that in ten passes. The clouds use the same answer, and that's why Rajgad throws its shadow on them at sunrise ([`shade.glsl`](src/shaders/shade.glsl)).
- **Sky.** Sunlight scattered by air and haze, for the real height of the sun over Pune on 20 September.
- **Clouds.** A layer with hills and valleys of its own. Each ray walks down to it, then a little way in ([`mist.glsl`](src/shaders/mist.glsl)).
- **Sound.** Wind, rain and fire are made from noise. Nothing is recorded.

## It should work for everyone

- Everything you can do with a finger also has a button or a key. The arrow keys turn you round.
- Without 3D, or without scripts, the page shows all twelve forts with pictures and the same facts.
- If your device asks for less motion, you don't fly. You are simply there.
- A slow graphics card gets fewer pixels instead of fewer pictures. When you don't touch anything, the page draws half as often.

## Run it

```bash
npm install
npm run dev
```

`npm run build` makes the site. To make the map again, put the SRTM tiles N17 to N19 by E072 to E074 (`.hgt`) in a folder and run `python3 tools/terrain.py folder`. `tools/stills.py` takes the pictures for browsers without 3D.

## Sources

Heights: NASA SRTM, public domain. Facts about the forts: Wikipedia on [Rajgad](https://en.wikipedia.org/wiki/Rajgad_Fort), [Torna](https://en.wikipedia.org/wiki/Torna_Fort), [Sinhagad](https://en.wikipedia.org/wiki/Battle_of_Sinhagad), [Raigad](https://en.wikipedia.org/wiki/Raigad_Fort), [Lingana](https://en.wikipedia.org/wiki/Lingana), [Lohagad](https://en.wikipedia.org/wiki/Lohagad), [Visapur](https://en.wikipedia.org/wiki/Visapur_Fort), [Tung](https://en.wikipedia.org/wiki/Tung_Fort), [Korigad](https://en.wikipedia.org/wiki/Korigad) and [Rohida](https://en.wikipedia.org/wiki/Rohida_fort), and [The Week](https://www.theweek.in/news/defence/2026/03/21/february-4-1670-gadh-aala-pan-sinh-gela-the-capture-of-sinhgarh-fort.html) for the burning hut.

Typeface: [Eczar](https://github.com/rosettatype/eczar) by Vaibhav Singh, Rosetta. The sky follows [Sébastien Hillaire's method](https://sebh.github.io/publications/egsr2020.pdf), and the gullies an idea by [Clay John](https://www.shadertoy.com/view/MtGcWh).
