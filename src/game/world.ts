import * as THREE from 'three';
import {
  addInkOutline,
  createToonMaterial,
  getGlowTexture,
  getStoneTextures,
} from './materials';
import { BENCHES } from './store';
import { BiomeId } from './types';

export interface PlatformBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  bottomY: number;
  blockingWall?: boolean;
}

export interface BouncePad {
  x: number;
  y: number;
  z: number;
  radius: number;
  mesh: THREE.Group;
  squishTimer: number;
}

export interface HazardPool {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  topY: number;
  kind: 'acid' | 'spikes' | 'void_abyss';
}

export interface BreakableProp {
  id: string;
  kind: 'geo_rock' | 'soul_totem' | 'grub_jar';
  pos: THREE.Vector3;
  radius: number;
  hp: number;
  broken: boolean;
  group: THREE.Group;
  shakeTimer: number;
}

export interface NpcActor {
  id: string;
  name: string;
  title: string;
  pos: THREE.Vector3;
  lines: string[];
  actionLabel?: string;
  actionType?: 'upgrade_nail' | 'rest_bench' | 'challenge_boss';
  group: THREE.Group;
}

export interface BuiltWorld {
  root: THREE.Group;
  platforms: PlatformBox[];
  bouncePads: BouncePad[];
  hazards: HazardPool[];
  breakables: BreakableProp[];
  npcs: NpcActor[];
  animatedLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[];
  ambientParticles: THREE.Points;
  getBiomeAt: (x: number, y: number, z: number) => BiomeId;
  getGroundHeightAt: (x: number, z: number, currentY?: number) => number;
  updateWorld: (dt: number, time: number, playerPos: THREE.Vector3) => void;
}

/**
 * Constructs the Seamless 6-Biome + Elevated Dream Pantheon 3D Open World of Hallownest!
 * Includes Dirtmouth, Forgotten Crossroads, Greenpath, Fog Canyon / Teacher's Archives (Uumuu),
 * The Grimm Troupe Crimson Tent (Grimm), Godhome Candlelit Hall (Sly), and Wind-Swept Dream Pantheon (Markoth).
 */
