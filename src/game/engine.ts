import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

import { audioEngine } from './audio';
import { getGlowTexture } from './materials';
import { BossEntity, createBossEntity, FloorHazardZone } from './models/bosses';
import { createEnemyEntity, EnemyEntity, EnemyProjectile } from './models/enemies';
import { createKnightRig, KnightRig, SlashDirection } from './models/knight';
import { BENCHES, BIOME_INFO, NAIL_TIERS, useGameStore } from './store';
import { BossId, CharmId, EnemyKind } from './types';
import { HallownestVfxManager } from './vfx';
import { buildHallownestOpenWorld, BuiltWorld } from './world';

interface LockTarget {
  pos: THREE.Vector3;
  name: string;
  deadOrDefeated: () => boolean;
}

export class HollowKnight3DEngine {
  private container: HTMLElement;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;

  private hemiLight: THREE.HemisphereLight;
  private dirLight: THREE.DirectionalLight;
  private playerLight: THREE.PointLight;

  private world: BuiltWorld;
  private knight: KnightRig;
  private vfx: HallownestVfxManager;

  private enemies: EnemyEntity[] = [];
  private shadeEntity: EnemyEntity | null = null;
  private bosses: BossEntity[] = [];
  private enemyProjectiles: EnemyProjectile[] = [];
  private floorHazards: FloorHazardZone[] = [];

  // Player Physics & Action State
  private playerPos = new THREE.Vector3(0, 0, 2);
  private lastSafePos = new THREE.Vector3(0, 0, 2);
  private playerVel = new THREE.Vector3();
  private playerYaw = Math.PI; // Facing North toward Dirtmouth Bench & Crossroads
  private grounded = true;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private doubleJumpAvailable = true;

  // Dash & Crystal Super-Dash
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashDir = new THREE.Vector3(0, 0, -1);
  private shadeCloakCooldown = 0;
  private activeDashIsShade = false;
  private superDashing = false;

  // Combat, Combo, Nail Arts & Invincibility
  private attackCooldown = 0;
  private comboToggle = false;
  private attackHoldTime = 0;
  private attackHeld = false;
  private cycloneActiveTimer = 0;
  private invulnTimer = 0;
  private hitstopTimer = 0;
  private screenShake = 0;

  // Spells & Focus
  private focusHoldTimer = 0;
  private diveActive = false;
  private shriekTimer = 0;

  // Camera Orbit & Lock-On
  private camYaw = 0;
  private camPitch = 0.36;
  private camDistance = 11.8;
  private camCurrentPos = new THREE.Vector3(0, 6, 14);
  private camLookTarget = new THREE.Vector3(0, 1.4, 0);
  private lockedTarget: LockTarget | null = null;

  // Input State
  private keys = new Set<string>();
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private rafId: number | null = null;
  private clock = new THREE.Clock();
  private elapsed = 0;
  private hudSyncAccum = 0;
  private disposed = false;

  constructor(container: HTMLElement) {
    this.container = container;
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Scene & Atmospheric Fog
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x090d18);
    this.scene.fog = new THREE.FogExp2(0x0b101d, 0.0145);

