import * as THREE from 'three';

let cachedToonRamp: THREE.DataTexture | null = null;
let cachedStoneTex: THREE.CanvasTexture | null = null;
let cachedStoneBump: THREE.CanvasTexture | null = null;
let cachedCloakTex: THREE.CanvasTexture | null = null;
let cachedGlowTex: THREE.CanvasTexture | null = null;
let cachedSpiralTex: THREE.CanvasTexture | null = null;

/**
 * 4-step soft painterly gradient map for authentic Hollow Knight cel-shaded look
 */
export function getPainterlyRamp(): THREE.DataTexture {
  if (cachedToonRamp) return cachedToonRamp;
  const data = new Uint8Array([
    38, 42, 56, 255,
    102, 110, 130, 255,
    188, 196, 212, 255,
    252, 253, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  cachedToonRamp = tex;
  return tex;
}

/**
 * Procedural Hallownest carved stone texture + bump map
 */
export function getStoneTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  if (cachedStoneTex && cachedStoneBump) {
    return { map: cachedStoneTex, bumpMap: cachedStoneBump };
  }

  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#6f798c';
  ctx.fillRect(0, 0, size, size);

  // Subtle stone masonry blocks & painterly mottling
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const r = 8 + Math.random() * 44;
    const shade = 90 + Math.floor(Math.random() * 55);
    ctx.fillStyle = `rgba(${shade}, ${shade + 8}, ${shade + 22}, 0.12)`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Carved stone seams & ancient bug spiral motifs
  ctx.strokeStyle = 'rgba(20, 25, 36, 0.42)';
  ctx.lineWidth = 3;
  for (let row = 0; row < 4; row++) {
    const y = row * 128;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();

    const offset = (row % 2) * 128;
    for (let col = 0; col < 2; col++) {
      const x = (col * 256 + offset) % size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + 128);
      ctx.stroke();
    }
  }

  // Subtle cracks
  ctx.strokeStyle = 'rgba(15, 18, 28, 0.35)';
  ctx.lineWidth = 1.5;
  for (let c = 0; c < 18; c++) {
    let cx = Math.random() * size;
    let cy = Math.random() * size;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    for (let s = 0; s < 5; s++) {
      cx += (Math.random() - 0.5) * 36;
      cy += (Math.random() - 0.5) * 36;
      ctx.lineTo(cx, cy);
    }
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;

  const bump = new THREE.CanvasTexture(canvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;

  cachedStoneTex = map;
  cachedStoneBump = bump;
  return { map, bumpMap: bump };
}

/**
 * Painterly vertical brushstroke texture for Mothwing / Grimm / Moth cloaks
 */
export function getCloakTexture(): THREE.CanvasTexture {
  if (cachedCloakTex) return cachedCloakTex;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.75, '#d5dce8');
  grad.addColorStop(1, '#8c96ab');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Vertical pleat lines
  for (let i = 0; i < 36; i++) {
    const x = (i / 36) * 256 + (Math.random() - 0.5) * 4;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(20,26,38,0.28)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2 + Math.random() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (Math.random() - 0.5) * 8, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  cachedCloakTex = tex;
  return tex;
}

/**
 * Pure Nail etched spiral pattern texture
 */
export function getPureNailTexture(): THREE.CanvasTexture {
  if (cachedSpiralTex) return cachedSpiralTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0, '#9aa5b8');
  grad.addColorStop(0.46, '#eef4ff');
  grad.addColorStop(0.54, '#ffffff');
  grad.addColorStop(1, '#8d98ab');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 512);

  // Central fuller & ancient Hallownest swirls
  ctx.strokeStyle = 'rgba(42, 52, 72, 0.55)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(64, 30);
  ctx.lineTo(64, 480);
  ctx.stroke();

  ctx.lineWidth = 2.2;
  for (let y = 70; y < 440; y += 56) {
    ctx.beginPath();
    ctx.arc(64, y, 16, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(64, y + 28, 14, Math.PI * 0.5, Math.PI * 2);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  cachedSpiralTex = tex;
  return tex;
}

/**
 * Soft radial glow sprite texture for Lumafly lamps, Soul orbs, Infection & Eyes
 */
export function getGlowTexture(): THREE.CanvasTexture {
  if (cachedGlowTex) return cachedGlowTex;
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.65)');
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.16)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);

  const tex = new THREE.CanvasTexture(canvas);
  cachedGlowTex = tex;
  return tex;
}