export function buildHallownestOpenWorld(scene: THREE.Scene, rescuedGrubs: string[] = []): BuiltWorld {
  const root = new THREE.Group();
  root.name = 'HallownestOpenWorld';
  scene.add(root);

  const platforms: PlatformBox[] = [];
  const bouncePads: BouncePad[] = [];
  const hazards: HazardPool[] = [];
  const breakables: BreakableProp[] = [];
  const npcs: NpcActor[] = [];
  const animatedLights: { light: THREE.PointLight; baseIntensity: number; phase: number }[] = [];

  const { map: stoneTex, bumpMap: stoneBump } = getStoneTextures();
  const glowTex = getGlowTexture();

  // Helper to add a solid 3D platform or wall with stone bevels
  const addPlatform = (
    cx: number,
    topY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    colorHex: number,
    options?: { blockingWall?: boolean; trimColor?: number }
  ) => {
    const texClone = stoneTex.clone();
    texClone.needsUpdate = true;
    texClone.repeat.set(Math.max(1, w / 8), Math.max(1, d / 8));

    const mat = new THREE.MeshStandardMaterial({
      color: colorHex,
      map: texClone,
      bumpMap: stoneBump,
      bumpScale: 0.08,
      roughness: 0.86,
      metalness: 0.08,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(cx, topY - h * 0.5, cz);
    mesh.receiveShadow = true;
    mesh.castShadow = h > 1.5;
    root.add(mesh);

    if (options?.trimColor && !options.blockingWall) {
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(w + 0.28, 0.24, d + 0.28),
        createToonMaterial(options.trimColor)
      );
      trim.position.set(cx, topY - 0.12, cz);
      trim.receiveShadow = true;
      root.add(trim);
    }

    platforms.push({
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      topY,
      bottomY: topY - h,
      blockingWall: options?.blockingWall ?? false,
    });
    return mesh;
  };

  // Helper: Iconic Hallownest Wrought-Iron Lumafly Streetlamp
  const addLumaflyLamp = (x: number, y: number, z: number, lightColor = 0xe8f2ff, withPointLight = false) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);

    const ironMat = createToonMaterial(0x1f2533);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, 3.8, 8), ironMat);
    pole.position.y = 1.9;
    g.add(pole);

    // Curved wrought-iron hook
    const hookCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 3.75, 0),
      new THREE.Vector3(0.35, 4.18, 0),
      new THREE.Vector3(0.75, 3.92, 0),
    ]);
    const hook = new THREE.Mesh(new THREE.TubeGeometry(hookCurve, 10, 0.045, 6, false), ironMat);
    g.add(hook);

    // Glowing glass bulb + sprite halo
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshBasicMaterial({ color: lightColor })
    );
    bulb.position.set(0.75, 3.62, 0);
    g.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: lightColor,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.scale.setScalar(2.6);
    halo.position.set(0.75, 3.62, 0);
    g.add(halo);

    if (withPointLight) {
      const pl = new THREE.PointLight(lightColor, 2.2, 18);
      pl.position.set(0.75, 3.55, 0);
      g.add(pl);
      animatedLights.push({ light: pl, baseIntensity: 2.2, phase: Math.random() * 6.28 });
    }

    root.add(g);
  };

  // Helper: Iconic Ornate Hallownest Iron Bench
  const addBenchMesh = (x: number, y: number, z: number, accentColor = 0xdce8ff) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const ironMat = createToonMaterial(0x283042);
    const filigreeMat = createToonMaterial(0x52607d);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.14, 0.85), ironMat);
    seat.position.y = 0.56;
    addInkOutline(seat, 0.025);
    g.add(seat);

    const backrest = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.85, 0.12), filigreeMat);
    backrest.position.set(0, 1.05, -0.36);
    addInkOutline(backrest, 0.025);
    g.add(backrest);

    // Ornate scrolled armrests & legs
    for (const sx of [-1, 1]) {
      const sideScroll = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.055, 8, 16), ironMat);
      sideScroll.rotation.y = Math.PI * 0.5;
      sideScroll.position.set(sx * 1.18, 0.56, 0);
      g.add(sideScroll);
    }

    addLumaflyLamp(x + 2.1, y, z - 0.5, accentColor, true);
    root.add(g);
  };

  // Helper: Ancient Stone Archway framing paths between regions
  const addStoneArch = (x: number, y: number, z: number, rotY: number, width = 9, height = 8.5, color = 0x353f54) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    const mat = createToonMaterial(color);

    for (const sx of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.85, height, 10), mat);
      col.position.set(sx * width * 0.5, height * 0.5, 0);
      addInkOutline(col, 0.02);
      g.add(col);
    }
    const lintel = new THREE.Mesh(new THREE.TorusGeometry(width * 0.5, 0.72, 10, 22, Math.PI), mat);
    lintel.position.set(0, height * 0.88, 0);
    g.add(lintel);

    // Hallownest horned crest at apex
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), createToonMaterial(0x9aa9c4));
    crest.position.set(0, height * 0.88 + width * 0.5, 0);
    g.add(crest);

    root.add(g);
  };

  // Helper: Fungal / Pogo Bounce Mushroom
  const addBounceShroom = (x: number, y: number, z: number, color = 0xc96be8) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.75, 10), createToonMaterial(0xdbe3f0));
    stem.position.y = 0.38;
    g.add(stem);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.88, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      createToonMaterial(color, { emissive: color, emissiveIntensity: 0.28 })
    );
    cap.position.y = 0.72;
    addInkOutline(cap, 0.03);
    g.add(cap);
    root.add(g);

    bouncePads.push({ x, y: y + 0.85, z, radius: 1.25, mesh: g, squishTimer: 0 });
  };

  // Helper: Breakable Geo Rock, Soul Totem & Rescuable Grub in Glass Jar!
  const addGeoRock = (id: string, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.92, 0),
      createToonMaterial(0x4a556e)
    );
    rock.position.y = 0.72;
    addInkOutline(rock, 0.03);
    g.add(rock);

    for (let k = 0; k < 5; k++) {
      const shard = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.28, 0),
        createToonMaterial(0xdbe8ff, { emissive: 0x3b4e73, emissiveIntensity: 0.45 })
      );
      const a = (k / 5) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 0.62, 0.65 + (k % 2) * 0.32, Math.sin(a) * 0.62);
      g.add(shard);
    }
    root.add(g);
    breakables.push({
      id,
      kind: 'geo_rock',
      pos: new THREE.Vector3(x, y + 0.75, z),
      radius: 1.2,
      hp: 3,
      broken: false,
      group: g,
      shakeTimer: 0,
    });
  };

  const addSoulTotem = (id: string, x: number, y: number, z: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    const mat = createToonMaterial(0x9fb2cf, { emissive: 0x45608a, emissiveIntensity: 0.38 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 2.2, 10), mat);
    body.position.y = 1.1;
    addInkOutline(body, 0.03);
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 14, 14), mat);
    head.position.y = 2.35;
    addInkOutline(head, 0.03);
    g.add(head);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xe8f5ff,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
      })
    );
    glow.scale.setScalar(2.0);
    glow.position.y = 2.35;
    g.add(glow);

    root.add(g);
    breakables.push({
      id,
      kind: 'soul_totem',
      pos: new THREE.Vector3(x, y + 1.3, z),
      radius: 1.15,
      hp: 4,
      broken: false,
      group: g,
      shakeTimer: 0,
    });
  };

  const addGrubJar = (id: string, x: number, y: number, z: number) => {
    if (rescuedGrubs.includes(id)) return;
    const g = new THREE.Group();
    g.position.set(x, y, z);

    // Cute green segmented Grub inside! (also sketched in user's turnaround image!)
    const grubGroup = new THREE.Group();
    grubGroup.name = 'grub';
    const grubGreen = createToonMaterial(0x7ad678, { emissive: 0x204f24, emissiveIntensity: 0.25 });
    for (let s = 0; s < 3; s++) {
      const seg = new THREE.Mesh(new THREE.SphereGeometry(0.28 - s * 0.03, 12, 12), grubGreen);
      seg.position.set(0, 0.32 + s * 0.26, 0);
      addInkOutline(seg, 0.04);
      grubGroup.add(seg);
    }
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x090c12 })
      );
      eye.position.set(sx * 0.1, 0.88, 0.22);
      grubGroup.add(eye);
    }
    g.add(grubGroup);

    // Translucent Glass Jar + Metal Lid
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.56, 1.42, 16),
      new THREE.MeshBasicMaterial({
        color: 0xcff6ff,
        transparent: true,
        opacity: 0.36,
      })
    );
    jar.position.y = 0.71;
    jar.name = 'jarGlass';
    g.add(jar);

    const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.22, 14), createToonMaterial(0x505b73));
    lid.position.y = 1.48;
    lid.name = 'jarLid';
    g.add(lid);

    root.add(g);
    breakables.push({
      id,
      kind: 'grub_jar',
      pos: new THREE.Vector3(x, y + 0.75, z),
      radius: 1.1,
      hp: 1,
      broken: false,
      group: g,
      shakeTimer: 0,
    });
  };

  // =========================================================================
  // CONTIGUOUS BASE WORLD GROUND + BIOME PAVILIONS & BRIDGES
  // =========================================================================
  // Central Dirtmouth Plaza (`[-42..42, -42..42]`)
  addPlatform(0, 0, 0, 84, 6, 84, 0x232a3b, { trimColor: 0x3b465e });

  // North Highway + Forgotten Crossroads + False Knight Arena (`z: -42 .. -132`)
  addPlatform(0, 0, -86, 68, 6, 92, 0x1e283d, { trimColor: 0x344666 });

  // North-East City of Tears Rain Plaza & Hollow Knight Memorial Fountain (`[56, 0, -64]`)
  addPlatform(56, 0, -64, 52, 6, 52, 0x132642, { trimColor: 0x3a70ab });
  addPlatform(34, 0, -52, 24, 6, 22, 0x182b47, { trimColor: 0x386191 });

  // West Highway + Greenpath Sanctuary (`x: -42 .. -136`)
  addPlatform(-88, 0, 0, 94, 6, 72, 0x1a362c, { trimColor: 0x2f634c });

  // South-West Highway + Fog Canyon Teacher's Archives (`x: -55..-136, z: 36..132`)
  addPlatform(-92, 0, 84, 88, 6, 96, 0x163338, { trimColor: 0x2b6870 });
  // Connecting bridge Dirtmouth -> Archives
  addPlatform(-52, 0, 52, 32, 6, 32, 0x1c2f38, { trimColor: 0x335a66 });

  // East Highway + The Grimm Troupe Crimson Tent (`x: 42 .. 142`)
  addPlatform(92, 0, 0, 102, 6, 70, 0x2b1019, { trimColor: 0x5c1c2f });

  // South-East Highway + Godhome Candlelit Hall (`x: 52..136, z: 36..136`)
  addPlatform(92, 0, 86, 88, 6, 96, 0x362e22, { trimColor: 0x6e5d40 });
  addPlatform(52, 0, 52, 32, 6, 32, 0x2e2924, { trimColor: 0x574c3b });

  // South Approach Stairs -> Wind-Swept Dream Pantheon (`z: 42 .. 144`, ascending platforms!)
  addPlatform(0, 0, 62, 46, 6, 42, 0x242038, { trimColor: 0x453d69 });
  addPlatform(0, 1.8, 84, 24, 3.8, 12, 0x2f294a, { trimColor: 0x635694 });
  addPlatform(0, 3.8, 95, 20, 5.8, 11, 0x352e54, { trimColor: 0x796ab0 });

  // Markoth's Wind-Swept Dream Sanctuary Main Floor & Suspended Floating Platforms!
  addPlatform(0, 5.5, 114, 48, 3.5, 36, 0x292342, { trimColor: 0x8d82ba });
  // 5 Ornate Suspended Pantheon Combat Platforms (exact layout of bottom-left .avif Markoth fight!)
  addPlatform(-11, 8.6, 110, 7.5, 0.75, 5.5, 0x3b3459, { trimColor: 0xc2b6eb });
  addPlatform(11, 8.6, 110, 7.5, 0.75, 5.5, 0x3b3459, { trimColor: 0xc2b6eb });
  addPlatform(0, 10.8, 116, 8.5, 0.75, 5.8, 0x3b3459, { trimColor: 0xd8cef7 });
  addPlatform(-9, 12.2, 122, 6.8, 0.75, 5.2, 0x3b3459, { trimColor: 0xc2b6eb });
  addPlatform(9, 12.2, 122, 6.8, 0.75, 5.2, 0x3b3459, { trimColor: 0xc2b6eb });

  // Place ALL 6 Benches across Hallownest
  for (const b of BENCHES) {
    const col =
      b.biome === 'greenpath'
        ? 0xa4ffd1
        : b.biome === 'city_of_tears'
        ? 0x7ac7ff
        : b.biome === 'fog_canyon'
        ? 0x8efcf6
        : b.biome === 'crimson_tent'
        ? 0xff4769
        : b.biome === 'godhome'
        ? 0xffe096
        : 0xe6f2ff;
    addBenchMesh(b.x, b.y, b.z, col);
  }

  // =========================================================================
  // ZONE 1 DETAILS: DIRTMOUTH TOWN HUB (`[0, 0, 0]`)
  // =========================================================================
  // Gothic bug-shell houses around Dirtmouth Square
  const buildBugHouse = (x: number, z: number, rotY: number, w = 6.5, h = 6.8) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const shellHouse = new THREE.Mesh(
      new THREE.SphereGeometry(w * 0.5, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.68),
      createToonMaterial(0x2a3246)
    );
    shellHouse.scale.set(1, h / (w * 0.5), 0.88);
    addInkOutline(shellHouse, 0.02);
    g.add(shellHouse);

    // Warm lit round window
    const win = new THREE.Mesh(
      new THREE.CircleGeometry(0.75, 14),
      new THREE.MeshBasicMaterial({ color: 0xf7dca1 })
    );
    win.position.set(0, 2.8, w * 0.42);
    g.add(win);
    root.add(g);
  };
  buildBugHouse(-16, -15, 0.45);
  buildBugHouse(17, -14, -0.42);
  buildBugHouse(-19, 14, 2.4);
  buildBugHouse(19, 15, -2.4);

  // Dirtmouth Well with hanging chain
  const wellRim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.42, 10, 20), createToonMaterial(0x47536e));
  wellRim.rotation.x = Math.PI * 0.5;
  wellRim.position.set(0, 0.42, -19);
  root.add(wellRim);
  const wellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 9, 8), createToonMaterial(0x707d99));
  wellChain.position.set(0, 4.5, -19);
  root.add(wellChain);

  // NPC 1: ELDERBUG (standing beside Dirtmouth Bench!)
  {
    const eg = new THREE.Group();
    eg.position.set(3.8, 0, -5.6);
    eg.rotation.y = -0.45;
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.52, 1.48, 12), createToonMaterial(0x252b3b));
    cloak.position.y = 0.74;
    addInkOutline(cloak, 0.03);
    eg.add(cloak);
    const mask = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), createToonMaterial(0xe6ebf5));
    mask.position.set(0, 1.52, 0.08);
    addInkOutline(mask, 0.035);
    eg.add(mask);
    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.52, 8), createToonMaterial(0xe6ebf5));
      horn.position.set(sx * 0.22, 1.88, 0.05);
      horn.rotation.z = -sx * 0.25;
      eg.add(horn);
    }
    root.add(eg);
    npcs.push({
      id: 'elderbug',
      name: 'Elderbug',
      title: 'Resident of Dirtmouth',
      pos: new THREE.Vector3(3.8, 0, -5.6),
      lines: [
        'Ah, a traveller... Most who descend beneath our fading town lose their minds to the ancient sickness.',
        'Yet Hallownest stretches vast around us: Crossroads to the North, lush Greenpath West, Teacher\'s Archives South-West...',
        'To the East burns the Scarlet Tent of the Grimm Troupe, and Southward rise the golden halls of Godhome and the Dream Pantheon.',
        'Rest upon any Iron Bench to restore your Masks, attune Charms, or travel swiftly by Stagway.',
      ],
      group: eg,
    });
  }

  // NPC 2: NAILSMITH & FORGE ANVIL (Upgrade Nail damage & blade sheen!)
  {
    const ng = new THREE.Group();
    ng.position.set(-6.8, 0, -5.8);
    ng.rotation.y = 0.5;
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 14), createToonMaterial(0x4c5870));
    body.position.y = 0.72;
    addInkOutline(body, 0.03);
    ng.add(body);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.75, 12), createToonMaterial(0xe4eaf5));
    head.position.set(0, 1.48, 0.12);
    addInkOutline(head, 0.035);
    ng.add(head);
    const anvil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 0.6), createToonMaterial(0x78859e));
    anvil.position.set(1.15, 0.32, 0.45);
    addInkOutline(anvil, 0.03);
    ng.add(anvil);
    const forgeGlow = new THREE.PointLight(0xff9442, 1.8, 9);
    forgeGlow.position.set(-0.9, 1.2, -0.5);
    ng.add(forgeGlow);
    root.add(ng);

    npcs.push({
      id: 'nailsmith',
      name: 'Nailsmith',
      title: 'Master Bladesmith of Hallownest',
      pos: new THREE.Vector3(-6.8, 0, -5.8),
      lines: [
        'Hm! You carry an ancient Nail. Bring me Geo from fallen foes and crystalline deposits...',
        'Strike my anvil\'s blessing and I shall hone your edge toward the legendary Pure Nail!',
      ],
      actionLabel: 'Forge Nail Upgrade',
      actionType: 'upgrade_nail',
      group: ng,
    });
  }

  // =========================================================================
  // ZONE 2 DETAILS: FORGOTTEN CROSSROADS & FALSE KNIGHT ARENA (`[0, 0, -98]`)
  // =========================================================================
  addStoneArch(0, 0, -40, 0, 11, 9.5, 0x32405c);
  addStoneArch(0, 0, -78, 0, 13, 10.5, 0x3b4d70);

  // Elevated platforming ledges + Bounce Shroom + Grub #1 in Crossroads!
  addPlatform(-19, 3.4, -58, 10, 3.4, 9, 0x2c3a54, { trimColor: 0x526b96 });
  addPlatform(-19, 6.8, -72, 9, 0.9, 9, 0x324361, { trimColor: 0x6b89bd });
  addBounceShroom(-19, 3.4, -63.5, 0xb66eff);
  addGrubJar('grub_crossroads', -19, 6.8, -72);
  addGeoRock('geo_cr_1', 15, 0, -55);
  addGeoRock('geo_cr_2', 18, 0, -68);
  addSoulTotem('totem_cr_1', 12, 0, -75);

  // Glowing Orange Infection Pustules + Colossal Chained Black Egg Temple (`[0, 0, -124]`)!
  {
    const eggGroup = new THREE.Group();
    eggGroup.position.set(0, 0, -124);
    const eggShell = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 20, 16),
      createToonMaterial(0x1b2233)
    );
    eggShell.scale.set(1.15, 1.35, 0.95);
    eggShell.position.y = 5.5;
    addInkOutline(eggShell, 0.02);
    eggGroup.add(eggShell);

    const sealGlow = new THREE.Mesh(
      new THREE.CircleGeometry(2.6, 18),
      new THREE.MeshBasicMaterial({ color: 0xff8a2b })
    );
    sealGlow.position.set(0, 4.2, 6.85);
    eggGroup.add(sealGlow);
    root.add(eggGroup);
  }

  // City of Tears — Hollow Knight Memorial Fountain Statue & Rain Spires (`[56, 0, -70]`)
  {
    const fountain = new THREE.Group();
    fountain.position.set(56, 0, -70);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 20), createToonMaterial(0x233f63));
    basin.position.y = 0.45;
    fountain.add(basin);

    const waterPool = new THREE.Mesh(
      new THREE.CircleGeometry(4.8, 20),
      new THREE.MeshBasicMaterial({ color: 0x5cc4ff, transparent: true, opacity: 0.72 })
    );
    waterPool.rotation.x = -Math.PI * 0.5;
    waterPool.position.y = 0.94;
    fountain.add(waterPool);

    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 3.6, 12), createToonMaterial(0x36557d));
    ped.position.y = 2.4;
    fountain.add(ped);

    // Tall Pure Vessel Statue atop the Fountain!
    const statueBody = new THREE.Mesh(new THREE.ConeGeometry(0.95, 4.2, 12), createToonMaterial(0x6f90b8));
    statueBody.position.y = 6.1;
    addInkOutline(statueBody, 0.025);
    fountain.add(statueBody);

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.22, 2.2, 8), createToonMaterial(0x9ec0eb));
      horn.position.set(sx * 0.55, 8.9, 0);
      horn.rotation.z = -sx * 0.22;
      fountain.add(horn);
    }

    const cityLight = new THREE.PointLight(0x69c6ff, 2.8, 30);
    cityLight.position.set(0, 7.5, 2);
    fountain.add(cityLight);
    animatedLights.push({ light: cityLight, baseIntensity: 2.8, phase: 2.1 });
    root.add(fountain);

    addGrubJar('grub_city', 68, 0, -78);
    addSoulTotem('totem_city', 46, 0, -68);
  }

  // Glowing Pale Delicate Flowers beside Dirtmouth Bench (nod to the turnaround reference sketch!)
  for (let df = 0; df < 3; df++) {
    const fg = new THREE.Group();
    fg.position.set(-2.6 - df * 0.65, 0, -6.2 + (df % 2) * 0.55);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.65, 6), createToonMaterial(0x9dc2d4));
    stem.position.y = 0.32;
    fg.add(stem);
    const bloom = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    bloom.position.y = 0.68;
    fg.add(bloom);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xeef8ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
    );
    halo.scale.setScalar(0.95);
    halo.position.y = 0.68;
    fg.add(halo);
    root.add(fg);
  }

  for (let p = 0; p < 12; p++) {
    const a = (p / 12) * Math.PI * 2;
    const blob = new THREE.Mesh(
      new THREE.SphereGeometry(0.55 + (p % 3) * 0.35, 12, 12),
      createToonMaterial(0xff7a1f, { emissive: 0xd94800, emissiveIntensity: 0.65 })
    );
    blob.position.set(Math.cos(a) * 21.5, 0.45 + (p % 2) * 0.4, -98 + Math.sin(a) * 21.5);
    root.add(blob);
  }

  // =========================================================================
  // ZONE 3 DETAILS: GREENPATH SANCTUARY (`[-98, 0, 0]`)
  // =========================================================================
  addStoneArch(-42, 0, 0, Math.PI * 0.5, 11, 9.5, 0x295944);

  // Shimmering Emerald Acid Hazard Pool + Stepping Moss Stones + Pogo Shrooms!
  const acidMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 18),
    new THREE.MeshBasicMaterial({
      color: 0x5bf7a8,
      transparent: true,
      opacity: 0.78,
    })
  );
  acidMesh.rotation.x = -Math.PI * 0.5;
  acidMesh.position.set(-64, 0.08, 12);
  root.add(acidMesh);
  hazards.push({ minX: -74, maxX: -54, minZ: 4, maxZ: 20, topY: 0.25, kind: 'acid' });

  addBounceShroom(-60, 0, 12, 0x6dffb3);
  addBounceShroom(-68, 0, 12, 0x6dffb3);
  addPlatform(-64, 4.2, 22, 10, 4.2, 9, 0x26543f, { trimColor: 0x56b886 });
  addGrubJar('grub_greenpath', -64, 4.2, 22);
  addGeoRock('geo_gp_1', -92, 0, -22);
  addSoulTotem('totem_gp_1', -84, 0, -16);

  // Lush Sculpted 3D Curled Ferns & Glowing White Greenpath Buds
  const fernMat = createToonMaterial(0x3ba368);
  for (let f = 0; f < 24; f++) {
    const fx = -48 - Math.random() * 78;
    const fz = (Math.random() - 0.5) * 58;
    if (Math.hypot(fx + 64, fz - 12) < 13) continue;
    const fern = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.24, 8, 14, Math.PI * 1.4), fernMat);
    fern.position.set(fx, 0.9, fz);
    fern.rotation.y = Math.random() * Math.PI * 2;
    root.add(fern);
    if (f % 3 === 0) addLumaflyLamp(fx, 0, fz, 0xb8ffe1, false);
  }

  // =========================================================================
  // ZONE 4 DETAILS: FOG CANYON & TEACHER'S ARCHIVES — UUMUU ARENA (`[-98, 0, 95]`)
  // Faithful 3D build of Bottom-Right .avif panel: Emerald Specimen Glass Tubes + Wrought-Iron Platforms!
  // =========================================================================
  addStoneArch(-56, 0, 62, Math.PI * 0.25, 11, 9.5, 0x245e66);

  // Quirrel NPC outside Archives Bench!
  {
    const qg = new THREE.Group();
    qg.position.set(-70, 0, 74);
    qg.rotation.y = -0.8;
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.42, 12), createToonMaterial(0x3b4d6b));
    cloak.position.y = 0.72;
    addInkOutline(cloak, 0.03);
    qg.add(cloak);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), createToonMaterial(0xedf2fa));
    head.position.y = 1.48;
    addInkOutline(head, 0.035);
    qg.add(head);
    // Monomon's Mask worn as a hat on Quirrel's head!
    const hatMask = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), createToonMaterial(0xf7faff));
    hatMask.position.set(0, 1.82, 0.05);
    qg.add(hatMask);
    root.add(qg);

    npcs.push({
      id: 'quirrel',
      name: 'Quirrel',
      title: 'Apprentice of Monomon the Teacher',
      pos: new THREE.Vector3(-70, 0, 74),
      lines: [
        'My friend! Feel the static humming through these emerald glass chambers? Monomon\'s guardian Uumuu drifts ahead.',
        'Its outer membrane repels even the sharpest Nail! Strike an explosive Ooma core into it—or survive until I leap in to breach its shield!',
      ],
      group: qg,
    });
  }

  // Towering Glowing Emerald Glass Specimen Tubes surrounding Uumuu's Sanctum (Exact .avif bottom-right vibe!)
  const tubeFluidMat = new THREE.MeshBasicMaterial({
    color: 0x5ff7dc,
    transparent: true,
    opacity: 0.34,
  });
  const tubeCapMat = createToonMaterial(0x203438);
  for (let t = 0; t < 10; t++) {
    const a = (t / 10) * Math.PI * 2;
    const tx = -98 + Math.cos(a) * 23.5;
    const tz = 95 + Math.sin(a) * 23.5;
    const tg = new THREE.Group();
    tg.position.set(tx, 0, tz);

    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 13.5, 18), tubeFluidMat);
    cyl.position.y = 6.75;
    tg.add(cyl);

    const baseCap = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 1.1, 16), tubeCapMat);
    baseCap.position.y = 0.55;
    tg.add(baseCap);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 1.1, 16), tubeCapMat);
    topCap.position.y = 13.5;
    tg.add(topCap);

    if (t % 3 === 0) {
      const pl = new THREE.PointLight(0x69f7e4, 2.0, 22);
      pl.position.y = 5.5;
      tg.add(pl);
      animatedLights.push({ light: pl, baseIntensity: 2.0, phase: t });
    }
    root.add(tg);
  }

  // Wrought-Iron Multi-Tier Archive Platforms inside Uumuu Arena (with wrought-iron railings!)
  const archivePlatforms: [number, number, number, number, number][] = [
    [-98, 2.8, 95, 8.5, 6.5],
    [-109, 4.6, 89, 6.5, 5.2],
    [-87, 4.6, 89, 6.5, 5.2],
    [-109, 5.2, 102, 6.5, 5.2],
    [-87, 5.2, 102, 6.5, 5.2],
  ];
  for (const [px, py, pz, pw, pd] of archivePlatforms) {
    addPlatform(px, py, pz, pw, 0.65, pd, 0x22383d, { trimColor: 0x62b5b0 });
    // Decorative wrought-iron back railing matching .avif bottom-right!
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(pw - 0.4, 0.95, 0.12),
      createToonMaterial(0x182629)
    );
    rail.position.set(px, py + 0.48, pz - pd * 0.45);
    root.add(rail);
  }
  addGrubJar('grub_archives', -109, 5.2, 102);
  addSoulTotem('totem_arch_1', -79, 0, 78);

  // =========================================================================
  // ZONE 5 DETAILS: THE GRIMM TROUPE CRIMSON TENT (`[108, 0, 0]`)
  // Faithful 3D build of Top-Right .avif panel: Draped Scarlet Curtains + Glowing Masked Troupe Audience!
  // =========================================================================
  addStoneArch(62, 0, 0, Math.PI * 0.5, 12, 10.5, 0x591224);

  // Giant Crimson Draped Canopy & Curtains overhead
  const curtainMat = createToonMaterial(0x9e142e, {
    emissive: 0x3b0410,
    emissiveIntensity: 0.45,
    side: THREE.DoubleSide,
  });
  const tentCanopy = new THREE.Mesh(new THREE.ConeGeometry(28, 16, 16, 1, true), curtainMat);
  tentCanopy.position.set(108, 17, 0);
  root.add(tentCanopy);

  // Central Hanging Crimson Swag Drape (exact V-curtain seen in top-right .avif!)
  const swagDrape = new THREE.Mesh(new THREE.ConeGeometry(9.5, 11, 8), curtainMat);
  swagDrape.rotation.x = Math.PI;
  swagDrape.position.set(112, 13.5, -14);
  root.add(swagDrape);

  // Tiered Amphitheater of Glowing Red-Eyed Masked Troupe Spectators!
  const maskWhite = new THREE.MeshBasicMaterial({ color: 0xffd6de });
  const redHoodMat = createToonMaterial(0x821126, { emissive: 0x450512, emissiveIntensity: 0.5 });
  for (let row = 0; row < 2; row++) {
    for (let i = 0; i < 16; i++) {
      const a = THREE.MathUtils.lerp(-Math.PI * 0.75, Math.PI * 0.75, i / 15) - Math.PI * 0.5;
      const r = 22.5 + row * 3.2;
      const sx = 108 + Math.cos(a) * r;
      const sz = Math.sin(a) * r;
      if (sx < 88) continue; // Keep West entrance open!

      const spec = new THREE.Group();
      spec.position.set(sx, 2.2 + row * 2.8, sz);
      spec.lookAt(108, 2.0, 0);

      const hood = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.1, 10), redHoodMat);
      spec.add(hood);
      const face = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 10), maskWhite);
      face.scale.set(0.75, 1.15, 0.45);
      face.position.set(0, -0.1, 0.55);
      spec.add(face);
      root.add(spec);
    }
  }
  const grimmStageLight = new THREE.PointLight(0xff294d, 3.2, 34);
  grimmStageLight.position.set(108, 9, 0);
  root.add(grimmStageLight);
  animatedLights.push({ light: grimmStageLight, baseIntensity: 3.2, phase: 1.5 });
  addGrubJar('grub_crimson', 86, 0, 24);
  addGeoRock('geo_grimm_1', 84, 0, -20);

  // =========================================================================
  // ZONE 6 DETAILS: GODHOME — HALL OF GODS CANDLELIT ARENA (`[98, 0, 98]`)
  // Faithful 3D build of Top-Left .avif panel: Golden Wax Candles + Stone Bug-Choir Audience + Spiked Throne!
  // =========================================================================
  addStoneArch(68, 0, 68, -Math.PI * 0.25, 12, 10.5, 0x756343);

  // Spiked Bronze Nailsage Throne / Dais behind Sly (seen right behind Sly in top-left .avif!)
  const bronzeMat = createToonMaterial(0x6e5438);
  const throneMound = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 14), createToonMaterial(0x3b2a3d));
  throneMound.position.set(104, 1.2, 106);
  root.add(throneMound);
  for (let sp = -2; sp <= 2; sp++) {
    const hornSpike = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 5.2 - Math.abs(sp) * 0.55, 10),
      bronzeMat
    );
    hornSpike.position.set(104 + sp * 1.15, 2.6, 106.5);
    hornSpike.rotation.z = -sp * 0.14;
    addInkOutline(hornSpike, 0.025);
    root.add(hornSpike);
  }

  // Tiered Carved Stone Godseeker Choir Statues + Dozens of Glowing Wax Candles!
  const statueMat = createToonMaterial(0x9c8b70);
  const waxMat = createToonMaterial(0xf5ebd6);
  for (let i = 0; i < 22; i++) {
    const a = THREE.MathUtils.lerp(-0.4, Math.PI + 0.4, i / 21);
    const r = 21.5;
    const cx = 98 + Math.cos(a) * r;
    const cz = 98 + Math.sin(a) * r;

    // Stone Godseeker Choir Statue
    const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.8, 6, 10), statueMat);
    st.position.set(cx, 2.2 + (i % 2) * 1.2, cz);
    root.add(st);

    // Tall Flickering Wax Candle + Flame Sprite!
    const candleH = 1.4 + (i % 4) * 0.55;
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, candleH, 8), waxMat);
    const kx = 98 + Math.cos(a) * 18.8;
    const kz = 98 + Math.sin(a) * 18.8;
    candle.position.set(kx, candleH * 0.5, kz);
    root.add(candle);

    const flame = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffd982,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      })
    );
    flame.scale.set(0.95, 1.45, 1);
    flame.position.set(kx, candleH + 0.35, kz);
    root.add(flame);
  }
  const godhomeLight = new THREE.PointLight(0xffdba0, 2.9, 36);
  godhomeLight.position.set(98, 8.5, 98);
  root.add(godhomeLight);
  animatedLights.push({ light: godhomeLight, baseIntensity: 2.9, phase: 0.7 });

  // Godhome Boss Rematch Statue NPC!
  {
    const sg = new THREE.Group();
    sg.position.set(76, 0, 74);
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 2.2, 10), statueMat);
    ped.position.y = 1.1;
    sg.add(ped);
    const crest = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), createToonMaterial(0xffe08c));
    crest.position.y = 2.65;
    sg.add(crest);
    root.add(sg);

    npcs.push({
      id: 'godseeker_shrine',
      name: 'Hall of Gods Shrine',
      title: 'Pantheon Resonance',
      pos: new THREE.Vector3(76, 0, 74),
      lines: [
        'O tiny Vessel of Void and Shell... Through resonance, fallen Gods of Hallownest may be challenged anew!',
        'Attune this shrine to reawaken all defeated Bosses across Hallownest for glory and Geo!',
      ],
      actionLabel: 'Reawaken Defeated Bosses',
      actionType: 'challenge_boss',
      group: sg,
    });
  }
  addGrubJar('grub_godhome', 116, 0, 72);

  // =========================================================================
  // ZONE 7 DETAILS: WIND-SWEPT DREAM PANTHEON — MARKOTH ARENA (`[0, 5.5, 114]`)
  // Faithful 3D build of Bottom-Left .avif panel: Glowing White Pale Branches + Fluted Dark Columns!
  // =========================================================================
  const whiteBranchMat = new THREE.MeshBasicMaterial({ color: 0xf5f8ff });
  const darkColMat = createToonMaterial(0x1f2238);
  for (let c = 0; c < 8; c++) {
    const a = (c / 8) * Math.PI * 2;
    const px = Math.cos(a) * 21;
    const pz = 114 + Math.sin(a) * 16;
    if (pz < 100 && Math.abs(px) < 9) continue; // Keep stair entrance open

    const col = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, 15, 12), darkColMat);
    col.position.set(px, 12.5, pz);
    root.add(col);

    // Sculpted glowing white Pale Branches reaching inward!
    const brCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(px, 6.2, pz),
      new THREE.Vector3(px * 0.85, 8.8, pz),
      new THREE.Vector3(px * 0.72, 11.4, pz + (c % 2 === 0 ? 1.5 : -1.5)),
    ]);
    const br = new THREE.Mesh(new THREE.TubeGeometry(brCurve, 10, 0.14, 6, false), whiteBranchMat);
    root.add(br);
  }
  addGrubJar('grub_dream', -9, 12.2, 122);
  addGrubJar('grub_dirtmouth_secret', 24, 0, -28);

  // =========================================================================
  // FLOATING ATMOSPHERIC HALLOWNEST MOTES AROUND PLAYER (Lumafly / Soul / Spores / Embers)
  // =========================================================================
  const moteCount = 480;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    motePositions[i * 3 + 0] = (Math.random() - 0.5) * 90;
    motePositions[i * 3 + 1] = 0.5 + Math.random() * 16;
    motePositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const moteMat = new THREE.PointsMaterial({
    size: 0.42,
    map: glowTex,
    color: 0xdbeafe,
    transparent: true,
    opacity: 0.68,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const ambientParticles = new THREE.Points(moteGeo, moteMat);
  root.add(ambientParticles);

  // =========================================================================
  // SPATIAL QUERIES (BIOME DETECTION + ELEVATION COLLISION)
  // =========================================================================
  const getBiomeAt = (x: number, y: number, z: number): BiomeId => {
    if (z > 76 && Math.abs(x) < 34) return 'dream_realm';
    if (x > 30 && z < -38) return 'city_of_tears';
    if (x < -44 && z > 38) return 'fog_canyon';
    if (x < -44) return 'greenpath';
    if (x > 44 && z > 38) return 'godhome';
    if (x > 44) return 'crimson_tent';
    if (z < -42) return 'crossroads';
    void y;
    return 'dirtmouth';
  };

  const getGroundHeightAt = (x: number, z: number, currentY = 999): number => {
    let bestY = -40; // Pit fall threshold outside all platforms
    for (let i = 0; i < platforms.length; i++) {
      const p = platforms[i];
      if (p.blockingWall) continue;
      if (x >= p.minX - 0.35 && x <= p.maxX + 0.35 && z >= p.minZ - 0.35 && z <= p.maxZ + 0.35) {
        if (p.topY <= currentY + 1.15 && p.topY > bestY) {
          bestY = p.topY;
        }
      }
    }
    return bestY;
  };

  const updateWorld = (dt: number, time: number, playerPos: THREE.Vector3) => {
    // Flicker candles & specimen lights gently
    for (let i = 0; i < animatedLights.length; i++) {
      const al = animatedLights[i];
      al.light.intensity = al.baseIntensity * (0.9 + Math.sin(time * 5.2 + al.phase) * 0.1);
    }

    // Bounce mushroom squash & stretch recovery
    for (let i = 0; i < bouncePads.length; i++) {
      const bp = bouncePads[i];
      if (bp.squishTimer > 0) {
        bp.squishTimer = Math.max(0, bp.squishTimer - dt * 5);
        const s = 1 + Math.sin(bp.squishTimer * Math.PI) * 0.28;
        bp.mesh.scale.set(s, 1 / s, s);
      } else {
        bp.mesh.scale.set(1, 1, 1);
      }
    }

    // Shake breakables on hit & wiggle cute Grubs!
    for (let i = 0; i < breakables.length; i++) {
      const br = breakables[i];
      if (br.broken) continue;
      if (br.shakeTimer > 0) {
        br.shakeTimer = Math.max(0, br.shakeTimer - dt * 8);
        br.group.rotation.z = Math.sin(time * 55) * 0.14 * br.shakeTimer;
      } else {
        br.group.rotation.z = 0;
      }
      if (br.kind === 'grub_jar') {
        const grub = br.group.getObjectByName('grub');
        if (grub) {
          grub.position.y = Math.abs(Math.sin(time * 3.8 + i)) * 0.08;
          grub.rotation.y = Math.sin(time * 2.1 + i) * 0.35;
        }
      }
    }

    // Recenter floating motes smoothly around player region & tint by biome!
    const biome = getBiomeAt(playerPos.x, playerPos.y, playerPos.z);
    const targetMoteHex =
      biome === 'greenpath'
        ? 0x9effc8
        : biome === 'city_of_tears'
        ? 0x6ec6ff
        : biome === 'fog_canyon'
        ? 0x8efcf6
        : biome === 'crimson_tent'
        ? 0xff3b5c
        : biome === 'godhome'
        ? 0xffe49c
        : biome === 'dream_realm'
        ? 0xefe3ff
        : 0xdbeafe;
    moteMat.color.lerp(new THREE.Color(targetMoteHex), dt * 2.5);

    const posAttr = moteGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < moteCount; i++) {
      let mx = posAttr.getX(i);
      let my = posAttr.getY(i) + Math.sin(time * 0.9 + i) * dt * 0.45;
      let mz = posAttr.getZ(i);

      if (mx - playerPos.x > 45) mx -= 90;
      if (mx - playerPos.x < -45) mx += 90;
      if (mz - playerPos.z > 45) mz -= 90;
      if (mz - playerPos.z < -45) mz += 90;
      if (my > 17) my = 0.6;
      if (my < 0.4) my = 16.5;

      posAttr.setXYZ(i, mx, my, mz);
    }
    posAttr.needsUpdate = true;
  };

  return {
    root,
    platforms,
    bouncePads,
    hazards,
    breakables,
    npcs,
    animatedLights,
    ambientParticles,
    getBiomeAt,
    getGroundHeightAt,
    updateWorld,
  };
}