    // 2. Camera
    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.2, 240);
    this.camera.position.copy(this.camCurrentPos);

    // 3. Renderer + Post-Processing Bloom (crucial for glowing Soul, Lumafly, Grimm Scarlet & Uumuu Lightning!)
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(width, height);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.58, 0.48, 0.78);
    this.composer.addPass(this.bloomPass);

    // 4. Hallownest Lighting Rig
    this.hemiLight = new THREE.HemisphereLight(0x9bb8eb, 0x161b29, 1.05);
    this.scene.add(this.hemiLight);

    this.dirLight = new THREE.DirectionalLight(0xdceaff, 1.35);
    this.dirLight.position.set(18, 34, 22);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 95;
    const d = 32;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
    this.scene.add(this.dirLight.target);

    // Subtle Hollow Knight personal moonlight aura (just like the 2D radial vignette glow around The Knight!)
    this.playerLight = new THREE.PointLight(0xdcebff, 1.45, 13);
    this.scene.add(this.playerLight);

    // 5. Build Open World, VFX, The Knight, Enemies & 5 Iconic Bosses
    const store = useGameStore.getState();
    this.world = buildHallownestOpenWorld(this.scene, store.rescuedGrubs);
    this.vfx = new HallownestVfxManager(this.scene);

    this.knight = createKnightRig();
    this.knight.setNailTierVisual(store.nailLevel);
    this.knight.root.position.copy(this.playerPos);
    this.scene.add(this.knight.root);

    this.spawnOpenWorldEnemies();
    this.spawnAllBosses();

    this.bindEvents();
    this.clock.start();
    this.loop();
  }

  private spawnOpenWorldEnemies() {
    const spawns: [EnemyKind, number, number, number][] = [
      // Forgotten Crossroads patrols
      ['wandering_husk', -8, 0, -48],
      ['wandering_husk', 9, 0, -54],
      ['vengefly', -12, 3.6, -58],
      ['husk_guard', 6, 0, -68],
      ['primal_aspid', 16, 4.0, -76],
      ['wandering_husk', -15, 0, -80],

      // Greenpath patrols
      ['moss_knight', -54, 0, -8],
      ['vengefly', -66, 3.8, -16],
      ['moss_knight', -88, 0, 12],
      ['primal_aspid', -96, 4.2, -14],
      ['wandering_husk', -74, 0, 22],

      // Fog Canyon & Teacher's Archives floating Ooma jellyfish
      ['ooma', -64, 3.4, 64],
      ['ooma', -84, 4.4, 82],
      ['ooma', -108, 4.8, 88],
      ['ooma', -88, 4.8, 104],
      ['ooma', -106, 5.2, 105],

      // Crimson Tent & Godhome / Dream approaches
      ['primal_aspid', 68, 4.0, 12],
      ['soul_twister', 64, 3.2, 60],
      ['soul_twister', -8, 2.8, 68],
      ['vengefly', 10, 4.2, 74],
    ];

    spawns.forEach(([kind, x, y, z], idx) => {
      const ent = createEnemyEntity(`enemy_${idx}_${kind}`, kind, x, y, z);
      this.scene.add(ent.group);
      this.enemies.push(ent);
    });
  }

  private spawnAllBosses() {
    const ids: BossId[] = ['false_knight', 'hornet', 'uumuu', 'grimm', 'sly', 'markoth'];
    for (const id of ids) {
      const boss = createBossEntity(id);
      this.scene.add(boss.group);
      this.bosses.push(boss);
    }
  }

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }

  private onContextMenu = (e: MouseEvent) => e.preventDefault();

  private onResize = () => {
    if (!this.container) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  };

  private onWheel = (e: WheelEvent) => {
    this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.008, 6.5, 21);
  };

  private onMouseDown = (e: MouseEvent) => {
    const st = useGameStore.getState();
    if (!st.gameStarted || st.paused || st.dialogue || st.restingAtBench) return;
    audioEngine.resume();

    if (e.button === 0) {
      // Left-Click: Nail Slash (or Down-Pogo if Ctrl/Alt held!)
      this.attackHeld = true;
      this.attackHoldTime = 0;
      const forceDown = this.keys.has('ControlLeft') || this.keys.has('ControlRight') || this.keys.has('KeyX');
      const forceUp = this.keys.has('KeyU');
      this.tryPerformNailSlash(forceDown ? 'down' : forceUp ? 'up' : undefined);
    } else if (e.button === 2) {
      // Right-Click & Drag: Smooth 3D Free Orbit Camera
      this.isDraggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else if (e.button === 1) {
      e.preventDefault();
      this.toggleLockOn();
    }
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0 && this.attackHeld) {
      if (this.attackHoldTime >= 0.68) {
        this.releaseChargedNailArt();
      }
      this.attackHeld = false;
      this.attackHoldTime = 0;
      useGameStore.getState().setVitals({ nailChargeRatio: 0 });
    }
    if (e.button === 2) {
      this.isDraggingCam = false;
    }
  };

  private onMouseMove = (e: MouseEvent) => {
    const st = useGameStore.getState();
    if (!st.gameStarted || st.paused) return;
    if (document.pointerLockElement === this.renderer.domElement) {
      this.camYaw -= e.movementX * 0.0032;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.0024, 0.12, 1.05);
    } else if (this.isDraggingCam || e.buttons === 4) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.camYaw -= dx * 0.0055;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, 0.12, 1.05);
    }
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const st = useGameStore.getState();
    if (!st.gameStarted) return;
    audioEngine.resume();

    if (e.code === 'KeyM') {
      e.preventDefault();
      st.toggleMenu('map');
      return;
    }
    if (e.code === 'KeyI') {
      e.preventDefault();
      st.toggleMenu('charms');
      return;
    }
    if (e.code === 'Escape') {
      if (st.dialogue) {
        st.closeDialogue();
      } else if (st.restingAtBench) {
        st.leaveBench();
      } else if (st.activeMenu !== 'none') {
        st.toggleMenu('none');
      } else {
        st.toggleMenu('controls');
      }
      return;
    }
    if (e.code === 'KeyV') {
      st.toggleCameraMode();
      return;
    }

    // Dialogue & Bench handling
    if (st.dialogue) {
      if (e.code === 'KeyG' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        const result = st.advanceDialogue();
        if (result === 'upgrade_nail') {
          if (st.upgradeNail()) {
            this.knight.setNailTierVisual(useGameStore.getState().nailLevel);
            this.vfx.spawnShockwave(this.playerPos, 0xffffff, 5.2, 0.45, false);
            audioEngine.playFocusHeal();
          }
        } else if (result === 'challenge_boss') {
          this.reawakenAllBosses();
        }
      }
      return;
    }

    if (st.restingAtBench) {
      if (e.code === 'KeyG' || e.code === 'Space') {
        st.leaveBench();
      }
      return;
    }

    if (st.paused) return;

    this.keys.add(e.code);

    if (e.code === 'Space' && !e.repeat) {
      e.preventDefault();
      this.jumpBufferTimer = 0.14;
      this.tryJump();
    } else if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') && !e.repeat) {
      e.preventDefault();
      this.tryDash();
    } else if (e.code === 'KeyL' && !e.repeat) {
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      } else {
        this.renderer.domElement.requestPointerLock?.();
      }
    } else if (e.code === 'KeyJ' && !e.repeat) {
      this.attackHeld = true;
      this.attackHoldTime = 0;
      this.tryPerformNailSlash();
    } else if (e.code === 'KeyX' && !e.repeat) {
      this.tryPerformNailSlash('down');
    } else if (e.code === 'KeyU' && !e.repeat) {
      this.tryPerformNailSlash('up');
    } else if ((e.code === 'KeyQ' || e.code === 'Digit1') && !e.repeat) {
      this.tryCastSpiritSpell();
    } else if ((e.code === 'KeyE' || e.code === 'Digit2') && !e.repeat) {
      this.tryCastDiveSpell();
    } else if ((e.code === 'KeyR' || e.code === 'Digit3') && !e.repeat) {
      this.tryCastShriekSpell();
    } else if (e.code === 'KeyC' && !e.repeat) {
      this.toggleSuperDash();
    } else if (e.code === 'Tab') {
      e.preventDefault();
      this.toggleLockOn();
    } else if ((e.code === 'KeyG' || e.code === 'Enter') && !e.repeat) {
      this.tryInteract();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);

    // Variable jump height (release Space early -> crisp short hop!)
    if (e.code === 'Space' && this.playerVel.y > 4.5 && !this.diveActive) {
      this.playerVel.y *= 0.48;
    }

    if (e.code === 'KeyJ' && this.attackHeld) {
      if (this.attackHoldTime >= 0.68) {
        this.releaseChargedNailArt();
      }
      this.attackHeld = false;
      this.attackHoldTime = 0;
      useGameStore.getState().setVitals({ nailChargeRatio: 0 });
    }

    if (e.code === 'KeyF') {
      this.focusHoldTimer = 0;
      useGameStore.getState().setVitals({ focusProgress: 0 });
    }
  };

  // ==================== PLAYER ABILITIES & COMBAT ====================

  private hasCharm(id: CharmId): boolean {
    return useGameStore.getState().equippedCharms.includes(id);
  }

  private getNailDamage(): number {
    const st = useGameStore.getState();
    const base = NAIL_TIERS[st.nailLevel]?.damage ?? 21;
    return Math.round(base * (this.hasCharm('unbreakable_strength') ? 1.5 : 1.0));
  }

  private tryJump() {
    if (this.diveActive) return;
    if (this.grounded || this.coyoteTimer > 0) {
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.superDashing = false;
      this.playerVel.y = 14.8;
      audioEngine.playJump(false);
      this.vfx.spawnBurst(this.playerPos, 6, 0xdbe7ff, { speed: 3.5, scale: 0.55, life: 0.25, upwardBias: 1.0 });
    } else if (this.doubleJumpAvailable) {
      // MONARCH WINGS DOUBLE JUMP!
      this.doubleJumpAvailable = false;
      this.jumpBufferTimer = 0;
      this.superDashing = false;
      this.playerVel.y = 14.2;
      this.knight.triggerWingsVisual();
      audioEngine.playJump(true);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 14, 0xffffff, {
        speed: 6.2,
        gravity: 5,
        scale: 0.72,
        life: 0.42,
        sharp: true,
        upwardBias: 2.2,
      });
    }
  }

  private tryDash() {
    if (this.dashCooldown > 0 || this.diveActive) return;
    const fastDash = this.hasCharm('dashmaster');
    this.dashTimer = 0.19;
    this.dashCooldown = fastDash ? 0.34 : 0.54;
    this.superDashing = false;

    const moveInput = this.getMoveDirectionWorld();
    if (moveInput.lengthSq() > 0.01) {
      this.dashDir.copy(moveInput).normalize();
      this.playerYaw = Math.atan2(this.dashDir.x, this.dashDir.z);
    } else {
      this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    }

    // Shade Cloak Void Dash if charged!
    if (this.shadeCloakCooldown <= 0) {
      this.activeDashIsShade = true;
      this.shadeCloakCooldown = fastDash ? 1.05 : 1.55;
      this.invulnTimer = Math.max(this.invulnTimer, 0.24);
      useGameStore.getState().setVitals({ shadeCloakReady: false });
      audioEngine.playDash(true);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 16, 0x05070e, {
        speed: 6.5,
        gravity: 3,
        scale: 1.15,
        life: 0.38,
      });
    } else {
      this.activeDashIsShade = false;
      audioEngine.playDash(false);
      this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 10, 0xe8f3ff, {
        speed: 5.5,
        gravity: 2,
        scale: 0.75,
        life: 0.28,
      });
    }
  }

  private toggleSuperDash() {
    if (this.superDashing) {
      this.superDashing = false;
      return;
    }
    this.superDashing = true;
    this.dashDir.set(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    audioEngine.playDash(false);
    this.vfx.spawnShockwave(this.playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 0xff7ae2, 3.6, 0.32, false);
  }

  private tryPerformNailSlash(forcedDir?: SlashDirection) {
    if (this.attackCooldown > 0 || this.diveActive) return;
    this.superDashing = false;

    const quick = this.hasCharm('quick_slash');
    this.attackCooldown = quick ? 0.19 : 0.32;

    // Auto-assist Pogo if airborne directly above a Bounce Mushroom!
    let dir: SlashDirection = forcedDir ?? (this.comboToggle ? 'left' : 'right');
    if (!forcedDir && !this.grounded) {
      for (const bp of this.world.bouncePads) {
        if (Math.hypot(this.playerPos.x - bp.x, this.playerPos.z - bp.z) < 2.2 && this.playerPos.y > bp.y - 0.5) {
          dir = 'down';
          break;
        }
      }
    }
    if (dir === 'left' || dir === 'right') this.comboToggle = !this.comboToggle;

    // Aim toward locked-on target if active!
    if (this.lockedTarget && !this.lockedTarget.deadOrDefeated()) {
      const dx = this.lockedTarget.pos.x - this.playerPos.x;
      const dz = this.lockedTarget.pos.z - this.playerPos.z;
      if (dx * dx + dz * dz > 0.05) {
        this.playerYaw = Math.atan2(dx, dz);
      }
    }

    const rangeScale = this.hasCharm('mark_of_pride') ? 1.36 : 1.0;
    this.knight.triggerSlashVisual(dir, quick ? 0.15 : 0.19, rangeScale, this.activeDashIsShade);
    audioEngine.playSlash(false);

    this.evaluateNailHits(dir, this.getNailDamage(), 3.25 * rangeScale);
  }

  private releaseChargedNailArt() {
    const rangeScale = this.hasCharm('mark_of_pride') ? 1.32 : 1.0;
    const baseDmg = this.getNailDamage();

    if (this.dashTimer > 0) {
      // DASH SLASH!
      this.knight.triggerSlashVisual('dash_slash', 0.28, rangeScale, true);
      audioEngine.playSlash(true);
      this.evaluateNailHits('dash_slash', Math.round(baseDmg * 2.5), 5.6 * rangeScale);
    } else if (this.keys.has('KeyW') || this.keys.has('KeyA') || this.keys.has('KeyS') || this.keys.has('KeyD')) {
      // CYCLONE SLASH!
      this.cycloneActiveTimer = 0.72;
      this.knight.triggerSlashVisual('cyclone', 0.72, rangeScale, false);
      audioEngine.playSlash(true);
      this.evaluateNailHits('cyclone', Math.round(baseDmg * 1.35), 4.2 * rangeScale);
    } else {
      // GREAT SLASH!
      this.knight.triggerSlashVisual('great', 0.3, rangeScale, false);
      audioEngine.playSlash(true);
      this.screenShake = Math.max(this.screenShake, 0.22);
      this.evaluateNailHits('great', Math.round(baseDmg * 2.6), 4.9 * rangeScale);
    }
  }

  private evaluateNailHits(dir: SlashDirection, damage: number, reach: number) {
    const forward = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    let hitSomething = false;
    let pogoTriggered = false;

    // 1. Check Bounce Mushrooms for Pogo!
    if (dir === 'down' || !this.grounded) {
      for (const bp of this.world.bouncePads) {
        const distXZ = Math.hypot(this.playerPos.x - bp.x, this.playerPos.z - bp.z);
        if (distXZ < bp.radius + 1.35 && Math.abs(this.playerPos.y - bp.y) < 2.8) {
          bp.squishTimer = 1.0;
          pogoTriggered = true;
          this.vfx.spawnShockwave(new THREE.Vector3(bp.x, bp.y, bp.z), 0xdf9eff, 2.8, 0.28, false);
        }
      }
    }

    // 2. Check Breakable World Props (Geo Rocks, Soul Totems, Trapped Grubs!)
    for (const br of this.world.breakables) {
      if (br.broken) continue;
      const toProp = new THREE.Vector3().subVectors(br.pos, this.playerPos);
      if (toProp.length() < reach + br.radius) {
        br.hp -= 1;
        br.shakeTimer = 1.0;
        hitSomething = true;
        audioEngine.playNailHit(false);
        this.vfx.spawnBurst(br.pos, 8, 0xe8f3ff, { speed: 6, sharp: true, scale: 0.75 });

        if (br.kind === 'geo_rock') {
          this.vfx.spawnGeoCoins(br.pos, br.hp <= 0 ? 32 : 10);
          if (br.hp <= 0) {
            br.broken = true;
            br.group.visible = false;
          }
        } else if (br.kind === 'soul_totem') {
          this.grantSoul(24);
          if (br.hp <= 0) {
            br.hp = 4; // Ancient Soul Totems recharge gently in open world!
          }
        } else if (br.kind === 'grub_jar' && br.hp <= 0) {
          br.broken = true;
          const glass = br.group.getObjectByName('jarGlass');
          const lid = br.group.getObjectByName('jarLid');
          if (glass) glass.visible = false;
          if (lid) lid.visible = false;
          this.vfx.spawnBurst(br.pos, 22, 0xcff8ff, { speed: 9, sharp: true });
          this.vfx.spawnGeoCoins(br.pos, 45);
          useGameStore.getState().markGrubRescued(br.id);
          audioEngine.playFocusHeal();
          setTimeout(() => {
            br.group.visible = false;
          }, 1400);
        }
      }
    }

    // Helper cone/sphere check for enemies & bosses
    const inSlashZone = (targetPos: THREE.Vector3, targetRadius: number, targetHeight: number): boolean => {
      const center = targetPos.clone().add(new THREE.Vector3(0, targetHeight * 0.5, 0));
      const myCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.95, 0));
      const diff = new THREE.Vector3().subVectors(center, myCenter);
      const distXZ = Math.hypot(diff.x, diff.z);

      if (dir === 'cyclone') {
        return distXZ <= reach + targetRadius && Math.abs(diff.y) <= 2.6 + targetHeight * 0.5;
      }
      if (dir === 'down') {
        return distXZ <= reach * 0.85 + targetRadius && diff.y <= 1.2 && diff.y >= -3.6 - targetHeight * 0.5;
      }
      if (dir === 'up') {
        return distXZ <= reach * 0.85 + targetRadius && diff.y >= -0.6 && diff.y <= 3.8 + targetHeight * 0.5;
      }
      if (distXZ > reach + targetRadius || Math.abs(diff.y) > 2.4 + targetHeight * 0.5) return false;
      if (distXZ < 1.2 + targetRadius) return true;
      const flat = new THREE.Vector3(diff.x, 0, diff.z).normalize();
      return flat.dot(forward) > -0.22;
    };

    // 3. Check Regular Enemies + Shade
    const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;
    for (const en of allEnemies) {
      if (en.dead) continue;
      if (inSlashZone(en.pos, en.radius, en.height)) {
        this.damageEnemy(en, damage, forward);
        hitSomething = true;
        if (dir === 'down' && !this.grounded) pogoTriggered = true;
      }
    }

    // 4. Check Bosses (including Markoth's Dreamshield deflection & Uumuu's electric bell!)
    for (const boss of this.bosses) {
      if (boss.defeated) continue;

      // Check if blade clangs against Markoth's orbiting Dreamshield!
      if (boss.id === 'markoth' && boss.dreamShields) {
        for (const sh of boss.dreamShields) {
          if (!sh.visible) continue;
          const shWorld = new THREE.Vector3();
          sh.getWorldPosition(shWorld);
          if (shWorld.distanceTo(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0))) < reach * 0.92) {
            audioEngine.playNailHit(true);
            this.vfx.spawnBurst(shWorld, 10, 0xffe48f, { speed: 8, sharp: true });
            if (dir === 'down' && !this.grounded) pogoTriggered = true;
          }
        }
      }

      if (inSlashZone(boss.pos, boss.radius, boss.height)) {
        if (boss.id === 'uumuu' && boss.shielded) {
          // Electric shield repels direct Nail until Ooma core or Quirrel pops it!
          audioEngine.playElectricZap();
          this.vfx.spawnBurst(boss.pos, 12, 0xa8ffff, { speed: 9, sharp: true });
          if (dir === 'down' && !this.grounded) pogoTriggered = true;
          else this.playerVel.addScaledVector(forward, -7.5);
        } else {
          this.damageBoss(boss, damage, forward);
          hitSomething = true;
          if (dir === 'down' && !this.grounded) pogoTriggered = true;
        }
      }
    }

    if (pogoTriggered) {
      // SIGNATURE HOLLOW KNIGHT NAIL POGO BOUNCE!
      this.playerVel.y = 14.6;
      this.doubleJumpAvailable = true;
      this.dashCooldown = 0;
      audioEngine.playNailHit(true);
    } else if (hitSomething && dir !== 'up' && dir !== 'cyclone') {
      // Crisp slight Hollow Knight Nail recoil
      this.playerVel.x -= forward.x * 2.8;
      this.playerVel.z -= forward.z * 2.8;
    }

    if (hitSomething) {
      this.hitstopTimer = damage > 40 ? 0.075 : 0.042;
      this.screenShake = Math.max(this.screenShake, damage > 40 ? 0.24 : 0.11);
    }
  }

  private grantSoul(baseAmount: number) {
    const st = useGameStore.getState();
    const maxCap = st.vesselBroken ? 66 : st.maxSoul;
    const next = Math.min(maxCap, st.soul + baseAmount);
    st.setVitals({ soul: next });
  }

  private tryCastSpiritSpell() {
    const st = useGameStore.getState();
    if (st.soul < 33 || this.diveActive) return;
    st.setVitals({ soul: st.soul - 33 });

    const shaman = this.hasCharm('shaman_stone');
    const isShade = st.shadeSpellsUnlocked;
    const dmg = Math.round((isShade ? 58 : 36) * (shaman ? 1.5 : 1.0));
    const size = (isShade ? 1.22 : 0.95) * (shaman ? 1.38 : 1.0);

    if (this.lockedTarget && !this.lockedTarget.deadOrDefeated()) {
      const dx = this.lockedTarget.pos.x - this.playerPos.x;
      const dz = this.lockedTarget.pos.z - this.playerPos.z;
      this.playerYaw = Math.atan2(dx, dz);
    }

    const dir = new THREE.Vector3(Math.sin(this.playerYaw), 0, Math.cos(this.playerYaw));
    const origin = this.playerPos.clone().add(new THREE.Vector3(0, 1.05, 0)).addScaledVector(dir, 0.8);
    this.vfx.spawnSpiritSpell(origin, dir, dmg, isShade, size);
    audioEngine.playSpellCast('spirit');

    // Slight cast recoil
    this.playerVel.addScaledVector(dir, -4.5);
    this.screenShake = Math.max(this.screenShake, 0.16);
  }

  private tryCastDiveSpell() {
    const st = useGameStore.getState();
    if (st.soul < 33 || this.diveActive) return;
    st.setVitals({ soul: st.soul - 33 });

    this.diveActive = true;
    this.superDashing = false;
    this.invulnTimer = Math.max(this.invulnTimer, 0.72); // Authentic Descending Dark i-frames!
    this.playerVel.set(0, -32, 0);
    audioEngine.playSpellCast('dive');
  }

  private tryCastShriekSpell() {
    const st = useGameStore.getState();
    if (st.soul < 33 || this.diveActive) return;
    st.setVitals({ soul: st.soul - 33 });

    const shaman = this.hasCharm('shaman_stone');
    const isShade = st.shadeSpellsUnlocked;
    const dmg = Math.round((isShade ? 74 : 46) * (shaman ? 1.5 : 1.0));
    const radius = 5.4 * (shaman ? 1.35 : 1.0);

    this.shriekTimer = 0.36;
    this.playerVel.multiplyScalar(0.25);
    this.vfx.spawnShriekEruption(this.playerPos, isShade, shaman ? 1.35 : 1.0);
    audioEngine.playSpellCast('shriek');
    this.screenShake = Math.max(this.screenShake, 0.28);

    // Damage all enemies & bosses around/above The Knight!
    const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;
    for (const en of allEnemies) {
      if (!en.dead && en.pos.distanceTo(this.playerPos) < radius + en.radius) {
        this.damageEnemy(en, dmg, new THREE.Vector3(0, 1, 0), false);
      }
    }
    for (const boss of this.bosses) {
      if (!boss.defeated && boss.pos.distanceTo(this.playerPos) < radius + boss.radius + 1.2) {
        if (!(boss.id === 'uumuu' && boss.shielded)) {
          this.damageBoss(boss, dmg, new THREE.Vector3(0, 1, 0), false);
        }
      }
    }
  }

  private toggleLockOn() {
    if (this.lockedTarget) {
      this.lockedTarget = null;
      useGameStore.getState().setLockedOnName(null);
      return;
    }

    let bestDist = 28;
    let chosen: LockTarget | null = null;

    for (const boss of this.bosses) {
      if (boss.defeated) continue;
      const d = boss.pos.distanceTo(this.playerPos);
      if (d < bestDist) {
        bestDist = d;
        chosen = { pos: boss.pos, name: boss.name, deadOrDefeated: () => boss.defeated };
      }
    }

    if (!chosen) {
      const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;
      for (const en of allEnemies) {
        if (en.dead) continue;
        const d = en.pos.distanceTo(this.playerPos);
        if (d < 20 && d < bestDist) {
          bestDist = d;
          chosen = {
            pos: en.pos,
            name: en.kind.replace('_', ' ').toUpperCase(),
            deadOrDefeated: () => en.dead,
          };
        }
      }
    }

    this.lockedTarget = chosen;
    useGameStore.getState().setLockedOnName(chosen ? chosen.name : null);
  }

  private tryInteract() {
    const st = useGameStore.getState();

    // Check Iron Benches
    for (const b of BENCHES) {
      if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 3.4) {
        this.playerPos.set(b.x, b.y, b.z + 0.5);
        this.playerVel.set(0, 0, 0);
        audioEngine.playFocusHeal();
        st.restAtBench(b.id);
        // Respawn regular enemies across world like resting on a Bench in Hollow Knight!
        for (const en of this.enemies) {
          en.dead = false;
          en.hp = en.maxHp;
          en.pos.copy(en.spawnPos);
          en.group.position.copy(en.pos);
          en.group.visible = true;
        }
        return;
      }
    }

    // Check NPCs
    for (const npc of this.world.npcs) {
      if (npc.pos.distanceTo(this.playerPos) < 4.0) {
        st.openDialogue({
          speaker: npc.name,
          title: npc.title,
          lines: npc.lines,
          actionLabel: npc.actionLabel,
          actionType: npc.actionType,
        });
        return;
      }
    }
  }

  private reawakenAllBosses() {
    for (const boss of this.bosses) {
      boss.defeated = false;
      boss.engaged = false;
      boss.hp = boss.maxHp;
      boss.phase = 1;
      boss.pos.copy(boss.arenaCenter);
      if (boss.id === 'uumuu') {
        boss.pos.y = 4.2;
        boss.shielded = true;
      } else if (boss.id === 'markoth') {
        boss.pos.y = 7.5;
      }
      boss.group.position.copy(boss.pos);
      boss.group.visible = true;
    }
    audioEngine.playBossRoar();
    useGameStore.getState().pushNotification('All 5 Pantheon Bosses Have Reawakened Across Hallownest!');
  }

  // ==================== DAMAGE & DEATH / SHADE LOGIC ====================

  private damageEnemy(en: EnemyEntity, amount: number, knockDir: THREE.Vector3, giveSoul = true) {
    en.hp -= amount;
    en.hurtFlash = 0.14;
    audioEngine.playNailHit(false);

    const hitPoint = en.pos.clone().add(new THREE.Vector3(0, en.height * 0.5, 0));
    this.vfx.spawnBurst(hitPoint, 10, en.kind === 'shade' ? 0x050812 : 0xff9438, {
      speed: 7.5,
      sharp: true,
      scale: 0.85,
    });
    this.vfx.spawnShockwave(hitPoint, 0xffffff, 1.9, 0.18, false);

    if (giveSoul) {
      this.grantSoul(this.hasCharm('soul_catcher') ? 19 : 11);
      this.vfx.spawnSoulWisps(hitPoint, 3);
    }

    // Knockback
    en.vel.addScaledVector(knockDir, en.kind === 'husk_guard' ? 3.5 : 8.5);

    if (en.hp <= 0) {
      en.dead = true;
      en.group.visible = false;
      en.respawnTimer = 45;

      // Special Ooma Explosive Core Mechanic (launches volatile core toward Uumuu if in Archives!)
      if (en.kind === 'ooma') {
        this.spawnOomaVolatileCore(en.pos.clone(), knockDir);
      }

      if (en.kind === 'shade') {
        useGameStore.getState().reclaimShade();
        this.vfx.spawnShockwave(en.pos, 0xffffff, 5.5, 0.5, true);
        this.scene.remove(en.group);
        this.shadeEntity = null;
        audioEngine.playFocusHeal();
      } else {
        this.vfx.spawnGeoCoins(en.pos, en.geoReward);
        this.vfx.spawnBurst(hitPoint, 18, 0xff7b1c, { speed: 9.5, scale: 1.05 });
      }
    }
  }

  private spawnOomaVolatileCore(origin: THREE.Vector3, fallbackDir: THREE.Vector3) {
    const coreGroup = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.45, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xffa033 })
    );
    coreGroup.add(sphere);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xffba52,
        transparent: true,
        blending: THREE.AdditiveBlending,
      })
    );
    glow.scale.setScalar(2.2);
    coreGroup.add(glow);
    coreGroup.position.copy(origin);
    this.scene.add(coreGroup);

    // Aim toward Uumuu if Uumuu is nearby and alive!
    const uumuu = this.bosses.find((b) => b.id === 'uumuu' && !b.defeated);
    const dir =
      uumuu && uumuu.pos.distanceTo(origin) < 34
        ? new THREE.Vector3().subVectors(uumuu.pos, origin).normalize()
        : fallbackDir.clone().normalize();

    this.enemyProjectiles.push({
      mesh: coreGroup,
      pos: origin,
      vel: dir.multiplyScalar(19),
      radius: 0.72,
      damage: 1,
      life: 3.5,
      isOomaCore: true,
      colorHex: 0xff9a2e,
    });
  }

  private damageBoss(boss: BossEntity, amount: number, knockDir: THREE.Vector3, giveSoul = true) {
    boss.hp = Math.max(0, boss.hp - amount);
    boss.hurtFlash = 0.13;
    audioEngine.playNailHit(false);

    const hitCenter = boss.pos.clone().add(new THREE.Vector3(0, boss.height * 0.5, 0));
    const sparkColor =
      boss.id === 'grimm'
        ? 0xff2b4f
        : boss.id === 'uumuu'
        ? 0xffe478
        : boss.id === 'markoth' || boss.id === 'sly'
        ? 0xfff0b8
        : 0xff8d36;
    this.vfx.spawnBurst(hitCenter, 12, sparkColor, { speed: 9, sharp: true, scale: 0.95 });

    if (giveSoul) {
      this.grantSoul(this.hasCharm('soul_catcher') ? 19 : 11);
      this.vfx.spawnSoulWisps(hitCenter, 3);
    }

    // False Knight Stagger Check!
    if (boss.id === 'false_knight' && boss.staggerTimer <= 0 && (boss.hp <= 290 && boss.phase === 1 || boss.hp <= 130 && boss.phase === 2)) {
      boss.phase += 1;
      boss.staggerTimer = 4.6;
      boss.moveName = 'stagger';
      if (boss.maggotHead) boss.maggotHead.visible = true;
      audioEngine.playBossRoar();
      this.vfx.spawnShockwave(boss.pos, 0xffffff, 5.5, 0.45, false);
    }

    // Phase 2 Transitions
    if (boss.hp < boss.maxHp * 0.45 && boss.phase < 2 && boss.id !== 'false_knight') {
      boss.phase = 2;
      audioEngine.playBossRoar();
      this.vfx.spawnShockwave(hitCenter, sparkColor, 7.5, 0.5, true);
      if (boss.id === 'markoth' && boss.dreamShields && boss.dreamShields[1]) {
        boss.dreamShields[1].visible = true;
      }
    }

    // Grimm Pufferfish Thresholds (70% & 35% HP!)
    if (boss.id === 'grimm') {
      const ratio = boss.hp / boss.maxHp;
      if (ratio <= 0.7 && !boss.pufferDone75) {
        boss.pufferDone75 = true;
        boss.moveName = 'pufferfish';
        boss.moveTimer = 4.5;
        boss.pos.set(boss.arenaCenter.x, 2.8, boss.arenaCenter.z);
      } else if (ratio <= 0.35 && !boss.pufferDone40) {
        boss.pufferDone40 = true;
        boss.moveName = 'pufferfish';
        boss.moveTimer = 4.8;
        boss.pos.set(boss.arenaCenter.x, 2.8, boss.arenaCenter.z);
      }
    }

    void knockDir;

    // Sync Boss HP Bar immediately
    useGameStore.getState().setActiveBoss({
      id: boss.id,
      name: boss.name,
      subtitle: boss.subtitle,
      hp: boss.hp,
      maxHp: boss.maxHp,
      phase: boss.phase,
      themeColor: boss.themeColor,
    });

    // BOSS DEFEATED EXPLOSION!
    if (boss.hp <= 0) {
      boss.defeated = true;
      boss.engaged = false;
      boss.group.visible = false;
      this.hitstopTimer = 0.14;
      this.screenShake = 0.48;
      audioEngine.playBossRoar();
      this.vfx.spawnShockwave(hitCenter, 0xffffff, 11.5, 0.75, true);
      this.vfx.spawnBurst(hitCenter, 55, sparkColor, { speed: 14, scale: 1.45, life: 0.95 });
      this.vfx.spawnGeoCoins(boss.pos, 140);
      useGameStore.getState().markBossDefeated(boss.id, boss.geoReward);

      if (this.lockedTarget?.name === boss.name) {
        this.lockedTarget = null;
        useGameStore.getState().setLockedOnName(null);
      }
    }
  }

  private damagePlayer(masks = 1, knockFrom?: THREE.Vector3) {
    if (this.invulnTimer > 0 || this.diveActive) return;
    const st = useGameStore.getState();

    this.invulnTimer = 1.25;
    this.hitstopTimer = 0.085;
    this.screenShake = 0.35;
    this.superDashing = false;
    this.focusHoldTimer = 0;
    audioEngine.playPlayerHurt();

    // Grubsong Charm bonus SOUL on hit!
    if (this.hasCharm('grubsong')) {
      this.grantSoul(18);
    }

    this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0)), 18, 0x05070e, {
      speed: 8.5,
      scale: 1.05,
    });
    this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0)), 10, 0xffffff, {
      speed: 9.5,
      sharp: true,
    });

    if (knockFrom) {
      const push = new THREE.Vector3().subVectors(this.playerPos, knockFrom).setY(0).normalize();
      this.playerVel.set(push.x * 10, 7.5, push.z * 10);
    }

    const nextHp = st.hp - masks;
    if (nextHp <= 0) {
      // PLAYER DEATH -> SPAWN 3D VOID SHADE AT DEATH LOCATION & RESPAWN AT LAST BENCH!
      const deathSpot = this.lastSafePos.clone();
      st.triggerDeathShade({ x: deathSpot.x, y: deathSpot.y + 1.2, z: deathSpot.z });

      if (this.shadeEntity) {
        this.scene.remove(this.shadeEntity.group);
      }
      this.shadeEntity = createEnemyEntity('player_shade', 'shade', deathSpot.x, deathSpot.y + 1.2, deathSpot.z);
      this.scene.add(this.shadeEntity.group);

      // Disengage active bosses & refill their HP for a clean rematch
      for (const b of this.bosses) {
        if (b.engaged && !b.defeated) {
          b.engaged = false;
          b.hp = b.maxHp;
        }
      }

      const bench = BENCHES.find((b) => b.id === st.lastBenchId) ?? BENCHES[0];
      this.playerPos.set(bench.x, bench.y + 0.2, bench.z + 2.0);
      this.playerVel.set(0, 0, 0);
    } else {
      st.setVitals({ hp: nextHp, focusProgress: 0 });
    }
  }

  // ==================== MOVEMENT, AI & BOSS UPDATE LOOP ====================

  private getMoveDirectionWorld(): THREE.Vector3 {
    let ix = 0;
    let iz = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;

    if (ix === 0 && iz === 0) return new THREE.Vector3();

    const mode = useGameStore.getState().cameraMode;
    if (mode === 'classic25d') {
      return new THREE.Vector3(ix, 0, iz).normalize();
    }

    // Camera-relative 3D movement
    const forward = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(Math.cos(this.camYaw), 0, -Math.sin(this.camYaw));
    return new THREE.Vector3()
      .addScaledVector(right, ix)
      .addScaledVector(forward, -iz)
      .normalize();
  }

  private spawnEnemyProjectile(
    origin: THREE.Vector3,
    vel: THREE.Vector3,
    colorHex: number,
    scale = 1.0,
    homing = false
  ) {
    const g = new THREE.Group();
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.32 * scale, 10, 10),
      new THREE.MeshBasicMaterial({ color: colorHex })
    );
    g.add(orb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: colorHex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
      })
    );
    halo.scale.setScalar(1.55 * scale);
    g.add(halo);
    g.position.copy(origin);
    this.scene.add(g);

    this.enemyProjectiles.push({
      mesh: g,
      pos: origin.clone(),
      vel: vel.clone(),
      radius: 0.45 * scale,
      damage: 1,
      life: 4.2,
      homing,
      colorHex,
    });
  }

  private spawnFloorHazard(
    pos: THREE.Vector3,
    kind: FloorHazardZone['kind'],
    radius: number,
    activeStart: number,
    activeEnd: number,
    maxLife: number
  ) {
    const g = new THREE.Group();
    g.position.copy(pos);

    const colorHex = kind === 'grimm_spike' ? 0xff2146 : kind === 'uumuu_zap' ? 0x8efcff : 0xff8c2b;
    const telegraph = new THREE.Mesh(
      new THREE.RingGeometry(radius * 0.25, radius, 24),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.65,
        side: THREE.DoubleSide,
      })
    );
    telegraph.rotation.x = -Math.PI * 0.5;
    telegraph.position.y = 0.08;
    telegraph.name = 'telegraph';
    g.add(telegraph);

    if (kind === 'grimm_spike') {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(radius * 0.7, 5.6, 8),
        new THREE.MeshBasicMaterial({ color: 0xe6193c })
      );
      spike.position.y = 2.8;
      spike.scale.set(1, 0.01, 1);
      spike.name = 'spikeMesh';
      g.add(spike);
    }

    this.scene.add(g);
    this.floorHazards.push({
      mesh: g,
      pos: pos.clone(),
      radius,
      timer: 0,
      activeStart,
      activeEnd,
      maxLife,
      kind,
    });
  }

  private updateEnemies(dt: number, time: number) {
    const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;

    for (const en of allEnemies) {
      if (en.dead) {
        if (en.kind !== 'shade') {
          en.respawnTimer -= dt;
          if (en.respawnTimer <= 0) {
            en.dead = false;
            en.hp = en.maxHp;
            en.pos.copy(en.spawnPos);
            en.group.position.copy(en.pos);
            en.group.visible = true;
          }
        }
        continue;
      }

      if (en.hurtFlash > 0) en.hurtFlash -= dt;
      if (en.jellyMat) en.jellyMat.uniforms.uTime.value = time;
      if (en.wings) {
        const flap = Math.sin(time * 28) * 0.55;
        en.wings[0].rotation.z = flap;
        en.wings[1].rotation.z = -flap;
      }

      const toPlayer = new THREE.Vector3().subVectors(this.playerPos, en.pos);
      const dist = toPlayer.length();
      if (dist > 58) continue; // Distance sleep optimization

      // Face player when alert
      if (dist < 18 && en.kind !== 'ooma') {
        en.group.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
      }

      en.aiTimer -= dt;

      if (en.kind === 'ooma') {
        // Serene floating Fog Canyon jellyfish
        en.pos.y = en.spawnPos.y + Math.sin(time * 1.6 + en.patrolAngle) * 0.65;
        en.pos.x += en.vel.x * dt;
        en.pos.z += en.vel.z * dt;
        en.vel.multiplyScalar(0.92);
      } else if (en.kind === 'primal_aspid') {
        // Keeps tricky mid-range hover & spits 3-way spread of orange Infection globules!
        const desiredY = this.world.getGroundHeightAt(en.pos.x, en.pos.z) + 3.6 + Math.sin(time * 3) * 0.35;
        en.pos.y = THREE.MathUtils.lerp(en.pos.y, desiredY, dt * 4);
        if (dist < 16) {
          const flatDir = toPlayer.clone().setY(0).normalize();
          if (dist < 7.5) en.vel.addScaledVector(flatDir, -10 * dt);
          else if (dist > 11) en.vel.addScaledVector(flatDir, 9 * dt);

          if (en.aiTimer <= 0) {
            en.aiTimer = 2.35;
            const aim = new THREE.Vector3()
              .subVectors(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), en.pos)
              .normalize();
            for (const spreadAngle of [-0.32, 0, 0.32]) {
              const shotDir = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spreadAngle);
              this.spawnEnemyProjectile(en.pos.clone(), shotDir.multiplyScalar(12.5), 0xff7b1c, 0.95);
            }
          }
        }
        en.pos.addScaledVector(en.vel, dt);
        en.vel.multiplyScalar(0.9);
      } else if (en.kind === 'vengefly' || en.kind === 'shade' || en.kind === 'soul_twister') {
        const hoverY = this.world.getGroundHeightAt(en.pos.x, en.pos.z) + (en.kind === 'soul_twister' ? 2.6 : 2.1);
        en.pos.y = THREE.MathUtils.lerp(en.pos.y, hoverY + Math.sin(time * 3.5) * 0.3, dt * 4);

        if (dist < 16) {
          if (en.kind === 'soul_twister' && en.aiTimer <= 0) {
            en.aiTimer = 2.6;
            const aim = toPlayer.clone().normalize().multiplyScalar(10.5);
            this.spawnEnemyProjectile(en.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), aim, 0xeef7ff, 1.1, true);
          } else {
            const chase = toPlayer.clone().normalize().multiplyScalar(en.kind === 'shade' ? 7.2 : 6.2);
            en.vel.lerp(chase, dt * 3.5);
          }
        }
        en.pos.addScaledVector(en.vel, dt);
        en.vel.multiplyScalar(0.92);
      } else {
        // Grounded Husks, Husk Guards & Moss Knights
        en.vel.y -= 28 * dt;
        if (dist < 14) {
          const flat = toPlayer.clone().setY(0).normalize();
          const spd = en.kind === 'husk_guard' ? 4.4 : en.kind === 'moss_knight' ? 6.5 : 7.4;
          en.vel.x = THREE.MathUtils.lerp(en.vel.x, flat.x * spd, dt * 5);
          en.vel.z = THREE.MathUtils.lerp(en.vel.z, flat.z * spd, dt * 5);

          if (en.kind === 'husk_guard' && dist < 4.5 && en.aiTimer <= 0) {
            en.aiTimer = 2.4;
            this.spawnFloorHazard(en.pos.clone(), 'shockwave_ring', 4.2, 0.35, 0.65, 0.75);
          }
        } else {
          // Gentle patrol circle
          en.patrolAngle += dt * 0.8;
          en.vel.x = Math.cos(en.patrolAngle) * 2.1;
          en.vel.z = Math.sin(en.patrolAngle) * 2.1;
        }

        en.pos.addScaledVector(en.vel, dt);
        const floorY = this.world.getGroundHeightAt(en.pos.x, en.pos.z, en.pos.y);
        if (en.pos.y < floorY) {
          en.pos.y = floorY;
          en.vel.y = 0;
        }
      }

      en.group.position.copy(en.pos);

      // Contact Damage to Player (unless Shade Dashing!)
      const pCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));
      const eCenter = en.pos.clone().add(new THREE.Vector3(0, en.height * 0.45, 0));
      if (pCenter.distanceTo(eCenter) < en.radius + 0.48) {
        this.damagePlayer(en.kind === 'husk_guard' ? 2 : 1, en.pos);
      }
    }
  }

  private updateBosses(dt: number, time: number) {
    const st = useGameStore.getState();

    for (const boss of this.bosses) {
      if (boss.defeated) continue;

      const distToCenter = Math.hypot(
        this.playerPos.x - boss.arenaCenter.x,
        this.playerPos.z - boss.arenaCenter.z
      );

      // Engage Boss when The Knight enters Arena!
      if (!boss.engaged && distToCenter < boss.arenaRadius) {
        boss.engaged = true;
        audioEngine.playBossRoar();
        st.showBossBanner(boss.name, boss.subtitle, boss.themeColor);
        st.setActiveBoss({
          id: boss.id,
          name: boss.name,
          subtitle: boss.subtitle,
          hp: boss.hp,
          maxHp: boss.maxHp,
          phase: boss.phase,
          themeColor: boss.themeColor,
        });
        audioEngine.setMusicTheme(
          boss.id === 'grimm'
            ? 'boss_grimm'
            : boss.id === 'sly' || boss.id === 'markoth'
            ? 'boss_godhome'
            : 'boss_intense'
        );
      } else if (boss.engaged && distToCenter > boss.arenaRadius + 14) {
        // Player retreated out of arena
        boss.engaged = false;
        if (st.activeBoss?.id === boss.id) {
          st.setActiveBoss(null);
          audioEngine.setMusicTheme(st.currentBiome);
        }
        continue;
      }

      if (!boss.engaged) {
        // Subtle idle float/breathing in arena before fight starts
        if (boss.id === 'uumuu' && boss.jellyMat) boss.jellyMat.uniforms.uTime.value = time;
        if (boss.id === 'markoth') {
          boss.pos.y = 7.8 + Math.sin(time * 2) * 0.4;
          boss.group.position.copy(boss.pos);
        }
        continue;
      }

      const toPlayer = new THREE.Vector3().subVectors(this.playerPos, boss.pos);
      const flatToPlayer = toPlayer.clone().setY(0);
      if (flatToPlayer.lengthSq() > 0.01 && boss.moveName !== 'stagger') {
        boss.group.rotation.y = Math.atan2(flatToPlayer.x, flatToPlayer.z);
      }

      boss.moveTimer -= dt;

      // -----------------------------------------------------------------------
      // BOSS 1: GREAT NAILSAGE SLY AI
      // -----------------------------------------------------------------------
      if (boss.id === 'sly') {
        const speedMult = boss.phase === 2 ? 1.35 : 1.0;
        if (boss.moveTimer <= 0) {
          boss.moveIndex = (boss.moveIndex + 1) % 3;
          if (boss.moveIndex === 0) {
            boss.moveName = 'rush_combo';
            boss.moveTimer = 1.65 / speedMult;
          } else if (boss.moveIndex === 1) {
            boss.moveName = 'cyclone_spin';
            boss.moveTimer = 1.9 / speedMult;
            if (boss.slashArcMesh) boss.slashArcMesh.visible = true;
            audioEngine.playSlash(true);
          } else {
            boss.moveName = 'great_slash';
            boss.moveTimer = 1.35 / speedMult;
            boss.subFlag = false;
          }
        }

        if (boss.moveName === 'rush_combo') {
          if (boss.slashArcMesh) boss.slashArcMesh.visible = false;
          const dir = flatToPlayer.clone().normalize();
          boss.pos.addScaledVector(dir, 13.5 * speedMult * dt);
          if (boss.weaponPivot) {
            boss.weaponPivot.rotation.y = Math.sin(time * 22) * 2.1;
          }
        } else if (boss.moveName === 'cyclone_spin') {
          const dir = flatToPlayer.clone().normalize();
          boss.pos.addScaledVector(dir, 10.5 * speedMult * dt);
          boss.group.rotation.y += dt * 26;
          if (boss.slashArcMat) {
            boss.slashArcMat.uniforms.uProgress.value = 1.0;
            boss.slashArcMat.uniforms.uOpacity.value = 0.85;
          }
          if (this.playerPos.distanceTo(boss.pos) < 4.3) {
            this.damagePlayer(1, boss.pos);
          }
        } else if (boss.moveName === 'great_slash') {
          if (boss.moveTimer < 0.48 && !boss.subFlag) {
            boss.subFlag = true;
            audioEngine.playSlash(true);
            this.vfx.spawnShockwave(boss.pos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xfff2ba, 6.8, 0.35, false);
            if (this.playerPos.distanceTo(boss.pos) < 6.4 && this.playerPos.y < 2.2) {
              this.damagePlayer(2, boss.pos);
            }
          }
        }

        // Clamp Sly inside Godhome candle circle
        const off = new THREE.Vector2(boss.pos.x - boss.arenaCenter.x, boss.pos.z - boss.arenaCenter.z);
        if (off.length() > 16.5) {
          off.setLength(16.5);
          boss.pos.x = boss.arenaCenter.x + off.x;
          boss.pos.z = boss.arenaCenter.z + off.y;
        }
        boss.group.position.copy(boss.pos);
      }

      // -----------------------------------------------------------------------
      // BOSS 2: NIGHTMARE KING GRIMM AI
      // -----------------------------------------------------------------------
      else if (boss.id === 'grimm') {
        if (boss.moveTimer <= 0) {
          boss.moveIndex = (boss.moveIndex + 1) % 4;
          boss.subFlag = false;

          // Teleport with scarlet smoke & ember burst!
          this.vfx.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 18, 0xff1e42, { speed: 9 });
          const angle = Math.random() * Math.PI * 2;
          const dist = 9 + Math.random() * 5;

          if (boss.moveIndex === 0) {
            // SCARLET FIRE BATS!
            boss.pos.set(boss.arenaCenter.x + Math.cos(angle) * dist, 0, boss.arenaCenter.z + Math.sin(angle) * dist);
            boss.moveName = 'fire_bats';
            boss.moveTimer = 2.1;
          } else if (boss.moveIndex === 1) {
            // DIVE DASH + FLAME TRAIL!
            boss.pos.set(this.playerPos.x + (Math.random() - 0.5) * 8, 6.5, this.playerPos.z + (Math.random() - 0.5) * 8);
            boss.moveName = 'dive_dash';
            boss.moveTimer = 1.65;
          } else if (boss.moveIndex === 2) {
            // CLOAK FLOOR SPIKES!
            boss.pos.set(boss.arenaCenter.x, 0, boss.arenaCenter.z - 8);
            boss.moveName = 'cloak_spikes';
            boss.moveTimer = 1.85;
            for (let s = 0; s < 7; s++) {
              const spPos =
                s === 0
                  ? new THREE.Vector3(this.playerPos.x, 0, this.playerPos.z)
                  : new THREE.Vector3(
                      boss.arenaCenter.x + (Math.random() - 0.5) * 24,
                      0,
                      boss.arenaCenter.z + (Math.random() - 0.5) * 24
                    );
              this.spawnFloorHazard(spPos, 'grimm_spike', 1.35, 0.58, 1.25, 1.4);
            }
          } else {
            // DASH UPPERCUT + 5 RAINING FLAME ORBS!
            boss.pos.set(boss.arenaCenter.x + Math.cos(angle) * 10, 0, boss.arenaCenter.z + Math.sin(angle) * 10);
            boss.moveName = 'uppercut';
            boss.moveTimer = 1.75;
          }
          this.vfx.spawnBurst(boss.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 18, 0xff1e42, { speed: 9 });
        }

        // Animate Grimm's iconic bat-wing crimson cloak panels!
        if (boss.capeLeft && boss.capeRight) {
          const openAmt = boss.moveName === 'fire_bats' || boss.moveName === 'pufferfish' ? 0.55 : 0.12;
          boss.capeLeft.rotation.y = THREE.MathUtils.lerp(boss.capeLeft.rotation.y, openAmt, dt * 10);
          boss.capeRight.rotation.y = THREE.MathUtils.lerp(boss.capeRight.rotation.y, -openAmt, dt * 10);
        }

        if (boss.moveName === 'fire_bats' && boss.moveTimer < 1.5 && !boss.subFlag) {
          boss.subFlag = true;
          const aim = flatToPlayer.clone().normalize();
          [-0.22, -0.07, 0.07, 0.22].forEach((ang, idx) => {
            const shot = aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), ang).multiplyScalar(15.5);
            const origin = boss.pos.clone().add(new THREE.Vector3(0, 1.0 + (idx % 2) * 1.1, 0));
            this.spawnEnemyProjectile(origin, shot, 0xff2448, 1.35);
          });
          audioEngine.playSpellCast('spirit');
        } else if (boss.moveName === 'dive_dash') {
          if (boss.pos.y > 0.1) {
            boss.pos.y = Math.max(0, boss.pos.y - 18 * dt);
            const dir = flatToPlayer.clone().normalize();
            boss.pos.addScaledVector(dir, 14 * dt);
          } else {
            const dir = flatToPlayer.clone().normalize();
            boss.pos.addScaledVector(dir, 18 * dt);
            if (Math.random() < 0.5) {
              this.vfx.spawnBurst(boss.pos, 2, 0xff2448, { speed: 3, upwardBias: 4, life: 0.35 });
            }
          }
        } else if (boss.moveName === 'uppercut') {
          if (boss.moveTimer > 0.85) {
            boss.pos.addScaledVector(flatToPlayer.clone().normalize(), 16.5 * dt);
          } else if (!boss.subFlag) {
            boss.subFlag = true;
            boss.pos.y = 5.5;
            audioEngine.playBossRoar();
            for (let f = -2; f <= 2; f++) {
              const ang = Math.atan2(flatToPlayer.x, flatToPlayer.z) + f * 0.35;
              this.spawnEnemyProjectile(
                boss.pos.clone(),
                new THREE.Vector3(Math.sin(ang) * 9.5, -5.5, Math.cos(ang) * 9.5),
                0xff3355,
                1.3
              );
            }
          } else {
            boss.pos.y = Math.max(0, boss.pos.y - 12 * dt);
          }
        } else if (boss.moveName === 'pufferfish') {
          // Scarlet Bullet-Hell Ring Barrage!
          if (Math.floor((boss.moveTimer * 10) % 4) === 0 && !boss.subFlag) {
            boss.subFlag = true;
            const ringCount = 10;
            const spin = time * 1.9;
            for (let k = 0; k < ringCount; k++) {
              const a = spin + (k / ringCount) * Math.PI * 2;
              const yVel = k % 2 === 0 ? -1.4 : 0.2;
              this.spawnEnemyProjectile(
                boss.pos.clone().add(new THREE.Vector3(0, -1.2, 0)),
                new THREE.Vector3(Math.cos(a) * 11.5, yVel, Math.sin(a) * 11.5),
                0xff294d,
                1.15
              );
            }
          } else if (Math.floor((boss.moveTimer * 10) % 4) !== 0) {
            boss.subFlag = false;
          }
        }

        boss.group.position.copy(boss.pos);
      }

      // -----------------------------------------------------------------------
      // BOSS 3: MARKOTH (Dream Pantheon Floating Moth + Orbiting Dreamshields + Dream Nails!)
      // -----------------------------------------------------------------------
      else if (boss.id === 'markoth') {
        const spinSpeed = boss.phase === 2 ? 2.8 : 2.1;
        boss.shieldOrbitAngle += dt * spinSpeed;

        if (boss.moveTimer <= 0) {
          boss.moveIndex = (boss.moveIndex + 1) % 3;
          boss.moveName = boss.moveIndex === 2 ? 'shield_spiral' : 'drift';
          boss.moveTimer = boss.moveName === 'shield_spiral' ? 3.6 : 3.2;
        }

        if (boss.moveName === 'shield_spiral') {
          const p = 1 - boss.moveTimer / 3.6;
          boss.shieldOrbitRadius = 3.4 + Math.sin(p * Math.PI) * 6.5;
        } else {
          boss.shieldOrbitRadius = THREE.MathUtils.lerp(boss.shieldOrbitRadius, 3.4, dt * 4);
          // Graceful hover across suspended Pantheon platforms
          const targetX = Math.sin(time * 0.65) * 11;
          const targetY = 8.8 + Math.sin(time * 1.35) * 2.2;
          const targetZ = 114 + Math.cos(time * 0.55) * 7;
          boss.pos.lerp(new THREE.Vector3(targetX, targetY, targetZ), dt * 1.8);

          // Summon gleaming Golden Dream Nails lancing toward The Knight!
          if (Math.random() < (boss.phase === 2 ? 0.048 : 0.03)) {
            const spawnSpot = this.playerPos
              .clone()
              .add(new THREE.Vector3((Math.random() - 0.5) * 14, 3.5 + Math.random() * 4, (Math.random() - 0.5) * 14));
            this.vfx.spawnBurst(spawnSpot, 8, 0xffe89e, { speed: 4, sharp: true, life: 0.35 });
            const aim = new THREE.Vector3()
              .subVectors(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), spawnSpot)
              .normalize()
              .multiplyScalar(16.5);
            this.spawnEnemyProjectile(spawnSpot, aim, 0xffe082, 1.15);
          }
        }

        // Update Orbiting Golden Dreamshields & Check Shield Contact!
        if (boss.dreamShields) {
          boss.dreamShields.forEach((sh, idx) => {
            if (!sh.visible) return;
            const ang = boss.shieldOrbitAngle + idx * Math.PI;
            sh.position.set(
              Math.cos(ang) * boss.shieldOrbitRadius,
              1.35,
              Math.sin(ang) * boss.shieldOrbitRadius
            );
            sh.rotation.y = -ang;
            const shWorld = new THREE.Vector3();
            sh.getWorldPosition(shWorld);
            if (shWorld.distanceTo(this.playerPos.clone().add(new THREE.Vector3(0, 1, 0))) < 1.25) {
              this.damagePlayer(1, shWorld);
            }
          });
        }
        boss.group.position.copy(boss.pos);
      }

      // -----------------------------------------------------------------------
      // BOSS 4: UUMUU (Teacher's Archives Electrified Jellyfish + Ooma / Quirrel Shield Breach!)
      // -----------------------------------------------------------------------
      else if (boss.id === 'uumuu') {
        if (boss.jellyMat) {
          boss.jellyMat.uniforms.uTime.value = time;
          boss.jellyMat.uniforms.uShielded.value = boss.shielded ? 1.0 : 0.0;
        }

        if (!boss.shielded) {
          boss.vulnerableTimer -= dt;
          boss.pos.y = THREE.MathUtils.lerp(boss.pos.y, 2.5, dt * 3);
          if (boss.vulnerableTimer <= 0) {
            boss.shielded = true;
            boss.quirrelTimer = 12.5;
            audioEngine.playElectricZap();
          }
        } else {
          // Drift toward player + Crackling Tracking Lightning!
          const target = new THREE.Vector3(
            THREE.MathUtils.clamp(this.playerPos.x, boss.arenaCenter.x - 14, boss.arenaCenter.x + 14),
            4.5 + Math.sin(time * 1.8) * 0.75,
            THREE.MathUtils.clamp(this.playerPos.z, boss.arenaCenter.z - 14, boss.arenaCenter.z + 14)
          );
          boss.pos.lerp(target, dt * 0.95);

          if (boss.moveTimer <= 0) {
            boss.moveTimer = boss.phase === 2 ? 1.15 : 1.55;
            const zapSpot = new THREE.Vector3(
              this.playerPos.x,
              this.world.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y),
              this.playerPos.z
            );
            this.spawnFloorHazard(zapSpot, 'uumuu_zap', 2.25, 0.65, 1.05, 1.15);
          }

          // Quirrel Periodic Assist Breach ("KASAAH!") if player survives dodging!
          boss.quirrelTimer -= dt;
          if (boss.quirrelTimer <= 0) {
            boss.shielded = false;
            boss.vulnerableTimer = 6.5;
            audioEngine.playSlash(true);
            this.vfx.spawnShockwave(boss.pos, 0xffffff, 7.2, 0.45, true);
            st.pushNotification('Quirrel: "KASAAH!" — Uumuu\'s Membrane Breached! Strike the Core!');
          }
        }
        boss.group.position.copy(boss.pos);
      }

      // -----------------------------------------------------------------------
      // BOSS 5: HORNET, PROTECTOR OF HALLOWNEST (Greenpath Arena `[-108, 0, 0]`)
      // -----------------------------------------------------------------------
      else if (boss.id === 'hornet') {
        const spd = boss.phase === 2 ? 1.3 : 1.0;
        if (boss.moveTimer <= 0) {
          boss.moveIndex = (boss.moveIndex + 1) % 3;
          boss.subFlag = false;
          if (boss.slashArcMesh) boss.slashArcMesh.visible = false;

          if (boss.moveIndex === 0) {
            boss.moveName = 'needle_lunge';
            boss.moveTimer = 1.4 / spd;
            audioEngine.playSlash(false);
          } else if (boss.moveIndex === 1) {
            boss.moveName = 'gossamer_storm';
            boss.moveTimer = 1.65 / spd;
            boss.pos.y = 2.6;
            if (boss.slashArcMesh) boss.slashArcMesh.visible = true;
            audioEngine.playSlash(true);
          } else {
            boss.moveName = 'silk_needle_throw';
            boss.moveTimer = 1.5 / spd;
          }
        }

        if (boss.moveName === 'needle_lunge') {
          boss.pos.y = Math.max(0, boss.pos.y - 18 * dt);
          boss.pos.addScaledVector(flatToPlayer.clone().normalize(), 15.5 * spd * dt);
        } else if (boss.moveName === 'gossamer_storm') {
          if (boss.slashArcMesh) {
            boss.slashArcMesh.rotation.y += dt * 16;
            boss.slashArcMesh.rotation.x += dt * 12;
          }
          if (this.playerPos.distanceTo(boss.pos) < 4.5) {
            this.damagePlayer(1, boss.pos);
          }
        } else if (boss.moveName === 'silk_needle_throw') {
          boss.pos.y = Math.max(0, boss.pos.y - 16 * dt);
          if (boss.moveTimer < 1.0 && !boss.subFlag) {
            boss.subFlag = true;
            const aim = flatToPlayer.clone().normalize().multiplyScalar(19);
            this.spawnEnemyProjectile(boss.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), aim, 0xffffff, 1.3);
            audioEngine.playSlash(true);
          }
        }

        const off = new THREE.Vector2(boss.pos.x - boss.arenaCenter.x, boss.pos.z - boss.arenaCenter.z);
        if (off.length() > 16.5) {
          off.setLength(16.5);
          boss.pos.x = boss.arenaCenter.x + off.x;
          boss.pos.z = boss.arenaCenter.z + off.y;
        }
        boss.group.position.copy(boss.pos);
      }

      // -----------------------------------------------------------------------
      // BOSS 6: FALSE KNIGHT AI (Forgotten Crossroads Colosseum)
      // -----------------------------------------------------------------------
      else if (boss.id === 'false_knight') {
        if (boss.staggerTimer > 0) {
          boss.staggerTimer -= dt;
          boss.group.rotation.z = THREE.MathUtils.lerp(boss.group.rotation.z, 1.25, dt * 8);
          if (boss.staggerTimer <= 0) {
            boss.group.rotation.z = 0;
            if (boss.maggotHead) boss.maggotHead.visible = false;
            boss.moveTimer = 0.6;
          }
        } else {
          if (boss.moveTimer <= 0) {
            boss.moveIndex = (boss.moveIndex + 1) % 2;
            boss.subFlag = false;
            if (boss.moveIndex === 0) {
              boss.moveName = 'leap_slam';
              boss.moveTimer = 1.45;
              boss.vel.y = 16;
            } else {
              boss.moveName = 'mace_wave';
              boss.moveTimer = 1.3;
            }
          }

          if (boss.moveName === 'leap_slam') {
            boss.vel.y -= 30 * dt;
            boss.pos.y += boss.vel.y * dt;
            boss.pos.addScaledVector(flatToPlayer.clone().normalize(), 8.5 * dt);
            if (boss.pos.y <= 0) {
              boss.pos.y = 0;
              if (!boss.subFlag) {
                boss.subFlag = true;
                this.screenShake = 0.3;
                audioEngine.playSpellCast('dive');
                this.spawnFloorHazard(boss.pos.clone(), 'shockwave_ring', 6.5, 0.05, 0.4, 0.5);
              }
            }
          } else if (boss.moveName === 'mace_wave') {
            if (boss.weaponPivot) {
              boss.weaponPivot.rotation.x = boss.moveTimer < 0.55 ? 1.55 : -0.85;
            }
            if (boss.moveTimer < 0.55 && !boss.subFlag) {
              boss.subFlag = true;
              audioEngine.playSpellCast('dive');
              const aim = flatToPlayer.clone().normalize().multiplyScalar(14);
              this.spawnEnemyProjectile(boss.pos.clone().add(new THREE.Vector3(0, 1.0, 0)), aim, 0xff8c2b, 1.65);
            }
          }
          boss.group.position.copy(boss.pos);
        }
      }

      // Boss Body Contact Check
      if (boss.staggerTimer <= 0 && !(boss.id === 'uumuu' && !boss.shielded)) {
        const pCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0));
        const bCenter = boss.pos.clone().add(new THREE.Vector3(0, boss.height * 0.45, 0));
        if (pCenter.distanceTo(bCenter) < boss.radius + 0.45) {
          this.damagePlayer(1, boss.pos);
        }
      }
    }
  }

  private updateProjectilesAndHazards(dt: number) {
    // 1. Player Spirit / Shade Soul Projectiles hitting Enemies & Bosses
    for (const sp of this.vfx.playerSpells) {
      const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;
      for (const en of allEnemies) {
        if (en.dead || sp.hitIds.has(en.id)) continue;
        if (en.pos.clone().add(new THREE.Vector3(0, en.height * 0.5, 0)).distanceTo(sp.pos) < sp.radius + en.radius) {
          sp.hitIds.add(en.id);
          this.damageEnemy(en, sp.damage, sp.vel.clone().normalize(), false);
        }
      }
      for (const boss of this.bosses) {
        if (boss.defeated || sp.hitIds.has(boss.id)) continue;
        if (boss.pos.clone().add(new THREE.Vector3(0, boss.height * 0.5, 0)).distanceTo(sp.pos) < sp.radius + boss.radius) {
          sp.hitIds.add(boss.id);
          if (!(boss.id === 'uumuu' && boss.shielded)) {
            this.damageBoss(boss, sp.damage, sp.vel.clone().normalize(), false);
          } else {
            audioEngine.playElectricZap();
          }
        }
      }
    }

    // 2. Enemy & Boss Projectiles (including Ooma Volatile Core hitting Uumuu!)
    const pCenter = this.playerPos.clone().add(new THREE.Vector3(0, 0.95, 0));
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      if (ep.homing) {
        const desired = new THREE.Vector3().subVectors(pCenter, ep.pos).normalize().multiplyScalar(11);
        ep.vel.lerp(desired, dt * 2.2);
      }
      ep.pos.addScaledVector(ep.vel, dt);
      ep.mesh.position.copy(ep.pos);

      let remove = ep.life <= 0;

      // Check Ooma Explosive Core breaching Uumuu's Shield!
      if (ep.isOomaCore) {
        const uumuu = this.bosses.find((b) => b.id === 'uumuu' && !b.defeated);
        if (uumuu && uumuu.pos.distanceTo(ep.pos) < uumuu.radius + 1.2) {
          uumuu.shielded = false;
          uumuu.vulnerableTimer = 7.0;
          this.damageBoss(uumuu, 65, ep.vel, false);
          this.vfx.spawnShockwave(ep.pos, 0xffb347, 6.8, 0.45, true);
          useGameStore.getState().pushNotification('Ooma Core Detonated! Uumuu\'s Core Exposed!');
          remove = true;
        }
      }

      if (!remove && ep.pos.distanceTo(pCenter) < ep.radius + 0.46) {
        this.damagePlayer(ep.damage, ep.pos);
        remove = true;
      }

      if (remove) {
        this.scene.remove(ep.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // 3. Floor Hazards (Grimm Cloak Spikes, Uumuu Lightning Surges, Boss Shockwaves)
    for (let i = this.floorHazards.length - 1; i >= 0; i--) {
      const hz = this.floorHazards[i];
      hz.timer += dt;

      const spike = hz.mesh.getObjectByName('spikeMesh');
      const active = hz.timer >= hz.activeStart && hz.timer <= hz.activeEnd;

      if (spike) {
        const targetS = active ? 1.0 : hz.timer < hz.activeStart ? 0.08 : 0.01;
        spike.scale.y = THREE.MathUtils.lerp(spike.scale.y, targetS, dt * 26);
      }

      if (active && hz.kind === 'uumuu_zap' && Math.random() < 0.45) {
        this.vfx.spawnLightningArc(
          hz.pos.clone().add(new THREE.Vector3(0, 6.5, 0)),
          hz.pos.clone(),
          0xb8ffff
        );
        audioEngine.playElectricZap();
      }

      if (active) {
        const distXZ = Math.hypot(this.playerPos.x - hz.pos.x, this.playerPos.z - hz.pos.z);
        const yDiff = Math.abs(this.playerPos.y - hz.pos.y);
        if (distXZ < hz.radius && (hz.kind === 'grimm_spike' ? yDiff < 4.5 : yDiff < 1.6)) {
          this.damagePlayer(1, hz.pos);
        }
      }

      if (hz.timer >= hz.maxLife) {
        this.scene.remove(hz.mesh);
        this.floorHazards.splice(i, 1);
      }
    }
  }

  private updateInteractPromptAndAtmosphere(dt: number) {
    const st = useGameStore.getState();

    // Sync Audio Mute
    audioEngine.setMuted(st.muted);

    // Handle Stagway Fast-Travel Teleport Request from Map/Bench UI
    if (st.teleportRequest) {
      this.playerPos.set(st.teleportRequest.x, st.teleportRequest.y, st.teleportRequest.z);
      this.playerVel.set(0, 0, 0);
      this.vfx.spawnShockwave(this.playerPos, 0xffffff, 4.5, 0.4, false);
      st.clearTeleportRequest();
    }

    if (st.respawnBossRequest) {
      this.reawakenAllBosses();
      st.clearRespawnBossRequest();
    }

    // Detect Current Hallownest Biome & Smoothly Crossfade Fog + Music!
    const biome = this.world.getBiomeAt(this.playerPos.x, this.playerPos.y, this.playerPos.z);
    if (biome !== st.currentBiome) {
      st.setBiome(biome);
      if (!st.activeBoss) {
        audioEngine.setMusicTheme(biome);
      }
    } else if (!st.activeBoss && st.gameStarted) {
      audioEngine.setMusicTheme(biome);
    }

    const targetFog = new THREE.Color(BIOME_INFO[biome].fogColor);
    (this.scene.fog as THREE.FogExp2).color.lerp(targetFog, dt * 2.2);
    (this.scene.background as THREE.Color).lerp(targetFog, dt * 2.2);

    // Check nearby Benches & NPCs for context-sensitive prompt
    let prompt: string | null = null;
    for (const b of BENCHES) {
      if (Math.hypot(this.playerPos.x - b.x, this.playerPos.z - b.z) < 3.4) {
        prompt = `[G] Rest at ${b.name}`;
        break;
      }
    }
    if (!prompt) {
      for (const npc of this.world.npcs) {
        if (npc.pos.distanceTo(this.playerPos) < 4.0) {
          prompt = `[G] Speak with ${npc.name}`;
          break;
        }
      }
    }
    if (prompt !== st.interactPrompt) {
      st.setInteractPrompt(prompt);
    }
  }

  // ==================== MAIN 60FPS FRAME LOOP ====================

  private loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = Math.min(this.clock.getDelta(), 0.05);
    const st = useGameStore.getState();

    if (!st.gameStarted || st.paused) {
      // Gentle cinematic title-screen camera orbit around Dirtmouth Bench & The Knight!
      if (!st.gameStarted) {
        this.elapsed += rawDt;
        const angle = this.elapsed * 0.22;
        this.camera.position.set(Math.sin(angle) * 9.5, 3.8, -3.5 + Math.cos(angle) * 9.5);
        this.camera.lookAt(0, 1.4, -3.5);
        this.knight.updateAnimation(rawDt, this.elapsed, {
          speed: 0,
          vy: 0,
          grounded: true,
          dashing: false,
          shadeDashing: false,
          wallSliding: false,
          focusing: false,
          focusProgress: 0,
          nailCharge: 0,
          diving: false,
          shrieking: false,
          hurtFlash: false,
        });
      }
      this.composer.render();
      return;
    }

    // Hitstop freeze frames on meaty hits!
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this.composer.render();
      return;
    }

    const dt = rawDt;
    this.elapsed += dt;

    // 1. Cooldowns & Timers
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.dashCooldown > 0) this.dashCooldown -= dt;
    if (this.invulnTimer > 0) this.invulnTimer -= dt;
    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.shriekTimer > 0) this.shriekTimer -= dt;
    if (this.screenShake > 0) this.screenShake = Math.max(0, this.screenShake - dt * 1.8);

    if (this.shadeCloakCooldown > 0) {
      this.shadeCloakCooldown -= dt;
      if (this.shadeCloakCooldown <= 0) {
        st.setVitals({ shadeCloakReady: true });
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 6, 0x060912, {
          speed: 3.5,
          scale: 0.7,
          life: 0.24,
        });
      }
    }

    // Hold-to-charge Nail Art
    if (this.attackHeld) {
      this.attackHoldTime += dt;
      st.setVitals({ nailChargeRatio: Math.min(1, this.attackHoldTime / 0.68) });
    }

    // Cyclone Slash multi-hit ticks
    if (this.cycloneActiveTimer > 0) {
      this.cycloneActiveTimer -= dt;
      if (Math.floor(this.cycloneActiveTimer * 12) !== Math.floor((this.cycloneActiveTimer + dt) * 12)) {
        this.evaluateNailHits('cyclone', Math.round(this.getNailDamage() * 0.65), 4.2);
      }
    }

    // 2. Focus SOUL Healing (Hold F while grounded!)
    const wantsFocus = this.keys.has('KeyF') && this.grounded && !this.diveActive && st.soul >= 33 && st.hp < st.maxHp;
    if (wantsFocus) {
      this.focusHoldTimer += dt;
      const prog = Math.min(1, this.focusHoldTimer / 0.82);
      st.setVitals({ focusProgress: prog });
      if (prog >= 1) {
        this.focusHoldTimer = 0;
        st.setVitals({
          hp: Math.min(st.maxHp, st.hp + 1),
          soul: Math.max(0, st.soul - 33),
          focusProgress: 0,
        });
        audioEngine.playFocusHeal();
        this.vfx.spawnShockwave(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 0xffffff, 3.8, 0.35, false);
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)), 18, 0xffffff, {
          speed: 7,
          sharp: true,
          upwardBias: 4,
        });
      }
    } else if (this.focusHoldTimer > 0) {
      this.focusHoldTimer = 0;
      st.setVitals({ focusProgress: 0 });
    }

    // 3. Player Horizontal & Vertical Physics
    const moveDir = st.dialogue || st.restingAtBench ? new THREE.Vector3() : this.getMoveDirectionWorld();
    const maxRunSpeed = this.hasCharm('dashmaster') ? 12.2 : 10.5;

    if (this.diveActive) {
      this.playerVel.x = 0;
      this.playerVel.z = 0;
      this.playerVel.y = -34;
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      const dashSpd = 25.5;
      this.playerVel.set(this.dashDir.x * dashSpd, 0, this.dashDir.z * dashSpd);
      if (this.activeDashIsShade && Math.random() < 0.55) {
        this.vfx.spawnDashAfterimage(this.playerPos, this.playerYaw, 0x050812);
      }
    } else if (this.superDashing) {
      this.playerVel.set(this.dashDir.x * 29, 0, this.dashDir.z * 29);
      if (Math.random() < 0.7) {
        this.vfx.spawnDashAfterimage(this.playerPos, this.playerYaw, 0xff7ae2);
        this.vfx.spawnBurst(this.playerPos.clone().add(new THREE.Vector3(0, 0.8, 0)), 2, 0xff7ae2, {
          speed: 3,
          sharp: true,
          life: 0.25,
        });
      }
    } else {
      const speedCap = wantsFocus ? maxRunSpeed * 0.25 : maxRunSpeed;
      this.playerVel.x = THREE.MathUtils.lerp(this.playerVel.x, moveDir.x * speedCap, dt * 16);
      this.playerVel.z = THREE.MathUtils.lerp(this.playerVel.z, moveDir.z * speedCap, dt * 16);
      this.playerVel.y -= 34 * dt;

      if (moveDir.lengthSq() > 0.01 && this.knight.slashTimer <= 0) {
        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        // Smooth shortest-angle rotation
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * Math.min(1, dt * 18);
      }
    }

    // Integrate Position & Resolve World Floor / Pit / Acid Hazards
    this.playerPos.addScaledVector(this.playerVel, dt);
    this.playerPos.x = THREE.MathUtils.clamp(this.playerPos.x, -138, 138);
    this.playerPos.z = THREE.MathUtils.clamp(this.playerPos.z, -130, 140);

    const groundY = this.world.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerPos.y);
    if (this.playerPos.y <= groundY) {
      this.playerPos.y = groundY;
      if (this.diveActive) {
        // DESCENDING DARK / DESOLATE DIVE GROUND ERUPTION!
        this.diveActive = false;
        const shaman = this.hasCharm('shaman_stone');
        const isShade = st.shadeSpellsUnlocked;
        const diveDmg = Math.round((isShade ? 68 : 42) * (shaman ? 1.5 : 1.0));
        const diveRad = 5.6 * (shaman ? 1.35 : 1.0);

        this.vfx.spawnDiveImpact(this.playerPos, isShade, shaman ? 1.35 : 1.0);
        this.screenShake = 0.36;

        const allEnemies = this.shadeEntity ? [...this.enemies, this.shadeEntity] : this.enemies;
        for (const en of allEnemies) {
          if (!en.dead && en.pos.distanceTo(this.playerPos) < diveRad + en.radius) {
            this.damageEnemy(en, diveDmg, new THREE.Vector3(0, 1, 0), false);
          }
        }
        for (const boss of this.bosses) {
          if (!boss.defeated && boss.pos.distanceTo(this.playerPos) < diveRad + boss.radius + 1.0) {
            if (!(boss.id === 'uumuu' && boss.shielded)) {
              this.damageBoss(boss, diveDmg, new THREE.Vector3(0, 1, 0), false);
            }
          }
        }
      }

      this.playerVel.y = 0;
      this.grounded = true;
      this.coyoteTimer = 0.11;
      this.doubleJumpAvailable = true;

      // Record safe ledge spot (so falling in acid/void respawns right on the nearest ledge like Hollow Knight!)
      let inHazard = false;
      for (const hz of this.world.hazards) {
        if (
          this.playerPos.x >= hz.minX &&
          this.playerPos.x <= hz.maxX &&
          this.playerPos.z >= hz.minZ &&
          this.playerPos.z <= hz.maxZ &&
          Math.abs(this.playerPos.y - hz.topY) < 0.8
        ) {
          inHazard = true;
          this.damagePlayer(1);
          this.playerPos.copy(this.lastSafePos).add(new THREE.Vector3(0, 0.5, 0));
          this.playerVel.set(0, 0, 0);
          break;
        }
      }
      if (!inHazard && groundY > -10) {
        this.lastSafePos.copy(this.playerPos);
      }

      if (this.jumpBufferTimer > 0) {
        this.tryJump();
      }
    } else {
      this.grounded = false;
      // Fell off floating Dream Pantheon platforms into abyss -> 1 Mask hazard respawn on last safe platform!
      if (this.playerPos.y < -12) {
        this.damagePlayer(1);
        this.playerPos.copy(this.lastSafePos).add(new THREE.Vector3(0, 0.8, 0));
        this.playerVel.set(0, 0, 0);
      }
    }

    // 4. Sync Knight Transform, Lights & Skeletal Animation
    this.knight.root.position.copy(this.playerPos);
    this.knight.root.rotation.y = this.playerYaw;
    this.playerLight.position.set(this.playerPos.x, this.playerPos.y + 2.4, this.playerPos.z);
    this.dirLight.position.set(this.playerPos.x + 18, this.playerPos.y + 34, this.playerPos.z + 22);
    this.dirLight.target.position.copy(this.playerPos);

    const horizSpeed = Math.hypot(this.playerVel.x, this.playerVel.z);
    this.knight.updateAnimation(dt, this.elapsed, {
      speed: horizSpeed,
      vy: this.playerVel.y,
      grounded: this.grounded,
      dashing: this.dashTimer > 0 || this.superDashing,
      shadeDashing: (this.dashTimer > 0 && this.activeDashIsShade) || false,
      wallSliding: false,
      focusing: wantsFocus,
      focusProgress: st.focusProgress,
      nailCharge: st.nailChargeRatio,
      diving: this.diveActive,
      shrieking: this.shriekTimer > 0,
      hurtFlash: this.invulnTimer > 0 && Math.floor(this.elapsed * 22) % 2 === 0,
    });

    // 5. Update World, VFX, Enemies, Bosses & Projectiles
    this.world.updateWorld(dt, this.elapsed, this.playerPos);
    this.vfx.update(
      dt,
      this.playerPos,
      (x, z) => this.world.getGroundHeightAt(x, z, this.playerPos.y + 3),
      (val) => {
        audioEngine.playGeoClink();
        useGameStore.getState().addGeo(val);
      }
    );
    this.updateEnemies(dt, this.elapsed);
    this.updateBosses(dt, this.elapsed);
    this.updateProjectilesAndHazards(dt);
    this.updateInteractPromptAndAtmosphere(dt);

    // 6. Smooth 3D Orbit / Lock-On / 2.5D Classic Camera Controller
    if (this.lockedTarget && this.lockedTarget.deadOrDefeated()) {
      this.lockedTarget = null;
      st.setLockedOnName(null);
    }

    if (st.cameraMode === 'classic25d') {
      const desiredPos = new THREE.Vector3(this.playerPos.x, this.playerPos.y + 5.6, this.playerPos.z + 15.5);
      this.camCurrentPos.lerp(desiredPos, dt * 7.5);
      this.camLookTarget.lerp(
        new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.5, this.playerPos.z),
        dt * 10
      );
    } else {
      if (this.lockedTarget) {
        const toTarget = new THREE.Vector3().subVectors(this.lockedTarget.pos, this.playerPos);
        const targetCamYaw = Math.atan2(-toTarget.x, -toTarget.z);
        let diff = targetCamYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 5.5);
      }

      const horizDist = Math.cos(this.camPitch) * this.camDistance;
      const vertDist = Math.sin(this.camPitch) * this.camDistance;
      const desiredCamPos = new THREE.Vector3(
        this.playerPos.x + Math.sin(this.camYaw) * horizDist,
        this.playerPos.y + 1.8 + vertDist,
        this.playerPos.z + Math.cos(this.camYaw) * horizDist
      );
      this.camCurrentPos.lerp(desiredCamPos, dt * 9.5);

      const lookFocus = this.lockedTarget
        ? new THREE.Vector3().lerpVectors(this.playerPos, this.lockedTarget.pos, 0.35).add(new THREE.Vector3(0, 1.4, 0))
        : new THREE.Vector3(this.playerPos.x, this.playerPos.y + 1.45, this.playerPos.z);
      this.camLookTarget.lerp(lookFocus, dt * 12);
    }

    this.camera.position.copy(this.camCurrentPos);
    if (this.screenShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.screenShake;
      this.camera.position.y += (Math.random() - 0.5) * this.screenShake;
    }
    this.camera.lookAt(this.camLookTarget);

    // Throttled store position sync for Minimap & Wayward Compass (15Hz so zero React overhead!)
    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.065) {
      this.hudSyncAccum = 0;
      st.setPlayerPos(this.playerPos.x, this.playerPos.y, this.playerPos.z, this.playerYaw);
    }

    this.composer.render();
  };
}
