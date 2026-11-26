# HOLLOW KNIGHT 3D — Hallownest Open World

A full **3D Open World Action-Metroidvania Web Game** inspired by Team Cherry's *Hollow Knight*, built with **Next.js 15**, **React 19**, **Three.js (WebGL + Post-Processing Bloom + Custom GLSL Shaders)**, **Zustand**, and a **Procedural Web Audio Soundtrack & SFX Engine**.

## Features

### Faithful 3D Sculpted Knight & Full Combat Arsenal
- **The Knight 3D Rig**: Sculpted chalk-white Vessel mask with twin bifurcated curved horns, hollow void eyes, 14-strip articulated slate-blue Mothwing Cloak with dynamic cloth motion, void legs, sheathed diagonal Nail on the back, and drawn combat Nail.
- **4-Directional Nail Combat & Combo**: Forehand/backhand crescent slashes, Overhead Up-Slash (`U`), and **Downward Nail Pogo (`X` / `Ctrl+Click`)** that bounces off enemies, bosses, and Fungal Bounce Mushrooms while resetting Dash & Double Jump.
- **3 Charged Nail Arts** (Hold `Left-Click` or `J`): **Great Slash**, **Dash Slash**, and **Cyclone Slash**.
- **Traversal Abilities**: Variable-height Jump, **Monarch Wings** 6-plume ethereal Double Jump (`Space × 2`), **Mothwing / Shade Cloak** Void Dash with invincibility frames & void afterimages (`Shift` / `K`), and **Crystal Heart** Super-Dash (`C`).
- **SOUL & Void Spells**: **Focus** healing (`Hold F`), **Vengeful Spirit / Shade Soul** (`Q`), **Desolate Dive / Descending Dark** (`E`), and **Howling Wraiths / Abyss Shriek** (`R`).
- **8 Iconic Charms & Nailsmith Upgrades**: *Wayward Compass, Soul Catcher, Shaman Stone, Quick Slash, Mark of Pride, Dashmaster, Unbreakable Strength, Grubsong*, plus Nail forging up to the **Pure Nail**.

### Seamless 8-Region 3D Open World & 6 Iconic Bosses
1. **Dirtmouth (Central Hub)** — Iron Bench, Lumafly Lamp, Delicate Flowers, Elderbug, Nailsmith Forge, and Hallownest Well.
2. **Forgotten Crossroads & Black Egg Temple** — Subterranean arches, Husks, Husk Guards, Primal Aspids, Black Egg Temple, and **False Knight**.
3. **City of Tears** — Perpetual rain plaza, **Hollow Knight Memorial Fountain Statue**, Soul Twisters, and Stagway Bench.
4. **Greenpath** — Lush emerald sanctuary, acid pools, pogo shrooms, Moss Knights, Vengeflies, and **Hornet**.
5. **Fog Canyon / Teacher's Archives** — Towering glowing emerald specimen glass tubes, wrought-iron platforms, Quirrel, floating Oomas, and **Uumuu**.
6. **The Grimm Troupe Crimson Tent** — Scarlet gothic curtains, masked Troupe spectators, and **Nightmare King Grimm**.
7. **Godhome (Hall of Gods)** — Flickering wax candles, stone choir statues, Pantheon shrine, and **Great Nailsage Sly**.
8. **Wind-Swept Dream Pantheon** — Glowing white Pale branches, suspended floating platforms, and **Markoth**.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Deploy to Vercel via GitHub

1. Push this repository to GitHub:
   ```bash
   git add .
   git commit -m "Hollow Knight 3D Open World"
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. Open [vercel.com/new](https://vercel.com/new), import your GitHub repository, and click **Deploy**.
