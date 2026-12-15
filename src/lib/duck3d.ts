import * as THREE from 'three';
import { duckModel } from './duckModel';

/** La mascotte Couyaya en 3D, construite avec des formes simples : aucun modèle à télécharger. */
export function createDuck(canvas: HTMLCanvasElement, onSlow: () => void, level?: number) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, failIfMajorPerformanceCaveat: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8aa6c8, 2.1));
  const sun = new THREE.DirectionalLight(0xfff1cc, 1.6);
  sun.position.set(3, 6, 5);
  scene.add(sun);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 1.9, 10.4);
  camera.lookAt(0, 0.2, 0);

  const paints = new Map<number, THREE.MeshPhongMaterial>();
  const paint = (color: number) => {
    let m = paints.get(color);
    if (!m) paints.set(color, (m = new THREE.MeshPhongMaterial({ color, shininess: 45, specular: 0x333333 })));
    return m;
  };
  const add = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, color: number, x: number, y: number, z: number) => {
    const mesh = new THREE.Mesh(geometry, paint(color));
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };
  const ball = (r: number) => new THREE.SphereGeometry(r, 24, 18);

  // L'île.
  const isle = new THREE.Group();
  scene.add(isle);
  add(isle, new THREE.CylinderGeometry(1.9, 1.75, 0.3, 14), 0x7bd857, 0, -1.15, 0);
  add(isle, new THREE.CylinderGeometry(1.75, 1.3, 0.3, 14), 0xa56f46, 0, -1.45, 0);
  add(isle, new THREE.ConeGeometry(1.3, 1, 11), 0x7a5036, 0, -2.1, 0).rotation.x = Math.PI;
  const flowers = [0xff6f91, 0xffd23f, 0xffffff, 0xb77cf0, 0xff9f1c, 0x4dabf7];
  flowers.forEach((color, i) => {
    const a = (i / flowers.length) * Math.PI * 2 + 0.4;
    add(isle, ball(0.1), color, Math.cos(a) * 1.55, -0.92, Math.sin(a) * 1.55);
  });

  const model = duckModel(level);
  const { duck } = model;
  scene.add(duck);

  // Étoiles et ballons qui tournent autour.
  const star = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? 0.11 : 0.26;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else star.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const starShape = new THREE.ExtrudeGeometry(star, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  const orbit = [0xffd43b, 0xff6b6b, 0xffd43b, 0x4dabf7, 0xffd43b, 0xb197fc].map((color, i) => {
    const thing = new THREE.Group();
    if (i % 2) {
      add(thing, ball(0.24), color, 0, 0, 0).scale.y = 1.2;
      add(thing, new THREE.CylinderGeometry(0.008, 0.008, 0.45, 4), 0x8899aa, 0, -0.5, 0);
    } else add(thing, starShape, color, 0, 0, 0);
    scene.add(thing);
    return thing;
  });

  let jumped = -10;
  let frame = 0;
  let last = 0;
  let seen = true;
  let started = 0;
  let frames = 0;
  let judged = false;

  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    if (!seen || document.hidden) return void (started = 0);
    if (!judged) {
      started ||= now;
      if (now - started > 1000) frames++;
      if (now - started > 3000) {
        judged = true;
        if (frames < 40) return onSlow();
      }
    }
    if (now - last < 30) return;
    last = now;
    const s = now / 1000;
    // Saut avec un tour complet quand on le touche.
    const j = Math.min(1, s - jumped);
    duck.position.y = Math.sin(s * 2) * 0.08 + (j < 1 ? Math.sin(j * Math.PI) * 1.1 : 0);
    duck.rotation.y = Math.sin(s * 0.8) * 0.3 + (j < 1 ? j * Math.PI * 2 : 0);
    model.live(s);
    isle.rotation.y = s * 0.15;
    orbit.forEach((o, i) => {
      const a = s * 0.55 + (i / orbit.length) * Math.PI * 2;
      o.position.set(Math.cos(a) * 3.1, 0.4 + Math.sin(a * 2 + i) * 0.7, Math.sin(a) * 1.6);
      o.rotation.y = i % 2 ? 0 : s * 2 + i;
    });
    renderer.render(scene, camera);
  }

  function resize() {
    const width = canvas.clientWidth || 1;
    const height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }
  const size = new ResizeObserver(resize);
  size.observe(canvas);
  const view = new IntersectionObserver(([entry]) => (seen = entry.isIntersecting));
  view.observe(canvas);
  resize();
  frame = requestAnimationFrame(draw);

  return {
    jump() {
      jumped = performance.now() / 1000;
    },
    dispose() {
      cancelAnimationFrame(frame);
      size.disconnect();
      view.disconnect();
      scene.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      paints.forEach((m) => m.dispose());
      model.dispose();
      renderer.dispose();
    }
  };
}
