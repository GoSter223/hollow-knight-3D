import * as THREE from 'three';
import {
  addInkOutline,
  createSlashArcMaterial,
  createToonMaterial,
  getCloakTexture,
  getGlowTexture,
  getPureNailTexture,
} from '../materials';

export type SlashDirection = 'left' | 'right' | 'up' | 'down' | 'great' | 'cyclone' | 'dash_slash';

export interface KnightRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  maskMesh: THREE.Mesh;
  cloakPivots: THREE.Group[];
  cloakMeshes: THREE.Mesh[];
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  sheathedNail: THREE.Group;
  handNailPivot: THREE.Group;
  handNailMesh: THREE.Group;
  slashGroup: THREE.Group;
  slashMesh: THREE.Mesh;
  slashMat: THREE.ShaderMaterial;
  cycloneRingB: THREE.Mesh;
  monarchWings: THREE.Group;
  focusAura: THREE.Group;
  chargeGlow: THREE.Sprite;
  voidCloakMaterials: THREE.MeshToonMaterial[];
  normalCloakMaterials: THREE.MeshToonMaterial[];
  nailBladeMat: THREE.MeshToonMaterial;

  // Animation state
  slashTimer: number;
  slashDuration: number;
  slashDir: SlashDirection;
  wingsTimer: number;
  hurtFlashTimer: number;
  runCycle: number;
  setNailTierVisual: (level: number) => void;
  triggerSlashVisual: (dir: SlashDirection, duration: number, rangeScale: number, isVoid?: boolean) => void;
  triggerWingsVisual: () => void;
  updateAnimation: (
    dt: number,
    time: number,
    state: {
      speed: number;
      vy: number;
      grounded: boolean;
      dashing: boolean;
      shadeDashing: boolean;
      wallSliding: boolean;
      focusing: boolean;
      focusProgress: number;
      nailCharge: number;
      diving: boolean;
      shrieking: boolean;
      hurtFlash: boolean;
    }
  ) => void;
}

/**
 * Sculpts the iconic Hallownest Nail (used both sheathed on back and drawn in combat)
 */
export function createNailMesh(scale = 1.0): { group: THREE.Group; bladeMat: THREE.MeshToonMaterial } {
  const group = new THREE.Group();

  // Sculpted 2D profile extruded into beveled 3D Nail blade
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(0, 0);
  bladeShape.lineTo(0.088, 0.08);
  bladeShape.lineTo(0.068, 0.42);
  bladeShape.lineTo(0.042, 0.92);
  bladeShape.lineTo(0, 1.38); // Sharp tip
  bladeShape.lineTo(-0.042, 0.92);
  bladeShape.lineTo(-0.068, 0.42);
  bladeShape.lineTo(-0.088, 0.08);
  bladeShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(bladeShape, {
    depth: 0.028,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  extrudeGeo.translate(0, 0, -0.014);

  const bladeMat = createToonMaterial(0xdbe4f3, {
    map: getPureNailTexture(),
    emissive: 0x1b263b,
    emissiveIntensity: 0.15,
  });

  const blade = new THREE.Mesh(extrudeGeo, bladeMat);
  addInkOutline(blade, 0.035, 0x070910);
  group.add(blade);

  // Flared Hallownest Guard / Crosspiece (visible in Knight back-view reference)
  const guardGeo = new THREE.CylinderGeometry(0.115, 0.075, 0.11, 8);
  guardGeo.scale(1.15, 1, 0.52);
  const guardMat = createToonMaterial(0x8e99ad);
  const guard = new THREE.Mesh(guardGeo, guardMat);
  guard.position.y = 0.03;
  addInkOutline(guard, 0.04);
  group.add(guard);

  // Hilt & Pommel
  const hiltGeo = new THREE.CylinderGeometry(0.032, 0.038, 0.28, 10);
  const hiltMat = createToonMaterial(0x464e61);
  const hilt = new THREE.Mesh(hiltGeo, hiltMat);
  hilt.position.y = -0.14;
  addInkOutline(hilt, 0.04);
  group.add(hilt);

  const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), guardMat);
  pommel.position.y = -0.29;
  group.add(pommel);

  group.scale.setScalar(scale);
  return { group, bladeMat };
}

