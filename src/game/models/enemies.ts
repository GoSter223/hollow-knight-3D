import * as THREE from 'three';
import {
  addInkOutline,
  createJellyMembraneMaterial,
  createToonMaterial,
  getGlowTexture,
} from '../materials';
import { EnemyKind } from '../types';
import { createNailMesh } from './knight';

export interface EnemyProjectile {
  mesh: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  life: number;
  homing?: boolean;
  isOomaCore?: boolean; // Can also damage Uumuu shield!
  colorHex: number;
}

export interface EnemyEntity {
  id: string;
  kind: EnemyKind;
  group: THREE.Group;
  pos: THREE.Vector3;
  spawnPos: THREE.Vector3;
  vel: THREE.Vector3;
  hp: number;
  maxHp: number;
  radius: number;
  height: number;
  flying: boolean;
  geoReward: number;
  dead: boolean;
  respawnTimer: number;
  hurtFlash: number;
  aiState: 'patrol' | 'windup' | 'attack' | 'recover';
  aiTimer: number;
  patrolAngle: number;
  shieldBlocking?: boolean;
  jellyMat?: THREE.ShaderMaterial;
  wings?: THREE.Group[];
}

export function buildEnemyMesh(kind: EnemyKind): {
  group: THREE.Group;
  wings?: THREE.Group[];
  jellyMat?: THREE.ShaderMaterial;
} {
  const group = new THREE.Group();

  const shellMat = createToonMaterial(0xeaeef5);
  const darkChitin = createToonMaterial(0x2d3545);
  const infectionEyeMat = new THREE.MeshBasicMaterial({ color: 0xff7b1c });
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x05070d });

  if (kind === 'wandering_husk') {
    // Hunched Crossroads Beetle Husk with horned white shell & glowing Infection eyes
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.98, 12), createToonMaterial(0x565c6b));
    cloak.position.y = 0.55;
    addInkOutline(cloak, 0.035);
    group.add(cloak);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 16), shellMat);
    head.scale.set(0.95, 0.88, 1.05);
    head.position.set(0, 1.06, 0.1);
    addInkOutline(head, 0.038);
    group.add(head);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.42, 10), shellMat);
    horn.position.set(0, 1.42, 0.22);
    horn.rotation.x = 0.35;
    addInkOutline(horn, 0.04);
    group.add(horn);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), infectionEyeMat);
      eye.position.set(sx * 0.14, 1.05, 0.4);
      group.add(eye);
    }
    return { group };
  }

  if (kind === 'husk_guard') {
    // Towering Armored Crossroads Husk Guard with giant spiked stone club
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 16), createToonMaterial(0x414d63));
    body.scale.set(1.08, 1.18, 0.96);
    body.position.y = 1.15;
    addInkOutline(body, 0.03);
    group.add(body);

    const shoulderArmor = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.24, 10, 18), createToonMaterial(0x62708a));
    shoulderArmor.rotation.x = Math.PI * 0.5;
    shoulderArmor.position.y = 1.62;
    addInkOutline(shoulderArmor, 0.03);
    group.add(shoulderArmor);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.46, 16, 14), shellMat);
    head.position.set(0, 2.08, 0.25);
    addInkOutline(head, 0.035);
    group.add(head);

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.56, 10), shellMat);
      horn.position.set(sx * 0.32, 2.45, 0.25);
      horn.rotation.z = -sx * 0.34;
      addInkOutline(horn, 0.035);
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), infectionEyeMat);
      eye.position.set(sx * 0.17, 2.05, 0.64);
      group.add(eye);
    }

    // Heavy Stone Club
    const club = new THREE.Group();
    club.name = 'weapon';
    club.position.set(0.92, 1.35, 0.35);
    const clubMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.14, 1.85, 10), createToonMaterial(0x788296));
    clubMesh.position.y = 0.72;
    clubMesh.rotation.x = 0.6;
    addInkOutline(clubMesh, 0.03);
    club.add(clubMesh);
    group.add(club);
    return { group };
  }

  if (kind === 'vengefly' || kind === 'primal_aspid') {
    const isAspid = kind === 'primal_aspid';
    const wings: THREE.Group[] = [];

    if (isAspid) {
      // Glowing bloated orange Infection abdomen of Primal Aspid!
      const abdomen = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 18, 16),
        createToonMaterial(0xff781f, { emissive: 0xd94800, emissiveIntensity: 0.55 })
      );
      abdomen.scale.set(1.0, 0.92, 1.25);
      abdomen.position.set(0, 0, -0.25);
      addInkOutline(abdomen, 0.035);
      group.add(abdomen);
    } else {
      const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), darkChitin);
      thorax.scale.set(0.85, 0.85, 1.35);
      addInkOutline(thorax, 0.035);
      group.add(thorax);
    }

    const mask = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.62, 12), shellMat);
    mask.rotation.x = Math.PI * 0.5;
    mask.position.set(0, 0.08, 0.42);
    addInkOutline(mask, 0.038);
    group.add(mask);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), infectionEyeMat);
      eye.position.set(sx * 0.16, 0.12, 0.52);
      group.add(eye);

      const wingPivot = new THREE.Group();
      wingPivot.position.set(sx * 0.22, 0.28, 0);
      const wing = new THREE.Mesh(
        new THREE.PlaneGeometry(0.95, 0.42),
        new THREE.MeshBasicMaterial({
          color: 0xdbe8ff,
          transparent: true,
          opacity: 0.68,
          side: THREE.DoubleSide,
        })
      );
      wing.position.x = sx * 0.46;
      wingPivot.add(wing);
      group.add(wingPivot);
      wings.push(wingPivot);
    }
    return { group, wings };
  }

  if (kind === 'moss_knight') {
    // Lush Greenpath Warrior with Leaf Cloak, Shield & Nail
    const leafCloak = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.32, 12), createToonMaterial(0x3a8754));
    leafCloak.position.y = 0.72;
    addInkOutline(leafCloak, 0.032);
    group.add(leafCloak);

    const mossCollar = new THREE.Mesh(new THREE.DodecahedronGeometry(0.48, 1), createToonMaterial(0x54ad6a));
    mossCollar.scale.set(1.1, 0.55, 1.1);
    mossCollar.position.y = 1.28;
    addInkOutline(mossCollar, 0.03);
    group.add(mossCollar);

    const head = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.68, 12), shellMat);
    head.position.set(0, 1.72, 0.06);
    addInkOutline(head, 0.038);
    group.add(head);

    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), voidMat);
      eye.position.set(sx * 0.13, 1.6, 0.28);
      group.add(eye);
    }

    // Round Moss Shield
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.09, 16), createToonMaterial(0x2d6b45));
    shield.rotation.x = Math.PI * 0.5;
    shield.rotation.z = 0.25;
    shield.position.set(-0.52, 0.95, 0.36);
    addInkOutline(shield, 0.035);
    group.add(shield);

    const nail = createNailMesh(0.75).group;
    nail.position.set(0.52, 0.92, 0.35);
    nail.rotation.x = 0.9;
    group.add(nail);
    return { group };
  }

  if (kind === 'ooma') {
    // Translucent Fog Canyon Jellyfish with explosive orange core!
    const jellyMat = createJellyMembraneMaterial(0xa8ffff, 0x1d6873);
    const bellGeo = new THREE.SphereGeometry(0.74, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.65);
    const bell = new THREE.Mesh(bellGeo, jellyMat);
    bell.position.y = 0.2;
    group.add(bell);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 14, 14),
      createToonMaterial(0xff9a2e, { emissive: 0xff6200, emissiveIntensity: 0.85 })
    );
    core.position.y = 0.18;
    group.add(core);

    const tentacleMat = new THREE.MeshBasicMaterial({
      color: 0x9cf7f2,
      transparent: true,
      opacity: 0.62,
    });
    for (let t = 0; t < 6; t++) {
      const a = (t / 6) * Math.PI * 2;
      const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.012, 1.15, 6), tentacleMat);
      tent.position.set(Math.cos(a) * 0.34, -0.52, Math.sin(a) * 0.34);
      group.add(tent);
    }
    return { group, jellyMat };
  }

  if (kind === 'soul_twister') {
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.55, 14), createToonMaterial(0x3a4361));
    robe.position.y = 0.78;
    addInkOutline(robe, 0.035);
    group.add(robe);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 14), shellMat);
    head.position.y = 1.58;
    addInkOutline(head, 0.038);
    group.add(head);

    for (const sx of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.48, 8), shellMat);
      horn.position.set(sx * 0.26, 1.92, 0);
      horn.rotation.z = -sx * 0.25;
      group.add(horn);

      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshBasicMaterial({ color: 0xeef8ff }));
      eye.position.set(sx * 0.14, 1.58, 0.34);
      group.add(eye);
    }
    return { group };
  }

  // 'shade' — The Knight's Void Shade!
  const shadeBody = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 14), voidMat);
  shadeBody.rotation.x = Math.PI;
  shadeBody.position.y = 0.65;
  group.add(shadeBody);

  const shadeHead = new THREE.Mesh(new THREE.SphereGeometry(0.41, 20, 16), voidMat);
  shadeHead.position.y = 1.32;
  group.add(shadeHead);

  const whiteEyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const sx of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.62, 10), voidMat);
    horn.position.set(sx * 0.28, 1.78, 0);
    horn.rotation.z = sx * 0.24;
    group.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), whiteEyeMat);
    eye.position.set(sx * 0.16, 1.32, 0.36);
    group.add(eye);
  }

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: 0x9bbdff,
      transparent: true,
      opacity: 0.45,
    })
  );
  halo.scale.setScalar(2.2);
  halo.position.y = 1.2;
  group.add(halo);

  return { group };
}

