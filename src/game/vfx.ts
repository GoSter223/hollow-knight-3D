import * as THREE from 'three';
import { createToonMaterial, getGlowTexture } from './materials';

export interface ActiveParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  gravity: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export interface SpellProjectile {
  group: THREE.Group;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  life: number;
  isShade: boolean;
  hitIds: Set<string>;
}

export interface ShockwaveVfx {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
}

export interface GeoCoinDrop {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  value: number;
  age: number;
}

/**
 * High-performance pooled 3D VFX, Spells (Vengeful Spirit / Shade Soul, Descending Dark, Abyss Shriek),
 * Impact Rings, Lightning Arcs, and Physical Bouncing Geo Coins!
 */
export class HallownestVfxManager {
  public group = new THREE.Group();
  private particles: ActiveParticle[] = [];
  private shockwaves: ShockwaveVfx[] = [];
  public playerSpells: SpellProjectile[] = [];
  public geoCoins: GeoCoinDrop[] = [];
  private lightningLines: { line: THREE.Line; life: number }[] = [];
  private soulWisps: { sprite: THREE.Sprite; pos: THREE.Vector3; vel: THREE.Vector3; life: number }[] = [];
  private afterimages: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; maxLife: number }[] = [];

  private sphereGeo = new THREE.SphereGeometry(0.14, 8, 8);
  private sparkGeo = new THREE.OctahedronGeometry(0.15, 0);
  private ringGeo = new THREE.RingGeometry(0.65, 1.0, 28);
  private domeGeo = new THREE.SphereGeometry(1, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  private geoCoinGeo = new THREE.CylinderGeometry(0.18, 0.18, 0.06, 8);

  constructor(scene: THREE.Scene) {
    this.ringGeo.rotateX(-Math.PI * 0.5);
    scene.add(this.group);
  }

  public spawnBurst(
    origin: THREE.Vector3,
    count: number,
    colorHex: number,
    options?: {
      speed?: number;
      gravity?: number;
      scale?: number;
      life?: number;
      sharp?: boolean;
      upwardBias?: number;
    }
  ) {
    const speed = options?.speed ?? 7.5;
    const gravity = options?.gravity ?? 12;
    const scale = options?.scale ?? 1.0;
    const life = options?.life ?? 0.48;

    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) break;
      const mesh = new THREE.Mesh(options?.sharp ? this.sparkGeo : this.sphereGeo, mat);
      mesh.position.copy(origin);
      const s = scale * (0.65 + Math.random() * 0.75);
      mesh.scale.setScalar(s);

      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = speed * (0.4 + Math.random() * 0.85);
      const vel = new THREE.Vector3(
        Math.sin(phi) * Math.cos(theta) * spd,
        Math.abs(Math.cos(phi)) * spd * 0.8 + (options?.upwardBias ?? 2.2),
        Math.sin(phi) * Math.sin(theta) * spd
      );

      this.group.add(mesh);
      this.particles.push({
        mesh,
        vel,
        gravity,
        life,
        maxLife: life,
        startScale: s,
        endScale: 0.02,
      });
    }
  }

  public spawnShockwave(
    origin: THREE.Vector3,
    colorHex: number,
    endScale = 4.5,
    duration = 0.34,
    isDome = false
  ) {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(isDome ? this.domeGeo : this.ringGeo, mat);
    mesh.position.copy(origin);
    if (!isDome) mesh.position.y += 0.08;
    mesh.scale.setScalar(0.35);
    this.group.add(mesh);
    this.shockwaves.push({
      mesh,
      mat,
      life: duration,
      maxLife: duration,
      startScale: 0.35,
      endScale,
    });
  }

  /**
   * Spawns sculpted 3D Vengeful Spirit / Shade Soul horned skull projectile!
   */
  public spawnSpiritSpell(
    origin: THREE.Vector3,
    dir: THREE.Vector3,
    damage: number,
    isShade: boolean,
    sizeMult = 1.0
  ) {
    const group = new THREE.Group();
    group.position.copy(origin);

    const coreColor = isShade ? 0x070910 : 0xf4f9ff;
    const glowColor = isShade ? 0xd8ecff : 0xffffff;

    // Horned spirit skull head
    const skull = new THREE.Mesh(
      new THREE.SphereGeometry(0.52 * sizeMult, 16, 14),
      new THREE.MeshBasicMaterial({ color: coreColor })
    );
    skull.scale.set(0.95, 0.85, 1.35);
    group.add(skull);

    //Glowing eyes on Shade Soul / dark eyes on Vengeful Spirit
    const eyeMat = new THREE.MeshBasicMaterial({ color: isShade ? 0xffffff : 0x080b14 });
    for (const sx of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.14 * sizeMult, 8, 8), eyeMat);
      eye.position.set(sx * 0.22 * sizeMult, 0.06, 0.56 * sizeMult);
      group.add(eye);

      // Swept spirit horns trailing back
      const horn = new THREE.Mesh(
        new THREE.ConeGeometry(0.14 * sizeMult, 0.95 * sizeMult, 8),
        new THREE.MeshBasicMaterial({ color: coreColor })
      );
      horn.position.set(sx * 0.34 * sizeMult, 0.24 * sizeMult, -0.35 * sizeMult);
      horn.rotation.x = -Math.PI * 0.42;
      horn.rotation.z = -sx * 0.22;
      group.add(horn);
    }

    // Blazing Soul/Void Halo Sprite
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: glowColor,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.scale.setScalar(2.6 * sizeMult);
    group.add(halo);

    const light = new THREE.PointLight(isShade ? 0x9ec5ff : 0xffffff, 2.4, 10);
    group.add(light);

    const flatDir = dir.clone().setY(0).normalize();
    if (flatDir.lengthSq() < 0.01) flatDir.set(0, 0, 1);
    group.lookAt(origin.clone().add(flatDir));

    this.group.add(group);
    this.playerSpells.push({
      group,
      pos: origin.clone(),
      vel: flatDir.multiplyScalar(27),
      radius: 1.05 * sizeMult,
      damage,
      life: 1.35,
      isShade,
      hitIds: new Set(),
    });
  }

  /**
   * Spawns Descending Dark / Desolate Dive massive 3D shockwave & Void/Soul Pillar
   */
  public spawnDiveImpact(origin: THREE.Vector3, isShade: boolean, sizeMult = 1.0) {
    this.spawnShockwave(origin, 0xffffff, 5.8 * sizeMult, 0.42, true);
    if (isShade) {
      this.spawnShockwave(origin, 0x6ea4ff, 7.2 * sizeMult, 0.52, false);
      this.spawnBurst(origin, 32, 0x060810, { speed: 12, scale: 1.45, upwardBias: 5.5, life: 0.62 });
    }
    this.spawnBurst(origin, 26, 0xf2f8ff, { speed: 11, scale: 1.2, upwardBias: 6.5, sharp: true, life: 0.55 });
  }

  /**
   * Spawns Abyss Shriek / Howling Wraiths upward screaming multi-ring eruption!
   */
  public spawnShriekEruption(origin: THREE.Vector3, isShade: boolean, sizeMult = 1.0) {
    for (let k = 0; k < 3; k++) {
      const p = origin.clone().add(new THREE.Vector3(0, 0.9 + k * 1.35, 0));
      this.spawnShockwave(p, isShade && k === 1 ? 0x8db9ff : 0xffffff, (3.6 + k * 0.9) * sizeMult, 0.4 + k * 0.08, false);
    }
    this.spawnBurst(origin.clone().add(new THREE.Vector3(0, 1.8, 0)), 34, isShade ? 0x090c16 : 0xffffff, {
      speed: 10,
      upwardBias: 8.5,
      gravity: 4,
      scale: 1.35,
      life: 0.58,
    });
    this.spawnBurst(origin.clone().add(new THREE.Vector3(0, 1.8, 0)), 18, 0xffffff, {
      speed: 9,
      upwardBias: 9.5,
      gravity: 2,
      sharp: true,
      scale: 1.2,
      life: 0.5,
    });
  }

  /**
   * Spawns crackling 3D jagged lightning bolt between two points (for Uumuu!)
   */
  public spawnLightningArc(a: THREE.Vector3, b: THREE.Vector3, colorHex = 0xb5ffff) {
    const pts: THREE.Vector3[] = [];
    const segs = 9;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      if (i > 0 && i < segs) {
        p.x += (Math.random() - 0.5) * 0.9;
        p.y += (Math.random() - 0.5) * 0.9;
        p.z += (Math.random() - 0.5) * 0.9;
      }
      pts.push(p);
    }
    const geo = new THREE.BufferGeometry().setFromPoints(pts);
    const mat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.lightningLines.push({ line, life: 0.16 });
  }

  /**
   * Spawns curving white SOUL wisps drawn from struck enemies into The Knight!
   */
  public spawnSoulWisps(origin: THREE.Vector3, count = 3) {
    for (let i = 0; i < count; i++) {
      if (this.soulWisps.length > 40) break;
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: getGlowTexture(),
          color: 0xf0f8ff,
          transparent: true,
          opacity: 0.95,
          blending: THREE.AdditiveBlending,
        })
      );
      sprite.scale.setScalar(0.58);
      sprite.position.copy(origin);
      this.group.add(sprite);
      this.soulWisps.push({
        sprite,
        pos: origin.clone(),
        vel: new THREE.Vector3((Math.random() - 0.5) * 8, 4 + Math.random() * 5, (Math.random() - 0.5) * 8),
        life: 0.55,
      });
    }
  }

  /**
   * Spawns ghostly Void / Crystal silhouette echo during Shade Cloak Dash or Super-Dash!
   */
  public spawnDashAfterimage(pos: THREE.Vector3, yaw: number, colorHex = 0x070a14) {
    if (this.afterimages.length > 24) return;
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.95, 6, 10), mat);
    mesh.position.copy(pos).add(new THREE.Vector3(0, 0.95, 0));
    mesh.rotation.y = yaw;
    this.group.add(mesh);
    this.afterimages.push({ mesh, mat, life: 0.24, maxLife: 0.24 });
  }

  /**
   * Spawns physical 3D spinning Geo coins bursting from defeated foes or Geo Rocks
   */
  public spawnGeoCoins(origin: THREE.Vector3, totalGeo: number) {
    let remaining = totalGeo;
    while (remaining > 0 && this.geoCoins.length < 90) {
      const val = remaining >= 25 ? 10 : remaining >= 8 ? 5 : 1;
      remaining -= val;

      const color = val >= 10 ? 0xf5cf6b : val >= 5 ? 0x9fc2e6 : 0xcbd5e1;
      const mat = createToonMaterial(color, { emissive: 0x263042, emissiveIntensity: 0.35 });
      const mesh = new THREE.Mesh(this.geoCoinGeo, mat);
      const s = val >= 10 ? 1.35 : val >= 5 ? 1.12 : 0.92;
      mesh.scale.setScalar(s);
      mesh.position.copy(origin);
      mesh.rotation.x = Math.random() * Math.PI;
      this.group.add(mesh);

      const angle = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.2;
      this.geoCoins.push({
        mesh,
        pos: origin.clone(),
        vel: new THREE.Vector3(Math.cos(angle) * spd, 5.5 + Math.random() * 4.5, Math.sin(angle) * spd),
        value: val,
        age: 0,
      });
    }
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    groundHeightAt: (x: number, z: number) => number,
    onPickupGeo: (val: number) => void
  ) {
    // 1. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vel.y -= p.gravity * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += dt * 6;
      p.mesh.rotation.y += dt * 5;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, t));
    }

    // 2. Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.group.remove(sw.mesh);
        sw.mat.dispose();
        this.shockwaves.splice(i, 1);
        continue;
      }
      const t = 1 - sw.life / sw.maxLife;
      const ease = 1 - Math.pow(1 - t, 2.4);
      sw.mesh.scale.setScalar(THREE.MathUtils.lerp(sw.startScale, sw.endScale, ease));
      sw.mat.opacity = (1 - t) * 0.88;
    }

    // 3. Update Spirit / Shade Soul Projectiles
    for (let i = this.playerSpells.length - 1; i >= 0; i--) {
      const sp = this.playerSpells[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        this.group.remove(sp.group);
        this.playerSpells.splice(i, 1);
        continue;
      }
      sp.pos.addScaledVector(sp.vel, dt);
      sp.group.position.copy(sp.pos);
      if (Math.random() < 0.65) {
        this.spawnBurst(sp.pos, 1, sp.isShade ? 0x070a12 : 0xeef7ff, {
          speed: 1.8,
          gravity: -1.5,
          scale: 0.75,
          life: 0.25,
          upwardBias: 0.5,
        });
      }
    }

    // 4. Update Lightning Arcs, Homing Soul Wisps & Dash Afterimages
    for (let i = this.lightningLines.length - 1; i >= 0; i--) {
      const l = this.lightningLines[i];
      l.life -= dt;
      if (l.life <= 0) {
        this.group.remove(l.line);
        l.line.geometry.dispose();
        (l.line.material as THREE.Material).dispose();
        this.lightningLines.splice(i, 1);
      }
    }

    const knightChest = playerPos.clone().add(new THREE.Vector3(0, 1.0, 0));
    for (let i = this.soulWisps.length - 1; i >= 0; i--) {
      const w = this.soulWisps[i];
      w.life -= dt;
      const toKnight = new THREE.Vector3().subVectors(knightChest, w.pos);
      const dist = toKnight.length();
      toKnight.normalize().multiplyScalar(28);
      w.vel.lerp(toKnight, dt * 11);
      w.pos.addScaledVector(w.vel, dt);
      w.sprite.position.copy(w.pos);
      if (w.life <= 0 || dist < 0.65) {
        this.group.remove(w.sprite);
        (w.sprite.material as THREE.Material).dispose();
        this.soulWisps.splice(i, 1);
      }
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const ai = this.afterimages[i];
      ai.life -= dt;
      if (ai.life <= 0) {
        this.group.remove(ai.mesh);
        ai.mesh.geometry.dispose();
        ai.mat.dispose();
        this.afterimages.splice(i, 1);
      } else {
        ai.mat.opacity = (ai.life / ai.maxLife) * 0.5;
      }
    }

    // 5. Update Physical Bouncing Geo Coins + Magnetic Attraction
    for (let i = this.geoCoins.length - 1; i >= 0; i--) {
      const c = this.geoCoins[i];
      c.age += dt;
      c.vel.y -= 20 * dt;

      const toPlayer = new THREE.Vector3().subVectors(
        playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)),
        c.pos
      );
      const dist = toPlayer.length();
      if (c.age > 0.28 && dist < 6.5) {
        toPlayer.normalize().multiplyScalar(18);
        c.vel.lerp(toPlayer, dt * 10);
      }

      c.pos.addScaledVector(c.vel, dt);
      const floorY = groundHeightAt(c.pos.x, c.pos.z) + 0.16;
      if (c.pos.y < floorY) {
        c.pos.y = floorY;
        c.vel.y = Math.abs(c.vel.y) * 0.42;
        c.vel.x *= 0.78;
        c.vel.z *= 0.78;
      }

      c.mesh.position.copy(c.pos);
      c.mesh.rotation.y += dt * 7.5;
      c.mesh.rotation.z += dt * 3.5;

      if ((c.age > 0.2 && dist < 1.15) || c.age > 24) {
        if (dist < 1.15) onPickupGeo(c.value);
        this.group.remove(c.mesh);
        this.geoCoins.splice(i, 1);
      }
    }
  }
}
