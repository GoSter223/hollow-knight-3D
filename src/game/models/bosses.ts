import * as THREE from 'three';
import {
  addInkOutline,
  createJellyMembraneMaterial,
  createSlashArcMaterial,
  createToonMaterial,
  getCloakTexture,
  getGlowTexture,
} from '../materials';
import { BossId } from '../types';
import { createNailMesh } from './knight';

export interface FloorHazardZone {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  radius: number;
  timer: number;
  activeStart: number;
  activeEnd: number;
  maxLife: number;
  kind: 'grimm_spike' | 'uumuu_zap' | 'shockwave_ring';
}

export interface BossEntity {
  id: BossId;
  name: string;
  subtitle: string;
  themeColor: string;
  arenaCenter: THREE.Vector3;
  arenaRadius: number;
  group: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  geoReward: number;

  engaged: boolean;
  defeated: boolean;
  phase: number;
  hurtFlash: number;

  // Boss-specific sub-parts & state
  moveName: string;
  moveTimer: number;
  moveIndex: number;
  subFlag: boolean;

  // Sly Greatnail & Slash
  weaponPivot?: THREE.Group;
  slashArcMesh?: THREE.Mesh;
  slashArcMat?: THREE.ShaderMaterial;

  // Grimm Bat Cloak Wings
  capeLeft?: THREE.Group;
  capeRight?: THREE.Group;
  pufferDone75?: boolean;
  pufferDone40?: boolean;

  // Markoth Orbiting Dreamshields
  dreamShields?: THREE.Group[];
  shieldOrbitAngle: number;
  shieldOrbitRadius: number;

  // Uumuu Jellyfish Shield & Quirrel Assist
  jellyMat?: THREE.ShaderMaterial;
  coreGroup?: THREE.Group;
  shielded: boolean;
  vulnerableTimer: number;
  quirrelTimer: number;

  // False Knight Stagger Maggot
  staggerTimer: number;
  maggotHead?: THREE.Group;
}

/**
 * Sculpts ALL 5 Iconic 3D Bosses of Hallownest (matching every boss in the user's .avif reference + False Knight!)
 */