export function createEnemyEntity(
  id: string,
  kind: EnemyKind,
  x: number,
  y: number,
  z: number
): EnemyEntity {
  const built = buildEnemyMesh(kind);
  built.group.position.set(x, y, z);

  const stats: Record<
    EnemyKind,
    { hp: number; radius: number; height: number; flying: boolean; geo: number }
  > = {
    wandering_husk: { hp: 38, radius: 0.65, height: 1.5, flying: false, geo: 12 },
    husk_guard: { hp: 135, radius: 1.18, height: 2.6, flying: false, geo: 45 },
    vengefly: { hp: 26, radius: 0.62, height: 1.0, flying: true, geo: 10 },
    primal_aspid: { hp: 52, radius: 0.78, height: 1.2, flying: true, geo: 26 },
    moss_knight: { hp: 88, radius: 0.82, height: 1.9, flying: false, geo: 34 },
    ooma: { hp: 20, radius: 0.88, height: 1.6, flying: true, geo: 14 },
    soul_twister: { hp: 68, radius: 0.72, height: 1.9, flying: true, geo: 30 },
    shade: { hp: 45, radius: 0.72, height: 1.8, flying: true, geo: 0 },
  };

  const st = stats[kind];
  return {
    id,
    kind,
    group: built.group,
    pos: new THREE.Vector3(x, y, z),
    spawnPos: new THREE.Vector3(x, y, z),
    vel: new THREE.Vector3(),
    hp: st.hp,
    maxHp: st.hp,
    radius: st.radius,
    height: st.height,
    flying: st.flying,
    geoReward: st.geo,
    dead: false,
    respawnTimer: 0,
    hurtFlash: 0,
    aiState: 'patrol',
    aiTimer: Math.random() * 1.5,
    patrolAngle: Math.random() * Math.PI * 2,
    wings: built.wings,
    jellyMat: built.jellyMat,
  };
}
