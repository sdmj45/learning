import * as THREE from 'three';
import { duckModel } from './duckModel';

/** Île à placer : position voulue sur la carte, en fraction de la largeur et de la hauteur. */
export interface Spot {
  id: string;
  x: number;
  y: number;
  locked?: boolean;
  complete?: boolean;
}
export interface Placed {
  id: string;
  x: number;
  y: number;
}

/** Décalage (en fraction de la largeur) entre le haut de la zone tactile et le centre de l'herbe. */
const LIFT = 0.03;

const materials = new Map<string, THREE.MeshLambertMaterial>();
const paint = (color: number, grey = false) => {
  const c = new THREE.Color(color);
  if (grey) {
    const l = 0.35 * c.r + 0.5 * c.g + 0.15 * c.b;
    c.setRGB(l, l, l);
  }
  const key = c.getHexString();
  let m = materials.get(key);
  if (!m) materials.set(key, (m = new THREE.MeshLambertMaterial({ color: c, flatShading: true })));
  return m;
};

type Add = (geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => THREE.Mesh;

const tree = (add: Add, x: number, z: number, s: number) => {
  add(new THREE.CylinderGeometry(0.05 * s, 0.07 * s, 0.25 * s, 6), 0x9a6335, x, 0.12 * s, z);
  add(new THREE.ConeGeometry(0.24 * s, 0.4 * s, 7), 0x3fae55, x, 0.42 * s, z);
  add(new THREE.ConeGeometry(0.18 * s, 0.32 * s, 7), 0x55c866, x, 0.62 * s, z);
};

/** Un monument par matière, posé à l'arrière de l'île pour laisser la place à l'icône. */
const LANDMARKS: Record<string, (add: Add) => void> = {
  math: (add) => {
    add(new THREE.ConeGeometry(0.38, 0.55, 4), 0xffc93c, -0.35, 0.28, -0.25).rotation.y = 0.6;
    add(new THREE.BoxGeometry(0.28, 0.28, 0.28), 0xff6b6b, 0.42, 0.14, -0.3).rotation.y = 0.5;
    add(new THREE.BoxGeometry(0.18, 0.18, 0.18), 0x4dabf7, 0.42, 0.37, -0.3);
  },
  french: (add) => {
    add(new THREE.BoxGeometry(0.42, 0.55, 0.06), 0xfff8e1, -0.22, 0.34, -0.3).rotation.y = 0.45;
    add(new THREE.BoxGeometry(0.42, 0.55, 0.06), 0xfff8e1, 0.16, 0.34, -0.3).rotation.y = -0.45;
    add(new THREE.BoxGeometry(0.1, 0.6, 0.1), 0xe8590c, -0.03, 0.33, -0.4);
  },
  geography: (add) => {
    add(new THREE.CylinderGeometry(0.06, 0.16, 0.2, 8), 0x9a6335, -0.25, 0.1, -0.25);
    add(new THREE.IcosahedronGeometry(0.33, 1), 0x339af0, -0.25, 0.5, -0.25);
    add(new THREE.TorusGeometry(0.4, 0.03, 6, 24), 0xffd43b, -0.25, 0.5, -0.25).rotation.x = 1.2;
    tree(add, 0.5, -0.2, 0.8);
  },
  emc: (add) => {
    add(new THREE.CylinderGeometry(0.06, 0.1, 0.7, 8), 0xd9b26f, 0, 0.35, -0.35);
    add(new THREE.BoxGeometry(0.9, 0.06, 0.06), 0xd9b26f, 0, 0.7, -0.35);
    for (const x of [-0.42, 0.42]) add(new THREE.CylinderGeometry(0.18, 0.1, 0.08, 10), 0xffd43b, x, 0.48, -0.35);
  },
  english: (add) => {
    add(new THREE.BoxGeometry(0.34, 0.75, 0.34), 0xe9c46a, -0.3, 0.37, -0.3);
    add(new THREE.ConeGeometry(0.3, 0.34, 4), 0xc92a2a, -0.3, 0.92, -0.3).rotation.y = Math.PI / 4;
    add(new THREE.CylinderGeometry(0.11, 0.11, 0.03, 16), 0xffffff, -0.3, 0.6, -0.12).rotation.x = Math.PI / 2;
    tree(add, 0.45, -0.25, 0.9);
  },
  science: (add) => {
    add(new THREE.CylinderGeometry(0.08, 0.32, 0.45, 10), 0x63e6be, -0.3, 0.23, -0.25);
    add(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 10), 0xdff6ff, -0.3, 0.57, -0.25);
    add(new THREE.IcosahedronGeometry(0.09, 1), 0xb197fc, -0.22, 0.85, -0.25);
    add(new THREE.IcosahedronGeometry(0.06, 1), 0xff8787, -0.4, 1.02, -0.25);
    tree(add, 0.45, -0.25, 0.85);
  },
  history: (add) => {
    add(new THREE.BoxGeometry(0.62, 0.42, 0.3), 0xced4da, 0, 0.21, -0.35);
    for (const x of [-0.42, 0.42]) {
      add(new THREE.CylinderGeometry(0.17, 0.17, 0.68, 9), 0xdee2e6, x, 0.34, -0.35);
      add(new THREE.ConeGeometry(0.23, 0.34, 9), 0x7048e8, x, 0.85, -0.35);
    }
    add(new THREE.BoxGeometry(0.18, 0.24, 0.04), 0x8b5a2b, 0, 0.12, -0.19);
  },
  chest: (add) => {
    add(new THREE.BoxGeometry(0.8, 0.36, 0.5), 0xa0522d, 0, 0.18, 0);
    const lid = add(new THREE.CylinderGeometry(0.25, 0.25, 0.8, 10, 1, false, 0, Math.PI), 0xb8632f, 0, 0.36, 0);
    lid.rotation.z = Math.PI / 2;
    for (const x of [-0.28, 0.28]) add(new THREE.BoxGeometry(0.08, 0.38, 0.52), 0xffd43b, x, 0.19, 0);
    add(new THREE.BoxGeometry(0.14, 0.16, 0.06), 0xfff3bf, 0, 0.32, 0.27);
    tree(add, -0.7, -0.2, 0.7);
    tree(add, 0.7, -0.25, 0.85);
  }
};