export function createBossEntity(id: BossId): BossEntity {
  const group = new THREE.Group();
  const cloakTex = getCloakTexture();

  // =========================================================================
  // 1. GREAT NAILSAGE SLY (Top-Left .avif panel: tiny wide-eyed master + giant Greatnail!)
  // =========================================================================
  if (id === 'sly') {
    const center = new THREE.Vector3(98, 0, 98);
    // Tiny compact cloak & bug head
    const cloak = new THREE.Mesh(
      new THREE.ConeGeometry(0.46, 0.92, 14),
      createToonMaterial(0x70263b, { map: cloakTex })
    );
    cloak.position.y = 0.52;
    addInkOutline(cloak, 0.038);
    group.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 16), createToonMaterial(0xdbe0eb));
    head.scale.set(1.12, 0.92, 0.95);
    head.position.y = 1.05;
    addInkOutline(head, 0.04);
    group.add(head);

    // Huge glossy compound bug eyes + bushy Nailsage brows + antennae
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x060810 });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 14), eyeMat);
      eye.position.set(sx * 0.21, 1.05, 0.26);
      group.add(eye);

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      glint.position.set(sx * 0.19, 1.12, 0.4);
      group.add(glint);

      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.025, 0.55, 6), eyeMat);
      ant.position.set(sx * 0.16, 1.52, 0.1);
      ant.rotation.z = -sx * 0.38;
      group.add(ant);
    }

    // COLOSSAL GREATNAIL (nearly 3x Sly's body height — exact silhouette from top-left reference!)
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0, 0.78, 0);
    const greatNail = createNailMesh(2.45).group;
    greatNail.scale.set(2.9, 2.55, 2.2);
    greatNail.position.set(0.35, 0.15, 0.2);
    greatNail.rotation.z = -0.35;
    weaponPivot.add(greatNail);
    group.add(weaponPivot);

    const slashArcMat = createSlashArcMaterial(0xfff0c4, 0xffffff);
    const slashArcMesh = new THREE.Mesh(new THREE.RingGeometry(1.4, 4.6, 36), slashArcMat);
    slashArcMesh.rotation.x = -Math.PI * 0.5;
    slashArcMesh.position.y = 0.85;
    slashArcMesh.visible = false;
    group.add(slashArcMesh);

    group.position.copy(center);
    return {
      id,
      name: 'GREAT NAILSAGE SLY',
      subtitle: 'God of Nails & Sage of the Pantheon',
      themeColor: '#f6d58e',
      arenaCenter: center,
      arenaRadius: 19,
      group,
      pos: center.clone(),
      vel: new THREE.Vector3(),
      hp: 620,
      maxHp: 620,
      radius: 0.95,
      height: 1.65,
      geoReward: 480,
      engaged: false,
      defeated: false,
      phase: 1,
      hurtFlash: 0,
      moveName: 'idle',
      moveTimer: 1.0,
      moveIndex: 0,
      subFlag: false,
      weaponPivot,
      slashArcMesh,
      slashArcMat,
      shieldOrbitAngle: 0,
      shieldOrbitRadius: 0,
      shielded: false,
      vulnerableTimer: 0,
      quirrelTimer: 0,
      staggerTimer: 0,
    };
  }

  // =========================================================================
  // 2. NIGHTMARE KING GRIMM (Top-Right .avif panel: tall scarlet horned mask + bat-wing crimson cloak!)
  // =========================================================================
  if (id === 'grimm') {
    const center = new THREE.Vector3(108, 0, 0);
    const darkBodyMat = createToonMaterial(0x16070d);
    const crimsonCapeMat = createToonMaterial(0xd91e3c, {
      emissive: 0x590817,
      emissiveIntensity: 0.35,
      map: cloakTex,
      side: THREE.DoubleSide,
    });
    const scarletMaskMat = createToonMaterial(0xf7cad2);

    // Tall slender aristocratic torso & legs
    const torso = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.25, 14), darkBodyMat);
    torso.position.y = 1.28;
    addInkOutline(torso, 0.03);
    group.add(torso);

    // High Vampire Collar
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.28, 0.62, 14, 1, true),
      crimsonCapeMat
    );
    collar.position.y = 2.25;
    group.add(collar);

    // Swept Two-Horned Crimson/Pale Mask + Blazing Scarlet Slit Eyes
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 16), scarletMaskMat);
    head.scale.set(0.86, 1.12, 0.92);
    head.position.y = 2.58;
    addInkOutline(head, 0.035);
    group.add(head);

    const scarletEyeMat = new THREE.MeshBasicMaterial({ color: 0xff1e42 });
    for (const sx of [-1, 1]) {
      const crownHorn = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.92, 10),
        createToonMaterial(0xc91c38, { emissive: 0x450510, emissiveIntensity: 0.3 })
      );
      crownHorn.position.set(sx * 0.26, 3.12, -0.08);
      crownHorn.rotation.z = -sx * 0.28;
      crownHorn.rotation.x = -0.22;
      addInkOutline(crownHorn, 0.035);
      group.add(crownHorn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), scarletEyeMat);
      eye.scale.set(0.85, 1.35, 0.5);
      eye.position.set(sx * 0.16, 2.56, 0.36);
      group.add(eye);
    }

    // Articulated Scalloped Bat-Wing Cloak Panels (opens dramatically like top-right .avif!)
    const buildBatWingPanel = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.22, 2.22, 0.05);

      const wingShape = new THREE.Shape();
      wingShape.moveTo(0, 0);
      wingShape.lineTo(side * 1.95, 0.28);
      wingShape.quadraticCurveTo(side * 2.15, -0.75, side * 1.75, -1.65);
      // Scalloped bat-cloak points along bottom hem!
      wingShape.quadraticCurveTo(side * 1.35, -1.25, side * 1.12, -1.78);
      wingShape.quadraticCurveTo(side * 0.75, -1.32, side * 0.48, -1.85);
      wingShape.quadraticCurveTo(side * 0.2, -1.4, 0, -1.72);
      wingShape.closePath();

      const wingGeo = new THREE.ExtrudeGeometry(wingShape, {
        depth: 0.03,
        bevelEnabled: false,
      });
      const wingMesh = new THREE.Mesh(wingGeo, crimsonCapeMat);
      addInkOutline(wingMesh, 0.02, 0x090205);
      pivot.add(wingMesh);
      return pivot;
    };

    const capeLeft = buildBatWingPanel(-1);
    const capeRight = buildBatWingPanel(1);
    group.add(capeLeft, capeRight);

    const grimmLight = new THREE.PointLight(0xff2448, 2.2, 12);
    grimmLight.position.y = 2.1;
    group.add(grimmLight);

    group.position.copy(center);
    return {
      id,
      name: 'NIGHTMARE KING GRIMM',
      subtitle: 'Master of the Scarlet Flame',
      themeColor: '#ff3355',
      arenaCenter: center,
      arenaRadius: 20,
      group,
      pos: center.clone(),
      vel: new THREE.Vector3(),
      hp: 720,
      maxHp: 720,
      radius: 1.05,
      height: 3.2,
      geoReward: 600,
      engaged: false,
      defeated: false,
      phase: 1,
      hurtFlash: 0,
      moveName: 'idle',
      moveTimer: 1.2,
      moveIndex: 0,
      subFlag: false,
      capeLeft,
      capeRight,
      shieldOrbitAngle: 0,
      shieldOrbitRadius: 0,
      shielded: false,
      vulnerableTimer: 0,
      quirrelTimer: 0,
      staggerTimer: 0,
    };
  }

  // =========================================================================
  // 3. MARKOTH (Bottom-Left .avif panel: Crimson horned moth helmet + fluffy cream mane + Dreamshield!)
  // =========================================================================
  if (id === 'markoth') {
    const center = new THREE.Vector3(0, 7.5, 114);

    // Layered tattered magenta moth wings/cloak
    const mothCloakMat = createToonMaterial(0x7c365c, { map: cloakTex, side: THREE.DoubleSide });
    const mothCloak = new THREE.Mesh(new THREE.ConeGeometry(0.76, 2.05, 12), mothCloakMat);
    mothCloak.position.y = 1.25;
    addInkOutline(mothCloak, 0.032);
    group.add(mothCloak);

    // Thick Fluffy Cream-Gold Moth Neck Mane (ring of sculpted tufts matching bottom-left .avif!)
    const maneMat = createToonMaterial(0xf2dfb6);
    const maneGroup = new THREE.Group();
    maneGroup.position.y = 2.12;
    for (let m = 0; m < 10; m++) {
      const a = (m / 10) * Math.PI * 2;
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), maneMat);
      tuft.position.set(Math.cos(a) * 0.42, (m % 2) * 0.06, Math.sin(a) * 0.42);
      addInkOutline(tuft, 0.035);
      maneGroup.add(tuft);
    }
    group.add(maneGroup);

    // Crimson Moth Warrior Helmet + Inward Crescent Horns + Glowing White Eyes
    const helmMat = createToonMaterial(0x942c47);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 16, 16), helmMat);
    head.position.y = 2.52;
    addInkOutline(head, 0.035);
    group.add(head);

    for (const sx of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.24, 2.68, 0),
        new THREE.Vector3(sx * 0.48, 3.05, 0),
        new THREE.Vector3(sx * 0.22, 3.45, 0),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 14, 0.075, 8, false), helmMat);
      addInkOutline(horn, 0.035);
      group.add(horn);

      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.095, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xf7fbff })
      );
      eye.position.set(sx * 0.15, 2.5, 0.35);
      group.add(eye);
    }

    // Orbiting Golden Dreamshields (2 created; 2nd activates in Phase 2!)
    const dreamShields: THREE.Group[] = [];
    const goldMat = createToonMaterial(0xf7cf6d, { emissive: 0x8f6214, emissiveIntensity: 0.55 });
    for (let s = 0; s < 2; s++) {
      const shGroup = new THREE.Group();
      const petal = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 6), goldMat);
      petal.rotation.z = Math.PI * 0.5;
      petal.scale.set(1, 1, 0.55);
      addInkOutline(petal, 0.04);
      shGroup.add(petal);

      const glow = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowTexture(),
          color: 0xffe89e,
          transparent: true,
          opacity: 0.7,
          blending: THREE.AdditiveBlending,
        })
      );
      glow.scale.setScalar(2.1);
      shGroup.add(glow);
      if (s === 1) shGroup.visible = false;
      group.add(shGroup);
      dreamShields.push(shGroup);
    }

    group.position.copy(center);
    return {
      id,
      name: 'MARKOTH',
      subtitle: 'Radiant Dream of the Fallen Moth Tribe',
      themeColor: '#f5d98e',
      arenaCenter: new THREE.Vector3(0, 5.5, 114),
      arenaRadius: 21,
      group,
      pos: center.clone(),
      vel: new THREE.Vector3(),
      hp: 580,
      maxHp: 580,
      radius: 1.05,
      height: 2.9,
      geoReward: 520,
      engaged: false,
      defeated: false,
      phase: 1,
      hurtFlash: 0,
      moveName: 'drift',
      moveTimer: 2.5,
      moveIndex: 0,
      subFlag: false,
      dreamShields,
      shieldOrbitAngle: 0,
      shieldOrbitRadius: 3.4,
      shielded: false,
      vulnerableTimer: 0,
      quirrelTimer: 0,
      staggerTimer: 0,
    };
  }

  // =========================================================================
  // 4. UUMUU (Bottom-Right .avif panel: Giant Translucent Electrified Jellyfish + Golden Multi-Orb Nucleus!)
  // =========================================================================
  if (id === 'uumuu') {
    const center = new THREE.Vector3(-98, 4.2, 95);

    const jellyMat = createJellyMembraneMaterial(0xd4ffff, 0x2a7a85);
    const outerBell = new THREE.Mesh(
      new THREE.SphereGeometry(2.35, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.76),
      jellyMat
    );
    outerBell.position.y = 0.35;
    group.add(outerBell);

    // Clustered Golden-Yellow Inner Nucleus Orbs (exact look from bottom-right .avif!)
    const coreGroup = new THREE.Group();
    const coreMat = createToonMaterial(0xffe173, { emissive: 0xffa619, emissiveIntensity: 0.78 });
    const offsets = [
      [0, 0.2, 0],
      [0.52, 0.35, 0.25],
      [-0.52, 0.32, 0.28],
      [0.25, 0.45, -0.48],
      [-0.32, 0.1, -0.45],
      [0, 0.72, 0.05],
      [0.38, -0.22, 0.12],
      [-0.38, -0.2, -0.1],
    ];
    for (const [ox, oy, oz] of offsets) {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.56, 16, 16), coreMat);
      lobe.position.set(ox, oy, oz);
      coreGroup.add(lobe);
    }
    group.add(coreGroup);

    // 14 Wavy Trailing Cyan Tentacles underneath
    const tentMat = new THREE.MeshBasicMaterial({
      color: 0xaef7f5,
      transparent: true,
      opacity: 0.72,
    });
    for (let t = 0; t < 14; t++) {
      const a = (t / 14) * Math.PI * 2;
      const r = 0.75 + (t % 2) * 0.48;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(Math.cos(a) * r, -0.6, Math.sin(a) * r),
        new THREE.Vector3(Math.cos(a + 0.2) * (r + 0.18), -1.65, Math.sin(a + 0.2) * (r + 0.18)),
        new THREE.Vector3(Math.cos(a - 0.15) * (r * 0.85), -2.75, Math.sin(a - 0.15) * (r * 0.85)),
      ]);
      const tent = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.055, 6, false), tentMat);
      group.add(tent);
    }

    const coreLight = new THREE.PointLight(0x9bfbff, 2.5, 16);
    group.add(coreLight);

    group.position.copy(center);
    return {
      id,
      name: 'UUMUU',
      subtitle: 'Sentinel of the Teacher\'s Archives',
      themeColor: '#8cf7ee',
      arenaCenter: new THREE.Vector3(-98, 0, 95),
      arenaRadius: 21,
      group,
      pos: center.clone(),
      vel: new THREE.Vector3(),
      hp: 520,
      maxHp: 520,
      radius: 2.25,
      height: 3.8,
      geoReward: 420,
      engaged: false,
      defeated: false,
      phase: 1,
      hurtFlash: 0,
      moveName: 'float_zap',
      moveTimer: 2.2,
      moveIndex: 0,
      subFlag: false,
      jellyMat,
      coreGroup,
      shieldOrbitAngle: 0,
      shieldOrbitRadius: 0,
      shielded: true,
      vulnerableTimer: 0,
      quirrelTimer: 11.5,
      staggerTimer: 0,
    };
  }

  // =========================================================================
  // 5. HORNET, PROTECTOR OF HALLOWNEST (Greenpath Moss Sanctuary `[-108, 0, 0]`)
  // =========================================================================
  if (id === 'hornet') {
    const center = new THREE.Vector3(-108, 0, 0);
    const crimsonDress = createToonMaterial(0xc41d3b, { map: cloakTex, side: THREE.DoubleSide });
    const voidLimb = new THREE.MeshBasicMaterial({ color: 0x06080f });
    const whiteMask = createToonMaterial(0xf5f7fc);

    // Slender black body & legs
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.9, 8, 12), voidLimb);
    body.position.y = 0.85;
    group.add(body);

    // Iconic Pleated Crimson Bell-Skirt Cloak
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.38, 16), crimsonDress);
    skirt.position.y = 1.18;
    addInkOutline(skirt, 0.032);
    group.add(skirt);

    // Sculpted Curved Twin-Horned White Mask (Hornet's iconic tall V-horns!)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.35, 18, 16), whiteMask);
    head.scale.set(0.84, 1.08, 0.92);
    head.position.y = 1.98;
    addInkOutline(head, 0.036);
    group.add(head);

    for (const sx of [-1, 1]) {
      const hornCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(sx * 0.14, 2.15, 0),
        new THREE.Vector3(sx * 0.34, 2.75, -0.04),
        new THREE.Vector3(sx * 0.24, 3.38, -0.08),
      ]);
      const horn = new THREE.Mesh(new THREE.TubeGeometry(hornCurve, 16, 0.075, 10, false), whiteMask);
      addInkOutline(horn, 0.035);
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 10), voidLimb);
      eye.scale.set(0.75, 1.35, 0.45);
      eye.position.set(sx * 0.14, 1.95, 0.3);
      eye.rotation.z = -sx * 0.25;
      group.add(eye);
    }

    // Gleaming Silver Needle + Circular Hilt Ring!
    const weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.42, 1.25, 0.2);
    const needleBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.065, 2.65, 10),
      createToonMaterial(0xeef5ff, { emissive: 0x324b73, emissiveIntensity: 0.3 })
    );
    needleBlade.rotation.x = Math.PI * 0.5;
    needleBlade.position.z = 0.95;
    addInkOutline(needleBlade, 0.035);
    weaponPivot.add(needleBlade);

    const hiltRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.16, 0.03, 8, 16),
      createToonMaterial(0xdbe6f7)
    );
    hiltRing.position.z = -0.42;
    weaponPivot.add(hiltRing);
    group.add(weaponPivot);

    // Gossamer Storm Silk Thread Sphere
    const silkStorm = new THREE.Mesh(
      new THREE.IcosahedronGeometry(3.8, 2),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.78,
      })
    );
    silkStorm.position.y = 1.4;
    silkStorm.visible = false;
    group.add(silkStorm);

    group.position.copy(center);
    return {
      id: 'hornet',
      name: 'HORNET',
      subtitle: 'Protector of Hallownest\'s Ruins',
      themeColor: '#ff4d6d',
      arenaCenter: center,
      arenaRadius: 19,
      group,
      pos: center.clone(),
      vel: new THREE.Vector3(),
      hp: 500,
      maxHp: 500,
      radius: 0.88,
      height: 2.8,
      geoReward: 380,
      engaged: false,
      defeated: false,
      phase: 1,
      hurtFlash: 0,
      moveName: 'idle',
      moveTimer: 1.0,
      moveIndex: 0,
      subFlag: false,
      weaponPivot,
      slashArcMesh: silkStorm,
      shieldOrbitAngle: 0,
      shieldOrbitRadius: 0,
      shielded: false,
      vulnerableTimer: 0,
      quirrelTimer: 0,
      staggerTimer: 0,
    };
  }

  // =========================================================================
  // 6. FALSE KNIGHT (Forgotten Crossroads Colosseum Boss `[0, 0, -98]`)
  // =========================================================================
  const center = new THREE.Vector3(0, 0, -98);
  const armorMat = createToonMaterial(0x556078);
  const darkSteel = createToonMaterial(0x363e52);

  const belly = new THREE.Mesh(new THREE.SphereGeometry(1.55, 22, 18), armorMat);
  belly.scale.set(1.12, 1.05, 1.05);
  belly.position.y = 1.65;
  addInkOutline(belly, 0.028);
  group.add(belly);

  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.85, 18, 16), darkSteel);
  helm.position.set(0, 2.95, 0.25);
  addInkOutline(helm, 0.03);
  group.add(helm);

  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 10), createToonMaterial(0xdbe3f2));
    horn.position.set(sx * 0.62, 3.55, 0.25);
    horn.rotation.z = -sx * 0.42;
    addInkOutline(horn, 0.035);
    group.add(horn);

    const visorEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x060810 })
    );
    visorEye.position.set(sx * 0.28, 2.95, 1.02);
    group.add(visorEye);
  }

  // Giant Spiked Mace Barrel
  const weaponPivot = new THREE.Group();
  weaponPivot.position.set(1.35, 1.85, 0.2);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2.9, 10), darkSteel);
  shaft.position.y = 1.25;
  weaponPivot.add(shaft);

  const maceHead = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), armorMat);
  maceHead.position.y = 2.75;
  addInkOutline(maceHead, 0.03);
  weaponPivot.add(maceHead);
  group.add(weaponPivot);

  // Cute Vulnerable Pale Maggot Head (pops out during Stagger!)
  const maggotHead = new THREE.Group();
  maggotHead.position.set(0, 1.35, 1.65);
  maggotHead.visible = false;
  const maggotMesh = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 16), createToonMaterial(0xf5efe6));
  addInkOutline(maggotMesh, 0.04);
  maggotHead.add(maggotMesh);
  for (const sx of [-1, 1]) {
    const mEye = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0x090b12 })
    );
    mEye.position.set(sx * 0.2, 0.12, 0.48);
    maggotHead.add(mEye);
  }
  group.add(maggotHead);

  group.position.copy(center);
  return {
    id: 'false_knight',
    name: 'FALSE KNIGHT',
    subtitle: 'Armored Guardian of the Crossroads',
    themeColor: '#9ec2eb',
    arenaCenter: center,
    arenaRadius: 19,
    group,
    pos: center.clone(),
    vel: new THREE.Vector3(),
    hp: 440,
    maxHp: 440,
    radius: 1.65,
    height: 3.4,
    geoReward: 280,
    engaged: false,
    defeated: false,
    phase: 1,
    hurtFlash: 0,
    moveName: 'idle',
    moveTimer: 1.2,
    moveIndex: 0,
    subFlag: false,
    weaponPivot,
    maggotHead,
    shieldOrbitAngle: 0,
    shieldOrbitRadius: 0,
    shielded: false,
    vulnerableTimer: 0,
    quirrelTimer: 0,
    staggerTimer: 0,
  };
}
