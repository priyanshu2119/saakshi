/**
 * PENDULUM engine — SAAKSHI (Vite + React).
 *
 * Renders a glossy rounded 3-D tile hanging on a cord from above the top edge
 * of the viewport. Fires `onFrame(topX, bottomX, angle)` every frame with the
 * exact 2-D screen percentages where the cord crosses y=0% and y=100%, so the
 * HTML text layers behind the transparent canvas can clip along the cord line.
 */
import * as THREE from 'three';

export interface PendulumQuestion {
  text: string;
  link?: string;
}

export interface PendulumColors {
  bg?: string;
  bg2?: string;
  ink?: string;
  paper?: string;
  tile?: string;
}

export interface PendulumOptions {
  questions?:        Array<PendulumQuestion | string>;
  answer?:           string;
  answerLink?:       string;
  colors?:           PendulumColors;
  speed?:            number;
  tileScale?:        number;
  letters?:          string;
  logo?:             string;
  /** Called every animation frame with cord x-intercepts (0–100%) at y=0% and y=100%, plus angle */
  onFrame?:          (topXPct: number, bottomXPct: number, angle: number) => void;
  /** Called at the rightmost peak (when Question layer is hidden) to advance to next question */
  onQuestionChange?: (idx: number) => void;
}

export interface Pendulum {
  update(opts: Partial<PendulumOptions>): void;
  destroy(): void;
}

/* ─── defaults ────────────────────────────────────────────────────────────── */
export const SAAKSHI_QUESTIONS: PendulumQuestion[] = [
  { text: "CAN'T READ HINDI?",   link: '#what-we-do' },
  { text: 'NEED CONSENT PROOF?', link: '#process' },
  { text: 'NO INTERNET HERE?',   link: '#what-we-do' },
  { text: 'NEED A CERTIFICATE?', link: '#who-we-are' },
];

const DEFAULTS: Required<Omit<PendulumOptions, 'onFrame' | 'onQuestionChange'>> = {
  questions:  SAAKSHI_QUESTIONS,
  answer:     'SAAKSHI HANDLES IT.',
  answerLink: '#process',
  colors: {
    bg:    '#f7f4ee',
    bg2:   '#b4432c',
    ink:   '#1f1b16',
    paper: '#fdfbf7',
    tile:  '#1f1b16',
  },
  speed:     1,
  tileScale: 1,
  letters:   'स',
  logo:      '',
};

/* ─── helpers ─────────────────────────────────────────────────────────────── */
function hex(c: string): THREE.Color { return new THREE.Color(c); }
function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/* ─── rounded-square 3D shape ─────────────────────────────────────────────── */
function makeRoundedRectShape(size: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h * 0.45);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