function island(spot: Spot): THREE.Group {
  const group = new THREE.Group();
  const grey = !!spot.locked;
  const add: Add = (geometry, color, x, y, z) => {
    const mesh = new THREE.Mesh(geometry, paint(color, grey));
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(1, 0.94, 0.22, 11), spot.complete ? 0xffd43b : 0x7bd857, 0, -0.11, 0);
  add(new THREE.CylinderGeometry(0.94, 0.72, 0.26, 11), 0xa56f46, 0, -0.35, 0);
  add(new THREE.ConeGeometry(0.72, 0.8, 9), 0x7a5036, 0, -0.87, 0).rotation.x = Math.PI;
  add(new THREE.DodecahedronGeometry(0.12), 0xadb5bd, 0.72, 0.06, 0.2);
  add(new THREE.DodecahedronGeometry(0.08), 0xced4da, -0.75, 0.04, 0.25);
  LANDMARKS[spot.id]?.(add);
  return group;
}

function cloud(): THREE.Group {
  const group = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x8fb8e8, emissiveIntensity: 0.35, flatShading: true });
  for (const [x, y, r] of [[-0.8, 0, 0.55], [0, 0.25, 0.8], [0.85, 0, 0.6], [0.2, -0.1, 0.6]]) {
    const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), white);
    puff.position.set(x, y, 0);
    group.add(puff);
  }
  return group;
}

/**
 * Monde 3D de la page d'accueil. `onPlace` donne à chaque image la position écran des îles
 * (pour y coller les liens), `onSlow` signale un appareil trop lent.
 */