/**
 * Sculpts a curved crescent Slash Ribbon geometry in XZ plane around The Knight
 */
function createCrescentRibbonGeometry(
  innerRadius = 0.72,
  outerRadius = 2.45,
  arcAngle = Math.PI * 1.28,
  segments = 40
): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const startAngle = -arcAngle * 0.5;
  for (let i = 0; i <= segments; i++) {
    const u = i / segments;
    const theta = startAngle + u * arcAngle;
    // Taper width near both ends for authentic crescent silhouette
    const taper = Math.sin(u * Math.PI);
    const curInner = THREE.MathUtils.lerp(outerRadius * 0.85, innerRadius, Math.pow(taper, 0.65));
    const curOuter = outerRadius * (0.86 + 0.14 * taper);

    const cos = Math.cos(theta);
    const sin = Math.sin(theta);

    // Inner vertex (v = 0)
    positions.push(sin * curInner, 0, cos * curInner);
    uvs.push(u, 0);

    // Outer vertex (v = 1)
    positions.push(sin * curOuter, 0, cos * curOuter);
    uvs.push(u, 1);

    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 1, base + 2);
      indices.push(base + 1, base + 3, base + 2);
    }
  }

  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds one curved bifurcated Vessel Horn matching the exact turnaround reference
 */
function buildKnightHorn(side: 1 | -1, mat: THREE.Material): THREE.Group {
  const hornGroup = new THREE.Group();

  // Main curved inward-sweeping horn path
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.25, 0.22, 0.0),
    new THREE.Vector3(side * 0.41, 0.42, 0.01),
    new THREE.Vector3(side * 0.43, 0.68, 0.0),
    new THREE.Vector3(side * 0.33, 0.89, -0.01),
    new THREE.Vector3(side * 0.19, 0.98, -0.01),
  ]);

  const radialSegs = 14;
  const tubularSegs = 26;
  const tubeGeo = new THREE.TubeGeometry(curve, tubularSegs, 0.088, radialSegs, false);

  // Custom smooth taper along curve parameter
  const pos = tubeGeo.attributes.position;
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const v = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = curve.getPointAt(t);
    // Smooth thick base -> slender sharp tip
    const radiusScale = Math.max(0.14, 1.08 - Math.pow(t, 1.25) * 0.92);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      if (idx >= pos.count) continue;
      v.fromBufferAttribute(pos, idx).sub(center).multiplyScalar(radiusScale).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  // Ignore unused variable warning
  void frames;
  tubeGeo.computeVertexNormals();

  const mainHorn = new THREE.Mesh(tubeGeo, mat);
  addInkOutline(mainHorn, 0.04, 0x06080e);
  hornGroup.add(mainHorn);

  // Rounded tip cap
  const tipCap = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.075, 10), mat);
  tipCap.position.set(side * 0.175, 0.99, -0.01);
  tipCap.rotation.z = side * 1.12;
  hornGroup.add(tipCap);

  // Secondary inner prong / notch near top of horn (exact turnaround detail!)
  const innerProng = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.12, 10), mat);
  innerProng.position.set(side * 0.255, 0.895, -0.01);
  innerProng.rotation.z = side * 0.42;
  addInkOutline(innerProng, 0.04, 0x06080e);
  hornGroup.add(innerProng);

  return hornGroup;
}

/**
 * Sculpts The Knight 3D character rig matching the exact uploaded turnaround reference
 */