/* ─── emblem decal texture (transparent background) ───────────────────────── */
function makeEmblemTex(
  letters: string,
  logo: string,
  accentHex: string,
  fgHex: string,
): THREE.CanvasTexture {
  const SZ = 512;
  const cv = document.createElement('canvas');
  cv.width = cv.height = SZ;
  const ctx = cv.getContext('2d')!;

  ctx.clearRect(0, 0, SZ, SZ);

  /* subtle terracotta seal ring */
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(SZ / 2, SZ / 2, SZ * 0.29, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;

  if (logo) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const s = SZ * 0.48;
      ctx.drawImage(img, (SZ - s) / 2, (SZ - s) / 2, s, s);
      tex.needsUpdate = true;
    };
    img.src = logo;
  } else {
    ctx.fillStyle = fgHex;
    ctx.font = `700 ${SZ * 0.34}px 'Noto Sans Devanagari', 'Instrument Sans', system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letters || 'स', SZ / 2, SZ / 2 + SZ * 0.025);
  }

  return tex;
}

/* ─── main ────────────────────────────────────────────────────────────────── */
export function createPendulum(container: HTMLElement, userOpts: PendulumOptions = {}): Pendulum {
  let opts: Required<Omit<PendulumOptions, 'onFrame' | 'onQuestionChange'>> &
    Pick<PendulumOptions, 'onFrame' | 'onQuestionChange'> = {
    ...DEFAULTS,
    ...userOpts,
    colors: { ...DEFAULTS.colors, ...userOpts.colors },
  };

  /* ── renderer ───────────────────────────────────────────────────────────── */
  const W = container.clientWidth || window.innerWidth;
  const H = container.clientHeight || window.innerHeight;

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(W, H);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  container.appendChild(renderer.domElement);

  /* ── camera ─────────────────────────────────────────────────────────────── */
  // FOV 38° at z=7 → half-height at z=0 is 7 * tan(19°) ≈ 2.41
  const camera = new THREE.PerspectiveCamera(38, W / H, 0.1, 100);
  camera.position.set(0, 0, 7);

  const scene = new THREE.Scene();

  /* ── lights ─────────────────────────────────────────────────────────────── */
  scene.add(new THREE.AmbientLight(0xffffff, 0.85));
  const key = new THREE.DirectionalLight(0xfff8f0, 2.8);
  key.position.set(2.5, 5, 6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xddeeff, 0.9);
  fill.position.set(-4, -1, 3);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xffddcc, 1.3);
  rim.position.set(0, -4, -4);
  scene.add(rim);

  /* ── env map ────────────────────────────────────────────────────────────── */
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envSc = new THREE.Scene();
  envSc.background = new THREE.Color(0xfff4ee);
  scene.environment = pmrem.fromScene(envSc).texture;
  pmrem.dispose();

  /* ── glossy rounded 3-D tile ────────────────────────────────────────────── */
  const TS = 0.96 * opts.tileScale;
  const depth = 0.09;
  const bevel = 0.04;
  const shape = makeRoundedRectShape(TS, 0.2 * opts.tileScale);
  const tileGeo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 5,
    curveSegments: 16,
  });
  tileGeo.center();

  const tileMat = new THREE.MeshStandardMaterial({
    color: hex(opts.colors.tile!),
    roughness: 0.16,
    metalness: 0.12,
    envMapIntensity: 1.1,
  });
  const tileBody = new THREE.Mesh(tileGeo, tileMat);

  /* emblem planes on front and back */
  const emblemTex = makeEmblemTex(
    opts.letters,
    opts.logo,
    opts.colors.bg2!,
    opts.colors.paper!,
  );
  const emblemGeo = new THREE.PlaneGeometry(TS * 0.96, TS * 0.96);
  const emblemMat = new THREE.MeshBasicMaterial({
    map: emblemTex,
    transparent: true,
    depthWrite: false,
  });
  const frontEmblem = new THREE.Mesh(emblemGeo, emblemMat);
  frontEmblem.position.z = depth / 2 + bevel + 0.002;
  const backEmblem = new THREE.Mesh(emblemGeo, emblemMat);
  backEmblem.position.z = -(depth / 2 + bevel + 0.002);
  backEmblem.rotation.y = Math.PI;

  /* small metallic attachment loop at top of tile */
  const ringGeo = new THREE.TorusGeometry(0.065 * opts.tileScale, 0.014 * opts.tileScale, 10, 24);
  const ringMat = new THREE.MeshStandardMaterial({
    color: hex(opts.colors.ink!),
    roughness: 0.25,
    metalness: 0.6,
  });
  const ringMesh = new THREE.Mesh(ringGeo, ringMat);
  ringMesh.position.y = TS / 2 + bevel + 0.04;

  const tileGroup = new THREE.Group();
  tileGroup.add(tileBody, frontEmblem, backEmblem, ringMesh);

  /* ── pendulum geometry ──────────────────────────────────────────────────── */
  // Pivot sits above the top edge of the viewport (2.41) so the cord
  // extends cleanly off-screen, just like the Orbit Studio reference.
  const PIVOT_Y = 2.65;
  const CORD_LEN = 3.55;
  const ARM = CORD_LEN + TS * 0.5;

  const pivot = new THREE.Group();
  pivot.position.set(0, PIVOT_Y, 0);
  scene.add(pivot);

  const SEG = 24;
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= SEG; i++) {
    pts.push(new THREE.Vector3(0, -i * (CORD_LEN / SEG), 0));
  }
  const cordGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), SEG, 0.0085, 7, false);
  const cordMat = new THREE.MeshStandardMaterial({
    color: hex(opts.colors.ink!),
    roughness: 0.45,
    metalness: 0.1,
  });
  pivot.add(new THREE.Mesh(cordGeo, cordMat));

  tileGroup.position.set(0, -CORD_LEN - TS * 0.5 - bevel, 0);
  pivot.add(tileGroup);

  /* ── physics ────────────────────────────────────────────────────────────── */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GRAVITY = 8.4;
  const TARGET_AMP = 0.96; // ~55 deg steady swing so cord sweeps past both edges of text
  const E_TARGET = (GRAVITY / ARM) * (1 - Math.cos(TARGET_AMP));

  let angle = -0.94; // start on left so 100% of Question 0 is visible, swinging right
  let velocity = 0.2;
  let lastTime = performance.now();

  /* ── drag ───────────────────────────────────────────────────────────────── */
  let dragging = false;
  let dragAngle = 0;
  let dragPrevAngle = 0;
  let dragTime = performance.now();

  /* ── question cycling ───────────────────────────────────────────────────── */
  let qIdx = 0;
  let prevVel = velocity;

  function checkPeak(vel: number, ang: number) {
    // When velocity crosses from + to - while on the FAR RIGHT (ang > 0.7),
    // the Answer ("SAAKSHI HANDLES IT.") covers 100% of the headline and the
    // Question layer is completely off-screen — swap to the next question silently.
    if (prevVel > 0 && vel <= 0 && ang > 0.7) {
      qIdx++;
      opts.onQuestionChange?.(qIdx);
    }
    prevVel = vel;
  }

  /* ── pointer helpers ────────────────────────────────────────────────────── */
  function tileScreenXY(): { x: number; y: number } {
    const v = new THREE.Vector3();
    tileGroup.getWorldPosition(v);
    v.project(camera);
    const rect = container.getBoundingClientRect();
    return {
      x: ((v.x + 1) / 2) * rect.width + rect.left,
      y: ((-v.y + 1) / 2) * rect.height + rect.top,
    };
  }

  function pivotScreenXY(): { x: number; y: number } {
    const v = new THREE.Vector3(0, PIVOT_Y, 0).project(camera);
    const rect = container.getBoundingClientRect();
    return {
      x: ((v.x + 1) / 2) * rect.width + rect.left,
      y: ((-v.y + 1) / 2) * rect.height + rect.top,
    };
  }

  function pointerAngle(px: number, py: number): number {
    const pv = pivotScreenXY();
    return Math.atan2(px - pv.x, py - pv.y);
  }

  function onPointerDown(e: PointerEvent) {
    const tp = tileScreenXY();
    const dx = e.clientX - tp.x;
    const dy = e.clientY - tp.y;
    if (Math.sqrt(dx * dx + dy * dy) > 105) return;
    dragging = true;
    dragAngle = dragPrevAngle = pointerAngle(e.clientX, e.clientY);
    dragTime = performance.now();
    container.setPointerCapture(e.pointerId);
    container.style.cursor = 'grabbing';
  }

  function onPointerMove(e: PointerEvent) {
    if (!dragging) return;
    const a = pointerAngle(e.clientX, e.clientY);
    dragPrevAngle = dragAngle;
    dragAngle = a;
    dragTime = performance.now();
    angle = clamp(a, -1.35, 1.35);
    pivot.rotation.z = angle; // positive angle → swings to +X (right)
  }

  function onPointerUp(e: PointerEvent) {
    if (!dragging) return;
    dragging = false;
    container.releasePointerCapture(e.pointerId);
    container.style.cursor = '';
    const dt = clamp((performance.now() - dragTime) / 1000, 0.001, 0.08);
    velocity = clamp(((dragAngle - dragPrevAngle) / dt) * 0.55, -6, 6);
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', onPointerUp);
  container.addEventListener('pointercancel', onPointerUp);

  /* ── resize ─────────────────────────────────────────────────────────────── */
  const ro = new ResizeObserver(() => {
    const W2 = container.clientWidth;
    const H2 = container.clientHeight;
    if (W2 === 0 || H2 === 0) return;
    renderer.setSize(W2, H2);
    camera.aspect = W2 / H2;
    camera.updateProjectionMatrix();
  });
  ro.observe(container);

  /* ── animation loop ─────────────────────────────────────────────────────── */
  let raf = 0;
  let wobble = 0;

  function tick() {
    raf = requestAnimationFrame(tick);
    const now = performance.now();
    const rawDt = clamp((now - lastTime) / 1000, 0, 0.05);
    lastTime = now;
    const dt = rawDt * opts.speed;

    if (!dragging && !reduced) {
      const acc = -(GRAVITY / ARM) * Math.sin(angle);
      velocity += acc * dt;

      /* gentle escapement so swing sustains at TARGET_AMP forever,
         and damps smoothly if thrown harder by the user */
      const E = 0.5 * velocity * velocity + (GRAVITY / ARM) * (1 - Math.cos(angle));
      const energyErr = E_TARGET - E;
      if (Math.abs(velocity) > 0.02) {
        velocity += Math.sign(velocity) * clamp(energyErr * 0.35, -0.8, 0.8) * dt;
      }

      angle += velocity * dt;
      angle = clamp(angle, -1.45, 1.45);
      pivot.rotation.z = angle;
      checkPeak(velocity, angle);
    } else if (reduced) {
      pivot.rotation.z = 0;
    }

    /* subtle 3-D tilt as it swings */
    wobble += dt * 0.35;
    tileGroup.rotation.x = Math.sin(wobble) * 0.06;
    tileGroup.rotation.y = -angle * 0.14;

    /* project pivot & tile to 0–100% container coords and compute line intercepts */
    const pv = new THREE.Vector3(0, PIVOT_Y, 0).project(camera);
    const tv = new THREE.Vector3();
    tileGroup.getWorldPosition(tv);
    tv.project(camera);

    const px = ((pv.x + 1) / 2) * 100;
    const py = ((-pv.y + 1) / 2) * 100;
    const tx = ((tv.x + 1) / 2) * 100;
    const ty = ((-tv.y + 1) / 2) * 100;

    const dy = ty - py;
    let topX = px;
    let bottomX = tx;
    if (Math.abs(dy) > 1) {
      topX = px + ((tx - px) * (0 - py)) / dy;
      bottomX = px + ((tx - px) * (100 - py)) / dy;
    }

    opts.onFrame?.(topX, bottomX, angle);

    renderer.render(scene, camera);
  }

  tick();

  return {
    update(newOpts) {
      opts = { ...opts, ...newOpts, colors: { ...opts.colors, ...newOpts.colors } };
    },
    destroy() {
      cancelAnimationFrame(raf);
      ro.disconnect();
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', onPointerUp);
      container.removeEventListener('pointercancel', onPointerUp);
      renderer.dispose();
      renderer.domElement.parentNode?.removeChild(renderer.domElement);
    },
  };
}