/**
 * Creates a stylized Hollow Knight cel/toon material
 */
export function createToonMaterial(
  color: THREE.ColorRepresentation,
  options?: {
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    map?: THREE.Texture;
    side?: THREE.Side;
    transparent?: boolean;
    opacity?: number;
  }
): THREE.MeshToonMaterial {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getPainterlyRamp(),
    emissive: options?.emissive ?? 0x000000,
    emissiveIntensity: options?.emissiveIntensity ?? 0,
    map: options?.map ?? null,
    side: options?.side ?? THREE.FrontSide,
    transparent: options?.transparent ?? false,
    opacity: options?.opacity ?? 1,
  });
}

/**
 * Adds a crisp dark charcoal inverted-hull outline mesh so 3D characters read like Team Cherry hand-drawn art
 */
export function addInkOutline(
  mesh: THREE.Mesh,
  thickness = 0.028,
  outlineColor: THREE.ColorRepresentation = 0x06080e
): THREE.Mesh {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: outlineColor,
    side: THREE.BackSide,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.multiplyScalar(1 + thickness);
  outline.name = 'ink_outline';
  mesh.add(outline);
  return outline;
}

/**
 * Custom GLSL ShaderMaterial for sweeping Hollow Knight Nail Slash Crescents
 */
export function createSlashArcMaterial(
  colorHex: THREE.ColorRepresentation = 0xf5f9ff,
  coreHex: THREE.ColorRepresentation = 0xffffff
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uProgress: { value: 0 },
      uColor: { value: new THREE.Color(colorHex) },
      uCore: { value: new THREE.Color(coreHex) },
      uOpacity: { value: 1.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uProgress;
      uniform vec3 uColor;
      uniform vec3 uCore;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // vUv.x along arc (0..1), vUv.y radial (0 inner .. 1 outer blade edge)
        float head = smoothstep(uProgress + 0.18, uProgress - 0.05, vUv.x);
        float tail = smoothstep(max(0.0, uProgress - 0.88), uProgress + 0.05, vUv.x);
        float arcMask = head * tail;

        // Sharp outer crescent rim, soft inner feather
        float radialOuter = smoothstep(1.0, 0.86, vUv.y);
        float radialInner = smoothstep(0.08, 0.62, vUv.y);
        float crescent = radialOuter * radialInner;

        // Taper tips at start and end of arc
        float tipTaper = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159265);
        float alpha = arcMask * crescent * pow(tipTaper, 0.55) * uOpacity;

        if (alpha < 0.01) discard;
        vec3 col = mix(uColor, uCore, smoothstep(0.55, 0.92, vUv.y));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Fresnel rim-glowing translucent membrane material for Uumuu & Ooma Jellyfish
 */
export function createJellyMembraneMaterial(
  rimColor: THREE.ColorRepresentation = 0xb8ffff,
  innerColor: THREE.ColorRepresentation = 0x267582
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uTime: { value: 0 },
      uShielded: { value: 1.0 },
      uRimColor: { value: new THREE.Color(rimColor) },
      uInnerColor: { value: new THREE.Color(innerColor) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec3 pos = position;
        // Organic jellyfish bell pulse
        float pulse = sin(uTime * 3.2 - pos.y * 2.2) * 0.055;
        pos.xz *= (1.0 + pulse);
        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uShielded;
      uniform vec3 uRimColor;
      uniform vec3 uInnerColor;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;

      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.1);
        float crackle = sin(vUv.x * 28.0 + uTime * 9.0) * cos(vUv.y * 24.0 - uTime * 7.0);
        float spark = smoothstep(0.82, 0.98, crackle) * uShielded;

        vec3 col = mix(uInnerColor, uRimColor, fresnel * 0.9 + spark);
        float alpha = mix(0.24, 0.88, fresnel) * mix(0.28, 1.0, uShielded) + spark * 0.4;
        gl_FragColor = vec4(col, clamp(alpha, 0.08, 0.95));
      }
    `,
  });
}