export function createWorld(canvas: HTMLCanvasElement, spots: Spot[], onPlace: (placed: Placed[]) => void, onSlow: () => void) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b8f5a, 2));
  const sun = new THREE.DirectionalLight(0xfff1cc, 1.8);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 7, 18);
  camera.lookAt(0, 0, 0);
  const root = new THREE.Group();
  scene.add(root);

  const all = [...spots, { id: 'chest', x: 0.5, y: 0.87 }];
  const islands = all.map((spot, i) => {
    const group = island(spot);
    root.add(group);
    return { spot, group, base: 0, phase: i * 1.3 };
  });
  const clouds = [0, 1, 2, 3, 4].map((i) => {
    const c = cloud();
    c.position.set(-12 + i * 6, [3.5, -1, 1.8, -3.5, 0.5][i], -7 - (i % 3) * 2);
    c.scale.setScalar(0.7 + (i % 3) * 0.25);
    scene.add(c);
    return c;
  });

  /** Le guide vole d'île en île ; un appui sur une île l'y envoie. */
  const guide = duckModel();
  root.add(guide.duck);
  const open = islands.filter((i) => !i.spot.locked && i.spot.id !== 'chest');
  let from = islands[islands.length - 1];
  let to = from;
  let left = 0;
  let flight = 1.2;
  const send = (target: (typeof islands)[number], now: number) => {
    from = to;
    to = target;
    left = now;
  };
  const perch = (it: (typeof islands)[number], out: THREE.Vector3) =>
    out.copy(it.group.position).add(new THREE.Vector3(0.62, 0.42, 0.55).multiplyScalar(it.group.scale.x));
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  /** Passage d'une île : la vue s'approche avant d'ouvrir la matière. */
  let zoomFrom = 0;
  let zoomed: (typeof islands)[number] | undefined;
  const home = new THREE.Vector3(0, 7, 18);

  let width = 1;
  let height = 1;
  const ray = new THREE.Raycaster();
  const point = new THREE.Vector3();
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    islands.forEach(({ spot, group }, i) => {
      // Des profondeurs différentes donnent du relief quand on tourne la vue.
      const depth = spot.id === 'chest' ? 1.5 : [0.8, -1.2, -1.2, 0.6, 0.6, -0.4, -0.4][i % 7];
      const py = spot.y * height + LIFT * width;
      ray.setFromCamera(new THREE.Vector2(spot.x * 2 - 1, 1 - (py / height) * 2), camera);
      ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 0, 1), -depth), group.position);
      const across = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.distanceTo(group.position) * camera.aspect;
      group.scale.setScalar(across * (spot.id === 'chest' ? 0.075 : 0.105));
      islands[i].base = group.position.y;
    });
  }

  let angle = 0;
  let wanted = 0;
  let frame = 0;
  let last = 0;
  let seen = true;
  /** Mesure de fluidité : après une seconde de mise en route, deux secondes d'observation. */
  let started = 0;
  let frames = 0;
  let judged = false;

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (!seen || document.hidden) {
      started = 0;
      return;
    }
    if (!judged) {
      started ||= now;
      if (now - started > 1000) frames++;
      if (now - started > 3000) {
        judged = true;
        if (frames < 40) return onSlow();
      }
    }
    // 30 images par seconde suffisent et ménagent la batterie.
    if (now - last < 30) return;
    last = now;
    const s = now / 1000;
    // La vue revient doucement de face.
    wanted *= 0.98;
    angle += (wanted - angle) * 0.15;
    root.rotation.y = zoomed ? angle : angle + Math.sin(s * 0.25) * 0.04;
    for (const it of islands) {
      it.group.position.y = it.base + (it.spot.locked ? 0 : Math.sin(s * 1.3 + it.phase) * 0.14);
      it.group.rotation.y = Math.sin(s * 0.4 + it.phase) * 0.12;
    }
    if (!zoomed && open.length && s - left > 5) send(open[(open.indexOf(to) + 1) % open.length], s);
    const k = Math.min(1, (s - left) / flight);
    const ease = k * k * (3 - 2 * k);
    guide.duck.position.lerpVectors(perch(from, a), perch(to, b), ease);
    guide.duck.position.y += Math.sin(k * Math.PI) * 1.6 + Math.sin(s * 3) * 0.05;
    guide.duck.scale.setScalar(to.group.scale.x * 0.34);
    guide.duck.rotation.y = k < 1 ? Math.sign(b.x - a.x) * 0.8 : -0.35 + Math.sin(s) * 0.25;
    guide.live(k < 1 ? s * 3 : s);
    if (zoomed) {
      const z = Math.min(1, (s - zoomFrom) / 0.6);
      zoomed.group.getWorldPosition(point);
      camera.position.lerpVectors(home, point.clone().add(new THREE.Vector3(0, 2.4, 7)), z * z);
      zoomed.group.position.y += Math.sin(z * Math.PI * 2) * 0.25 * (1 - z);
    }
    clouds.forEach((c, i) => {
      c.position.x += 0.006 + i * 0.0015;
      if (c.position.x > 15) c.position.x = -15;
    });
    renderer.render(scene, camera);
    onPlace(
      islands.map((it) => {
        it.group.getWorldPosition(point).project(camera);
        return { id: it.spot.id, x: (point.x + 1) / 2, y: (1 - point.y) / 2 - (LIFT * width) / height };
      })
    );
  }

  const size = new ResizeObserver(resize);
  size.observe(canvas);
  const view = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting));
  view.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);

  return {
    /** Envoie le guide sur l'île et avance la caméra vers elle. */
    fly(id: string) {
      const target = islands.find((i) => i.spot.id === id);
      if (!target) return;
      const now = performance.now() / 1000;
      flight = 0.55;
      send(target, now);
      zoomed = target;
      zoomFrom = now;
    },
    /** Tourne la vue, sans jamais passer derrière les îles. */
    turn(delta: number) {
      wanted = Math.max(-0.3, Math.min(0.3, wanted + delta));
    },
    dispose() {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      scene.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      materials.forEach((m) => m.dispose());
      materials.clear();
      guide.dispose();
      renderer.dispose();
    }
  };
}