export function createKnightRig(): KnightRig {
  const root = new THREE.Group();
  root.name = 'TheKnight';

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.85;
  root.add(bodyPivot);

  // 1. VOID INNER TORSO & TAPERED CURVED LEGS
  const voidMat = new THREE.MeshBasicMaterial({ color: 0x06070c });
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.34, 8, 14), voidMat);
  torso.position.y = -0.18;
  bodyPivot.add(torso);

  const buildVoidLeg = (side: -1 | 1): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * 0.115, -0.36, 0);

    const legCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.02, -0.22, 0.02),
      new THREE.Vector3(0, -0.46, 0),
    ]);
    const legGeo = new THREE.TubeGeometry(legCurve, 12, 0.068, 10, false);
    const pos = legGeo.attributes.position;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      tmp.fromBufferAttribute(pos, i);
      const t = THREE.MathUtils.clamp(-tmp.y / 0.46, 0, 1);
      const taper = 1 - t * 0.58;
      tmp.x *= taper;
      tmp.z *= taper;
      pos.setXYZ(i, tmp.x, tmp.y, tmp.z);
    }
    legGeo.computeVertexNormals();
    const legMesh = new THREE.Mesh(legGeo, voidMat);
    legPivot.add(legMesh);

    const footCap = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), voidMat);
    footCap.position.set(0, -0.46, 0);
    legPivot.add(footCap);
    return legPivot;
  };

  const leftLeg = buildVoidLeg(-1);
  const rightLeg = buildVoidLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // 2. VESSEL SHELL MASK HEAD + HORNS + HOLLOW VOID EYES
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.46;
  bodyPivot.add(headGroup);

  const shellMat = createToonMaterial(0xf3f4f6, {
    emissive: 0x1d2433,
    emissiveIntensity: 0.14,
  });
  const hurtShellMat = createToonMaterial(0xffffff, {
    emissive: 0xffffff,
    emissiveIntensity: 0.9,
  });

  // Custom sculpted squarish-oval Vessel Mask geometry (matches front/3-4/side/back views!)
  const headGeo = new THREE.SphereGeometry(0.41, 32, 26);
  const hPos = headGeo.attributes.position;
  const hv = new THREE.Vector3();
  for (let i = 0; i < hPos.count; i++) {
    hv.fromBufferAttribute(hPos, i);
    // Slightly squared vessel skull silhouette
    const ny = hv.y / 0.41;
    const nx = hv.x / 0.41;
    const nz = hv.z / 0.41;
    // Widen jaw/cheekbones subtly, flatten top brow slightly between horns
    const widthBoost = 1.06 - Math.max(0, ny) * 0.08 + (1 - Math.abs(ny)) * 0.06;
    hv.x *= widthBoost;
    hv.z *= 0.88 + (1 - Math.abs(ny)) * 0.05;
    if (ny > 0.45) {
      hv.y -= (ny - 0.45) * 0.09;
    }
    if (ny < -0.55) {
      hv.y += (-0.55 - ny) * 0.06;
    }
    // Slight subtle indentation at eye sockets
    const leftEyeDist = Math.hypot(nx + 0.39, ny + 0.05);
    const rightEyeDist = Math.hypot(nx - 0.39, ny + 0.05);
    if (nz > 0.3 && (leftEyeDist < 0.34 || rightEyeDist < 0.34)) {
      hv.z -= 0.018;
    }
    hPos.setXYZ(i, hv.x, hv.y, hv.z);
  }
  headGeo.computeVertexNormals();

  const maskMesh = new THREE.Mesh(headGeo, shellMat);
  maskMesh.castShadow = true;
  addInkOutline(maskMesh, 0.036, 0x05070d);
  headGroup.add(maskMesh);

  // Twin Bifurcated Curved Horns
  headGroup.add(buildKnightHorn(-1, shellMat));
  headGroup.add(buildKnightHorn(1, shellMat));

  // Large Deep Pitch-Black Oval Eye Sockets
  const eyeGeo = new THREE.SphereGeometry(0.112, 20, 16);
  eyeGeo.scale(0.86, 1.18, 0.36);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x030408 });

  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.165, -0.025, 0.345);
  leftEye.rotation.y = -0.32;
  leftEye.rotation.z = 0.05;

  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.165, -0.025, 0.345);
  rightEye.rotation.y = 0.32;
  rightEye.rotation.z = -0.05;

  headGroup.add(leftEye, rightEye);

  // 3. MOTHWING CLOAK (14 Articulated Pleated Slate-Blue Feathered Strips!)
  const cloakGroup = new THREE.Group();
  cloakGroup.position.y = 0.14;
  bodyPivot.add(cloakGroup);

  const cloakTex = getCloakTexture();
  const cloakShades = [0x4c576d, 0x3e4759, 0x57637a];
  const normalCloakMaterials = cloakShades.map((hex) =>
    createToonMaterial(hex, { map: cloakTex, side: THREE.DoubleSide })
  );
  const voidCloakMaterials = cloakShades.map(() =>
    createToonMaterial(0x07080f, { emissive: 0x04050a, side: THREE.DoubleSide })
  );

  const cloakPivots: THREE.Group[] = [];
  const cloakMeshes: THREE.Mesh[] = [];
  const stripCount = 14;

  for (let i = 0; i < stripCount; i++) {
    // Leave subtle parted V-slit right at center front (angle = 0)
    const frac = (i + 0.5) / stripCount;
    const angle = THREE.MathUtils.lerp(0.22, Math.PI * 2 - 0.22, frac);

    const pivot = new THREE.Group();
    pivot.rotation.y = angle;

    const stripLen = 0.78 + (i % 3) * 0.065;
    const stripShape = new THREE.Shape();
    stripShape.moveTo(-0.075, 0);
    stripShape.quadraticCurveTo(-0.145, -stripLen * 0.55, -0.085, -stripLen * 0.88);
    stripShape.lineTo(0, -stripLen); // Jagged feathered tip!
    stripShape.lineTo(0.085, -stripLen * 0.88);
    stripShape.quadraticCurveTo(0.145, -stripLen * 0.55, 0.075, 0);
    stripShape.closePath();

    const stripGeo = new THREE.ExtrudeGeometry(stripShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    // Curve outward from neck collar
    stripGeo.translate(0, 0, 0.185);

    const mat = normalCloakMaterials[i % normalCloakMaterials.length];
    const stripMesh = new THREE.Mesh(stripGeo, mat);
    stripMesh.rotation.x = 0.21; // Natural A-line flare
    stripMesh.castShadow = true;
    addInkOutline(stripMesh, 0.024, 0x070910);

    pivot.add(stripMesh);
    cloakGroup.add(pivot);
    cloakPivots.push(pivot);
    cloakMeshes.push(stripMesh);
  }

  // Snug Cloak Collar Ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.205, 0.045, 10, 20),
    normalCloakMaterials[1]
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = 0.01;
  cloakGroup.add(collar);

  // 4. SHEATHED NAIL ON BACK (Exact diagonal strap angle from turnaround image!)
  const sheathedNailBuild = createNailMesh(0.84);
  const sheathedNail = sheathedNailBuild.group;
  // Tip pointing down-left on back, hilt peeking over shoulder
  sheathedNail.position.set(0.12, 0.16, -0.26);
  sheathedNail.rotation.set(0.08, Math.PI, -2.42);
  bodyPivot.add(sheathedNail);

  // 5. DRAWN HAND NAIL FOR ACTIVE ATTACK SWINGS
  const handNailPivot = new THREE.Group();
  handNailPivot.position.set(0, 0.05, 0);
  const handNailBuild = createNailMesh(1.05);
  const handNailMesh = handNailBuild.group;
  handNailMesh.position.set(0, 0, 0.45);
  handNailMesh.rotation.x = Math.PI * 0.5;
  handNailPivot.add(handNailMesh);
  handNailPivot.visible = false;
  bodyPivot.add(handNailPivot);

  // 6. SWEEPING 3D CRESCENT SLASH ARC RIBBON
  const slashGroup = new THREE.Group();
  slashGroup.position.y = 0.92;
  root.add(slashGroup);

  const slashMat = createSlashArcMaterial(0xdceeff, 0xffffff);
  const slashGeo = createCrescentRibbonGeometry(0.75, 2.55, Math.PI * 1.32, 42);
  const slashMesh = new THREE.Mesh(slashGeo, slashMat);
  slashMesh.visible = false;
  slashGroup.add(slashMesh);

  const cycloneRingB = new THREE.Mesh(
    createCrescentRibbonGeometry(0.8, 2.85, Math.PI * 1.85, 44),
    slashMat
  );
  cycloneRingB.rotation.y = Math.PI;
  cycloneRingB.position.y = 0.22;
  cycloneRingB.visible = false;
  slashGroup.add(cycloneRingB);

  // 7. MONARCH WINGS (6 Glowing Ethereal Feathered Plumes for Double Jump!)
  const monarchWings = new THREE.Group();
  monarchWings.position.set(0, 0.24, -0.2);
  monarchWings.visible = false;
  const wingMat = new THREE.MeshBasicMaterial({
    color: 0xf4f9ff,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
  });

  for (const side of [-1, 1] as const) {
    const sideGroup = new THREE.Group();
    sideGroup.name = side === -1 ? 'wingL' : 'wingR';
    for (let f = 0; f < 3; f++) {
      const featherShape = new THREE.Shape();
      const len = 1.45 - f * 0.24;
      featherShape.moveTo(0, 0);
      featherShape.quadraticCurveTo(side * len * 0.55, 0.42 - f * 0.12, side * len, 0.22 - f * 0.2);
      featherShape.quadraticCurveTo(side * len * 0.52, -0.14 - f * 0.1, 0, -0.06);
      featherShape.closePath();
      const fMesh = new THREE.Mesh(new THREE.ShapeGeometry(featherShape), wingMat);
      fMesh.position.y = -f * 0.08;
      fMesh.rotation.y = -side * (0.18 + f * 0.06);
      sideGroup.add(fMesh);
    }
    monarchWings.add(sideGroup);
  }
  bodyPivot.add(monarchWings);

  // 8. SOUL FOCUS AURA RING + NAIL ART CHARGE GLOW
  const focusAura = new THREE.Group();
  focusAura.visible = false;
  const focusRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.92, 32),
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.75,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  focusRing.rotation.x = -Math.PI * 0.5;
  focusRing.position.y = -0.78;
  focusAura.add(focusRing);

  for (let w = 0; w < 6; w++) {
    const wisp = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: getGlowTexture(),
        color: 0xeef7ff,
        transparent: true,
        blending: THREE.AdditiveBlending,
      })
    );
    wisp.scale.setScalar(0.42);
    focusAura.add(wisp);
  }
  bodyPivot.add(focusAura);

  const chargeGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: getGlowTexture(),
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    })
  );
  chargeGlow.scale.setScalar(1.9);
  chargeGlow.position.set(0, 0.15, 0);
  bodyPivot.add(chargeGlow);

  const rig: KnightRig = {
    root,
    bodyPivot,
    headGroup,
    maskMesh,
    cloakPivots,
    cloakMeshes,
    leftLeg,
    rightLeg,
    sheathedNail,
    handNailPivot,
    handNailMesh,
    slashGroup,
    slashMesh,
    slashMat,
    cycloneRingB,
    monarchWings,
    focusAura,
    chargeGlow,
    voidCloakMaterials,
    normalCloakMaterials,
    nailBladeMat: handNailBuild.bladeMat,

    slashTimer: 0,
    slashDuration: 0.18,
    slashDir: 'right',
    wingsTimer: 0,
    hurtFlashTimer: 0,
    runCycle: 0,

    setNailTierVisual(level: number) {
      const colors = [0x9da7b8, 0xc3cde0, 0xdbe7fb, 0xeef5ff, 0xffffff];
      const emissives = [0x090d14, 0x131d2e, 0x1e3252, 0x2d4a75, 0x4b74ab];
      const col = colors[Math.min(4, Math.max(0, level))];
      const em = emissives[Math.min(4, Math.max(0, level))];
      handNailBuild.bladeMat.color.setHex(col);
      handNailBuild.bladeMat.emissive.setHex(em);
      sheathedNailBuild.bladeMat.color.setHex(col);
      sheathedNailBuild.bladeMat.emissive.setHex(em);
    },

    triggerSlashVisual(dir, duration, rangeScale, isVoid = false) {
      rig.slashDir = dir;
      rig.slashDuration = duration;
      rig.slashTimer = duration;

      slashMesh.visible = true;
      cycloneRingB.visible = dir === 'cyclone';
      sheathedNail.visible = false;
      handNailPivot.visible = true;

      slashMat.uniforms.uColor.value.setHex(
        dir === 'great' || dir === 'dash_slash'
          ? 0xbfe4ff
          : isVoid
          ? 0x8ea8ff
          : 0xd9ecff
      );
      slashMat.uniforms.uCore.value.setHex(0xffffff);

      slashGroup.rotation.set(0, 0, 0);
      slashGroup.position.set(0, 0.92, 0.18);

      const s = rangeScale * (dir === 'great' ? 1.55 : dir === 'dash_slash' ? 1.8 : 1.0);
      slashGroup.scale.set(s, s, s);

      if (dir === 'left') {
        slashMesh.scale.set(-1, 1, 1);
        slashGroup.rotation.z = 0.08;
      } else if (dir === 'right') {
        slashMesh.scale.set(1, 1, 1);
        slashGroup.rotation.z = -0.08;
      } else if (dir === 'up') {
        slashMesh.scale.set(1, 1, 1);
        slashGroup.position.set(0, 1.35, 0.05);
        slashGroup.rotation.x = -Math.PI * 0.48;
      } else if (dir === 'down') {
        slashMesh.scale.set(1, 1, 1);
        slashGroup.position.set(0, 0.48, 0.15);
        slashGroup.rotation.x = Math.PI * 0.52;
      } else if (dir === 'dash_slash') {
        slashMesh.scale.set(1.15, 1, 1.45);
      } else {
        slashMesh.scale.set(1, 1, 1);
      }
    },

    triggerWingsVisual() {
      rig.wingsTimer = 0.46;
      monarchWings.visible = true;
    },

    updateAnimation(dt, time, st) {
      // 1. Shade Cloak Void visual swap
      const useVoid = st.shadeDashing || st.diving;
      for (let i = 0; i < cloakMeshes.length; i++) {
        cloakMeshes[i].material = useVoid
          ? voidCloakMaterials[i % voidCloakMaterials.length]
          : normalCloakMaterials[i % normalCloakMaterials.length];
      }
      maskMesh.material = st.hurtFlash
        ? hurtShellMat
        : useVoid
        ? voidCloakMaterials[0]
        : shellMat;

      // 2. Body Posture & Run Cycle
      const moving = st.speed > 0.6 && st.grounded && !st.dashing;
      if (moving) {
        rig.runCycle += dt * (9.5 + st.speed * 0.55);
        bodyPivot.position.y = 0.85 + Math.abs(Math.sin(rig.runCycle)) * 0.075;
        bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0.16, dt * 14);
        leftLeg.rotation.x = Math.sin(rig.runCycle) * 0.78;
        rightLeg.rotation.x = -Math.sin(rig.runCycle) * 0.78;
        headGroup.rotation.z = Math.sin(rig.runCycle * 0.5) * 0.035;
      } else if (st.dashing) {
        bodyPivot.position.y = 0.84;
        bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, 0.52, dt * 22);
        leftLeg.rotation.x = 0.65;
        rightLeg.rotation.x = 0.52;
      } else if (!st.grounded) {
        bodyPivot.position.y = 0.86;
        const airTilt = THREE.MathUtils.clamp(-st.vy * 0.022, -0.24, 0.28);
        bodyPivot.rotation.x = THREE.MathUtils.lerp(bodyPivot.rotation.x, airTilt, dt * 12);
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, st.vy > 0 ? 0.35 : -0.18, dt * 10);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, st.vy > 0 ? 0.15 : 0.22, dt * 10);
      } else {
        // Idle breathing & Focus bow
        bodyPivot.position.y = 0.85 + Math.sin(time * 2.6) * 0.025;
        bodyPivot.rotation.x = THREE.MathUtils.lerp(
          bodyPivot.rotation.x,
          st.focusing ? 0.14 : 0,
          dt * 10
        );
        leftLeg.rotation.x = THREE.MathUtils.lerp(leftLeg.rotation.x, 0, dt * 12);
        rightLeg.rotation.x = THREE.MathUtils.lerp(rightLeg.rotation.x, 0, dt * 12);
      }

      // Head Focus Bow / Shriek Look Up
      const targetHeadPitch = st.focusing ? 0.32 : st.shrieking ? -0.45 : 0;
      headGroup.rotation.x = THREE.MathUtils.lerp(headGroup.rotation.x, targetHeadPitch, dt * 12);

      // 3. Dynamic Pleated Cloak Simulation
      for (let i = 0; i < cloakMeshes.length; i++) {
        const mesh = cloakMeshes[i];
        const pivot = cloakPivots[i];
        const angle = pivot.rotation.y;
        const backWeight = Math.max(0, -Math.cos(angle)); // 1 on back, 0 on front

        let targetFlare = 0.21 + Math.sin(time * 2.8 + i * 0.7) * 0.035;
        if (st.dashing) {
          targetFlare = 0.24 + backWeight * 0.92;
        } else if (!st.grounded) {
          targetFlare = st.vy < -1 ? 0.56 + Math.sin(time * 14 + i) * 0.08 : 0.28;
        } else if (moving) {
          targetFlare = 0.24 + backWeight * 0.42 + Math.sin(rig.runCycle + i * 0.6) * 0.07;
        } else if (rig.slashTimer > 0 && rig.slashDir === 'cyclone') {
          targetFlare = 0.95;
        }
        mesh.rotation.x = THREE.MathUtils.lerp(mesh.rotation.x, targetFlare, dt * 15);
      }

      // 4. Active Slash Arc & Hand Nail Sweep
      if (rig.slashTimer > 0) {
        rig.slashTimer = Math.max(0, rig.slashTimer - dt);
        const p = 1 - rig.slashTimer / Math.max(0.001, rig.slashDuration);
        slashMat.uniforms.uProgress.value = p * 1.15;
        slashMat.uniforms.uOpacity.value = Math.sin(Math.min(1, p) * Math.PI) * 1.15;

        if (rig.slashDir === 'cyclone') {
          slashGroup.rotation.y += dt * 28;
          handNailPivot.rotation.set(0, slashGroup.rotation.y, 0);
        } else if (rig.slashDir === 'left') {
          handNailPivot.rotation.set(0, THREE.MathUtils.lerp(-1.8, 1.8, p), 0);
        } else if (rig.slashDir === 'right' || rig.slashDir === 'great' || rig.slashDir === 'dash_slash') {
          handNailPivot.rotation.set(0, THREE.MathUtils.lerp(1.8, -1.8, p), 0);
        } else if (rig.slashDir === 'up') {
          handNailPivot.rotation.set(THREE.MathUtils.lerp(0.5, -2.5, p), 0, 0);
        } else if (rig.slashDir === 'down') {
          handNailPivot.rotation.set(THREE.MathUtils.lerp(-0.4, 2.3, p), 0, 0);
        }

        if (rig.slashTimer <= 0) {
          slashMesh.visible = false;
          cycloneRingB.visible = false;
          handNailPivot.visible = false;
          sheathedNail.visible = true;
        }
      }

      // 5. Monarch Wings Unfurl
      if (rig.wingsTimer > 0) {
        rig.wingsTimer = Math.max(0, rig.wingsTimer - dt);
        const wp = 1 - rig.wingsTimer / 0.46;
        const spread = Math.sin(wp * Math.PI);
        const wingL = monarchWings.getObjectByName('wingL');
        const wingR = monarchWings.getObjectByName('wingR');
        if (wingL && wingR) {
          wingL.scale.setScalar(0.35 + spread * 0.95);
          wingR.scale.setScalar(0.35 + spread * 0.95);
          wingL.rotation.z = -0.35 + spread * 0.55;
          wingR.rotation.z = 0.35 - spread * 0.55;
        }
        wingMat.opacity = (1 - wp * 0.75) * 0.9;
        if (rig.wingsTimer <= 0) {
          monarchWings.visible = false;
        }
      }

      // 6. Focus Soul Spirals & Nail Art Charge Glow
      focusAura.visible = st.focusing;
      if (st.focusing) {
        focusAura.rotation.y = time * 4.5;
        for (let w = 1; w < focusAura.children.length; w++) {
          const wisp = focusAura.children[w];
          const a = (w / 6) * Math.PI * 2 + time * 6.0;
          const r = THREE.MathUtils.lerp(1.15, 0.2, st.focusProgress);
          wisp.position.set(Math.cos(a) * r, -0.5 + st.focusProgress * 0.75, Math.sin(a) * r);
        }
      }

      if (st.nailCharge > 0.15) {
        const ready = st.nailCharge >= 1;
        (chargeGlow.material as THREE.SpriteMaterial).opacity = ready
          ? 0.55 + Math.sin(time * 18) * 0.25
          : st.nailCharge * 0.35;
        chargeGlow.scale.setScalar(ready ? 2.3 + Math.sin(time * 18) * 0.25 : 1.4);
      } else {
        (chargeGlow.material as THREE.SpriteMaterial).opacity = 0;
      }
    },
  };

  return rig;
}
