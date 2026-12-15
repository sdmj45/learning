import * as THREE from 'three';

/** La mascotte Couyaya, construite avec des formes simples : aucun modèle à télécharger.
 *  `growth` (niveau de l'enfant) la fait grandir : œuf (0), caneton (1-2), béret (3), lunettes (4), écharpe (5), cape (7), couronne (8) ; sans niveau : version d'accueil. */
export function duckModel(growth?: number) {
  // Sans niveau (page d'accueil) : le canard d'origine, taille 1, béret et lunettes.
  const level = growth ?? 4;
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

  if (level <= 0) {
    const egg = new THREE.Group();
    const shell = add(egg, ball(0.8), 0xfff6e0, 0, -0.1, 0);
    shell.scale.set(0.85, 1.15, 0.85);
    for (const [x, y, z, r] of [[-0.3, 0.2, 0.6, 0.16], [0.25, -0.2, 0.68, 0.2], [0.05, 0.55, 0.5, 0.12]]) add(egg, ball(r), 0xffd36b, x, y, z);
    return { duck: egg, live: (t: number) => (egg.rotation.z = Math.sin(t * 6) * 0.06 * Math.max(0, Math.sin(t * 1.3))), dispose: () => paints.forEach((m) => m.dispose()) };
  }

  // Le canard.
  const duck = new THREE.Group();
  add(duck, ball(0.85), 0xffffff, 0, -0.25, 0).scale.set(1, 0.95, 0.85);
  const head = new THREE.Group();
  head.position.y = 0.85;
  duck.add(head);
  add(head, ball(0.72), 0xffffff, 0, 0, 0);
  add(head, ball(0.3), 0xffa51f, 0, -0.18, 0.68).scale.set(1.35, 0.5, 1.1);
  add(head, ball(0.22), 0xff7a1a, 0, -0.34, 0.62).scale.set(1.2, 0.4, 1);
  if (level >= 4) {
    for (const x of [-0.28, 0.28]) {
      add(head, new THREE.CylinderGeometry(0.22, 0.22, 0.08, 20), 0x1d3461, x, 0.14, 0.68).rotation.x = Math.PI / 2;
      add(head, ball(0.05), 0xffffff, x - 0.07, 0.22, 0.73);
    }
    add(head, new THREE.BoxGeometry(0.2, 0.06, 0.06), 0x1d3461, 0, 0.18, 0.7);
  } else {
    for (const x of [-0.26, 0.26]) {
      add(head, ball(0.09), 0x1d3461, x, 0.14, 0.66);
      add(head, ball(0.03), 0xffffff, x + 0.03, 0.18, 0.74);
    }
  }
  const beret = new THREE.Group();
  beret.position.set(-0.12, 0.66, 0);
  beret.rotation.z = 0.28;
  if (level >= 3 && level < 8) head.add(beret);
  add(beret, ball(0.55), 0xe63946, 0, 0, 0).scale.set(1.15, 0.38, 1.1);
  add(beret, new THREE.CylinderGeometry(0.04, 0.06, 0.2, 8), 0x1d3461, 0, 0.26, 0);
  if (level >= 8) {
    const crown = new THREE.Group();
    crown.position.set(0, 0.72, 0);
    head.add(crown);
    add(crown, new THREE.CylinderGeometry(0.34, 0.3, 0.2, 16), 0xffd23f, 0, 0, 0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      add(crown, new THREE.ConeGeometry(0.08, 0.26, 6), 0xffd23f, Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3);
    }
  }
  if (level >= 5) {
    const scarf = add(duck, new THREE.TorusGeometry(0.55, 0.12, 10, 24), 0xff5a5f, 0, 0.55, 0);
    scarf.rotation.x = Math.PI / 2;
    add(duck, new THREE.BoxGeometry(0.2, 0.5, 0.08), 0xff5a5f, 0.35, 0.3, 0.55);
  }
  if (level >= 7) {
    const cape = add(duck, new THREE.CylinderGeometry(0.5, 1.05, 1.25, 18, 1, true, Math.PI * 0.5, Math.PI), 0x1d3461, 0, -0.2, -0.45);
    (cape.material as THREE.MeshPhongMaterial).side = THREE.DoubleSide;
  }
  // Le cœur et les deux ailes qui le tiennent.
  const heart = new THREE.Group();
  heart.position.set(0, -0.28, 0.82);
  if (level >= 2) duck.add(heart);
  for (const x of [-0.14, 0.14]) add(heart, ball(0.22), 0x1fbfa8, x, 0.08, 0).scale.z = 0.55;
  add(heart, new THREE.ConeGeometry(0.34, 0.42, 4), 0x1fbfa8, 0, -0.14, 0).rotation.set(Math.PI, Math.PI / 4, 0);
  add(heart, new THREE.TorusGeometry(0.1, 0.035, 8, 20), 0xffffff, 0, 0.02, 0.16);
  const wings = [-1, 1].map((side) => {
    const wing = add(level >= 2 ? duck : new THREE.Group(), ball(0.3), 0xf4f8ff, side * 0.55, -0.22, 0.62);
    wing.scale.set(1, 0.65, 0.6);
    wing.rotation.z = side * 0.5;
    return wing;
  });
  for (const x of [-0.35, 0.35]) add(duck, ball(0.22), 0xffa51f, x, -1, 0.35).scale.set(1.1, 0.4, 1.4);

  if (growth !== undefined) {
    duck.scale.setScalar(0.62 + 0.038 * Math.min(level, 10));
    if (level <= 2) head.scale.setScalar(1.18);
  }

  /** Battement d'ailes et petit mouvement de tête. */
  const live = (s: number) => {
    head.rotation.z = Math.sin(s * 1.4) * 0.1;
    wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * (0.5 + Math.max(0, Math.sin(s * 5)) * 0.25)));
  };
  return { duck, live, dispose: () => paints.forEach((m) => m.dispose()) };
}
