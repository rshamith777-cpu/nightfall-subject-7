import * as THREE from "three";
import type { WeaponId } from "./chapters";

export interface Model {
  group: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  legs: THREE.Object3D[];
  arms: THREE.Object3D[];
  wings: THREE.Object3D[];
  extra: Record<string, THREE.Object3D>;
}

function std(color: number, emissive = 0, ei = 1, rough = 0.6, metal = 0.2) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive, emissiveIntensity: ei });
  m.userData.base = emissive;
  m.userData.baseI = ei;
  return m;
}
function glow(color: number) {
  return new THREE.MeshBasicMaterial({ color, fog: false });
}
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}
function sc<T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T {
  o.scale.set(x, y, z);
  return o;
}
function eye(r: number, color: number, x: number, y: number, z: number) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), glow(color));
  m.position.set(x, y, z);
  return m;
}
function model(): Model {
  return { group: new THREE.Group(), mats: [], legs: [], arms: [], wings: [], extra: {} };
}

export function makeHound(): Model {
  const M = model();
  const body = std(0x1b1b24, 0x000000, 1, 0.5, 0.25);
  const spine = std(0x330000, 0xff1a1a, 1.4);
  M.mats.push(body);
  const g = M.group;
  g.add(sc(mesh(new THREE.SphereGeometry(0.5, 14, 10), body, 0, 0.82, 0), 0.62, 0.6, 1.35));
  const head = new THREE.Group();
  head.position.set(0, 0.98, 0.85);
  head.add(sc(mesh(new THREE.SphereGeometry(0.3, 12, 10), body), 0.9, 0.8, 1.2));
  head.add(mesh(new THREE.BoxGeometry(0.2, 0.15, 0.32), body, 0, -0.08, 0.3));
  head.add(eye(0.05, 0xff2020, -0.13, 0.06, 0.2));
  head.add(eye(0.05, 0xff2020, 0.13, 0.06, 0.2));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.07, 0.25, 6), body, s * 0.15, 0.28, -0.05);
    ear.rotation.z = -s * 0.25;
    head.add(ear);
  }
  g.add(head);
  M.extra.head = head;
  const legPos: [number, number][] = [
    [-0.24, 0.5],
    [0.24, 0.5],
    [-0.24, -0.5],
    [0.24, -0.5],
  ];
  for (const [x, z] of legPos) {
    const p = new THREE.Group();
    p.position.set(x, 0.8, z);
    p.add(mesh(new THREE.BoxGeometry(0.13, 0.75, 0.15), body, 0, -0.38, 0));
    p.add(mesh(new THREE.BoxGeometry(0.15, 0.08, 0.28), body, 0, -0.76, 0.06));
    g.add(p);
    M.legs.push(p);
  }
  const tail = mesh(new THREE.ConeGeometry(0.1, 0.8, 6), body, 0, 0.95, -0.95);
  tail.rotation.x = -1.2;
  g.add(tail);
  for (let i = 0; i < 5; i++) {
    const sp = mesh(new THREE.ConeGeometry(0.07, 0.3, 5), spine, 0, 1.28 - Math.abs(i - 2) * 0.03, -0.55 + i * 0.28);
    sp.rotation.x = -0.3;
    g.add(sp);
  }
  M.mats.push(spine);
  return M;
}

function wingGeo() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.2);
  s.lineTo(1.4, 0.15);
  s.lineTo(1.25, -0.05);
  s.lineTo(0.95, 0.0);
  s.lineTo(0.8, -0.25);
  s.lineTo(0.5, -0.12);
  s.lineTo(0.2, -0.3);
  s.lineTo(0, -0.2);
  const geo = new THREE.ShapeGeometry(s);
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function makeBat(): Model {
  const M = model();
  const body = std(0x201026, 0x110011, 1, 0.5, 0.1);
  const wing = std(0x2a1233, 0x330033, 1, 0.8, 0);
  wing.side = THREE.DoubleSide;
  M.mats.push(body, wing);
  const g = M.group;
  g.add(sc(mesh(new THREE.SphereGeometry(0.22, 10, 8), body), 1, 0.9, 1.5));
  g.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), body, 0, 0.05, 0.35));
  g.add(eye(0.035, 0xff3df0, -0.07, 0.1, 0.46));
  g.add(eye(0.035, 0xff3df0, 0.07, 0.1, 0.46));
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.04, 0.14, 4), body, s * 0.08, 0.2, 0.33);
    g.add(ear);
    const pivot = new THREE.Group();
    pivot.position.set(s * 0.12, 0.05, 0.05);
    const w = mesh(wingGeo(), wing);
    w.castShadow = false;
    w.scale.x = s;
    pivot.add(w);
    g.add(pivot);
    M.wings.push(pivot);
  }
  return M;
}

export function makeStalker(): Model {
  const M = model();
  const body = std(0x07070c, 0x0a0a1a, 1, 0.9, 0.1);
  M.mats.push(body);
  const g = M.group;
  const torso = mesh(new THREE.CylinderGeometry(0.2, 0.3, 1.4, 8), body, 0, 1.95, 0);
  g.add(torso);
  const head = mesh(new THREE.SphereGeometry(0.2, 10, 10), body, 0, 2.9, 0.05);
  head.scale.set(0.8, 1.5, 0.9);
  g.add(head);
  g.add(eye(0.05, 0xc8f4ff, -0.09, 2.95, 0.2));
  g.add(eye(0.05, 0xc8f4ff, 0.09, 2.95, 0.2));
  M.extra.head = head;
  for (const s of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(s * 0.14, 1.3, 0);
    leg.add(mesh(new THREE.BoxGeometry(0.1, 1.35, 0.1), body, 0, -0.65, 0));
    g.add(leg);
    M.legs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(s * 0.3, 2.5, 0);
    arm.add(mesh(new THREE.BoxGeometry(0.07, 1.6, 0.07), body, 0, -0.8, 0));
    for (let i = -1; i <= 1; i++) {
      const claw = mesh(new THREE.ConeGeometry(0.025, 0.4, 4), body, i * 0.05, -1.75, 0);
      claw.rotation.x = Math.PI;
      arm.add(claw);
    }
    arm.rotation.z = s * 0.12;
    g.add(arm);
    M.arms.push(arm);
  }
  // ragged cloak
  const cloakMat = std(0x050508, 0, 1, 1, 0);
  cloakMat.side = THREE.DoubleSide;
  const cloak = mesh(new THREE.ConeGeometry(0.45, 1.8, 7, 1, true), cloakMat, 0, 1.7, -0.08);
  M.mats.push(cloakMat);
  g.add(cloak);
  return M;
}

export function makeBrute(): Model {
  const M = model();
  const body = std(0x2b1612, 0x1a0500, 1, 0.8, 0.1);
  const vents = std(0x401000, 0xff6a10, 1.6);
  M.mats.push(body, vents);
  const g = M.group;
  g.add(sc(mesh(new THREE.SphereGeometry(1, 14, 12), body, 0, 2.1, 0), 1.15, 1.2, 0.95));
  g.add(sc(mesh(new THREE.SphereGeometry(0.9, 12, 10), body, 0, 1.55, 0.1), 1.0, 0.8, 0.9));
  const head = new THREE.Group();
  head.position.set(0, 3.15, 0.55);
  head.add(mesh(new THREE.SphereGeometry(0.42, 12, 10), body));
  head.add(mesh(new THREE.BoxGeometry(0.5, 0.2, 0.4), body, 0, -0.25, 0.25));
  head.add(eye(0.07, 0xffa020, -0.2, 0.05, 0.33));
  head.add(eye(0.07, 0xffa020, 0.2, 0.05, 0.33));
  for (const s of [-1, 1]) {
    const horn = mesh(new THREE.ConeGeometry(0.1, 0.8, 6), std(0xd8cdb5, 0, 1, 0.5, 0), s * 0.38, 0.35, -0.05);
    horn.rotation.z = -s * 0.7;
    head.add(horn);
  }
  g.add(head);
  M.extra.head = head;
  for (let i = 0; i < 5; i++) {
    const v = mesh(new THREE.SphereGeometry(0.17, 8, 8), vents, (i - 2) * 0.32, 2.5 + (i % 2) * 0.25, -0.85);
    g.add(v);
  }
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 1.25, 2.7, 0);
    arm.add(mesh(new THREE.CylinderGeometry(0.28, 0.35, 1.7, 8), body, 0, -0.85, 0));
    arm.add(mesh(new THREE.SphereGeometry(0.5, 10, 8), body, 0, -1.8, 0.1));
    g.add(arm);
    M.arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(s * 0.5, 1.2, 0);
    leg.add(mesh(new THREE.CylinderGeometry(0.32, 0.28, 1.25, 8), body, 0, -0.6, 0));
    leg.add(mesh(new THREE.BoxGeometry(0.55, 0.2, 0.8), body, 0, -1.2, 0.15));
    g.add(leg);
    M.legs.push(leg);
  }
  return M;
}

export function makeApex(): Model {
  const M = model();
  const body = std(0x14101c, 0x0a0014, 1, 0.45, 0.4);
  const core = std(0x300050, 0xb030ff, 2.2);
  const bone = std(0xcfc6e0, 0x120020, 1, 0.5, 0.1);
  M.mats.push(body, core);
  M.extra.core = new THREE.Object3D();
  const g = M.group;
  g.add(sc(mesh(new THREE.SphereGeometry(1, 20, 16), body, 0, 4.4, 0), 2.9, 2.3, 3.8));
  g.add(sc(mesh(new THREE.SphereGeometry(1, 16, 12), body, 0, 4.6, 3.6), 1.6, 1.4, 1.6));
  for (const s of [-1, 1]) {
    for (let r = 0; r < 4; r++) {
      g.add(eye(0.17, 0xe060ff, s * (0.6 + (r % 2) * 0.35), 5.1 + (r > 1 ? 0.35 : 0), 4.95));
    }
    const mand = mesh(new THREE.ConeGeometry(0.28, 2.2, 6), bone, s * 0.95, 3.9, 5.1);
    mand.rotation.x = Math.PI / 2 + 0.2;
    mand.rotation.z = s * 0.3;
    g.add(mand);
    const horn = mesh(new THREE.ConeGeometry(0.35, 3, 6), bone, s * 1.2, 6.4, 3.6);
    horn.rotation.z = -s * 0.5;
    horn.rotation.x = -0.4;
    g.add(horn);
  }
  const coreMesh = mesh(new THREE.SphereGeometry(0.9, 14, 12), core, 0, 6.5, -1.1);
  g.add(coreMesh);
  M.extra.core = coreMesh;
  for (let i = 0; i < 4; i++) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 2.2, 4.0, 2 - i * 1.5);
      const upper = mesh(new THREE.CylinderGeometry(0.28, 0.4, 3.6, 7), body, s * 1.6, 0.8, 0);
      upper.rotation.z = -s * 1.0;
      const lower = mesh(new THREE.CylinderGeometry(0.06, 0.28, 4.8, 7), bone, s * 4.2, -1.5, 0);
      lower.rotation.z = s * 0.2;
      pivot.add(upper, lower);
      pivot.rotation.y = s * (0.2 + i * 0.12) * (i < 2 ? -1 : 1) * 0.0;
      g.add(pivot);
      M.legs.push(pivot);
    }
  }
  return M;
}

export function makeNest(): Model {
  const M = model();
  const flesh = std(0x3a0a12, 0x200005, 1, 0.7, 0.1);
  const egg = std(0x601020, 0xff1030, 1.4, 0.3, 0);
  M.mats.push(egg);
  const g = M.group;
  const dome = mesh(new THREE.SphereGeometry(2.2, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), flesh);
  dome.scale.set(1, 0.45, 1);
  g.add(dome);
  const spots: [number, number, number, number][] = [
    [0, 0.9, 0, 0.9],
    [0.9, 0.55, 0.5, 0.6],
    [-0.9, 0.55, 0.4, 0.65],
    [0.2, 0.5, -1.0, 0.6],
    [-0.5, 0.5, -0.8, 0.5],
    [1.2, 0.4, -0.6, 0.45],
  ];
  for (const [x, y, z, r] of spots) {
    const e = mesh(new THREE.SphereGeometry(r, 12, 10), egg, x, y + r * 0.6, z);
    e.scale.y = 1.35;
    g.add(e);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    const t = mesh(new THREE.ConeGeometry(0.15, 1.1 + (i % 3) * 0.4, 5), flesh, Math.cos(a) * 2, 0.5, Math.sin(a) * 2);
    t.rotation.z = Math.cos(a) * 0.6;
    t.rotation.x = -Math.sin(a) * 0.6;
    g.add(t);
  }
  return M;
}

// ---------- first-person weapons ----------
export interface WeaponModel {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  glowMat: THREE.MeshBasicMaterial;
}

export function makeWeaponModel(id: WeaponId, color: number): WeaponModel {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x23262f, metalness: 0.85, roughness: 0.3, emissive: 0x0a0c12 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x101218, metalness: 0.6, roughness: 0.5, emissive: 0x050608 });
  const glowMat = new THREE.MeshBasicMaterial({ color });
  const box = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, y, z);
    g.add(b);
    return b;
  };
  const cyl = (r1: number, r2: number, len: number, m: THREE.Material, x: number, y: number, z: number) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, len, 12), m);
    c.rotation.x = Math.PI / 2;
    c.position.set(x, y, z);
    g.add(c);
    return c;
  };
  const muzzle = new THREE.Object3D();
  if (id === "pulse") {
    box(0.075, 0.09, 0.32, metal, 0, 0, 0);
    box(0.06, 0.14, 0.08, dark, 0, -0.1, 0.1).rotation.x = -0.25;
    cyl(0.02, 0.025, 0.2, dark, 0, 0.01, -0.25);
    box(0.012, 0.012, 0.26, glowMat, 0.039, 0.02, -0.02);
    box(0.012, 0.012, 0.26, glowMat, -0.039, 0.02, -0.02);
    box(0.05, 0.03, 0.05, glowMat, 0, 0.06, -0.08);
    muzzle.position.set(0, 0.01, -0.36);
  } else if (id === "arc") {
    box(0.08, 0.1, 0.55, metal, 0, 0, 0);
    box(0.07, 0.12, 0.2, dark, 0, -0.02, 0.35);
    box(0.06, 0.15, 0.08, dark, 0, -0.12, 0.08).rotation.x = -0.2;
    cyl(0.018, 0.022, 0.3, dark, 0.025, 0.02, -0.4);
    cyl(0.018, 0.022, 0.3, dark, -0.025, 0.02, -0.4);
    box(0.014, 0.014, 0.4, glowMat, 0.042, 0.035, -0.05);
    box(0.014, 0.014, 0.4, glowMat, -0.042, 0.035, -0.05);
    cyl(0.03, 0.03, 0.16, dark, 0, 0.09, -0.05);
    cyl(0.026, 0.026, 0.01, glowMat, 0, 0.09, -0.14);
    muzzle.position.set(0, 0.02, -0.56);
  } else if (id === "scorch") {
    box(0.13, 0.13, 0.45, metal, 0, 0, 0);
    cyl(0.055, 0.07, 0.35, dark, 0, 0.0, -0.38);
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.014, 8, 16), glowMat);
      t.position.set(0, 0, -0.28 - i * 0.1);
      g.add(t);
    }
    box(0.1, 0.09, 0.22, dark, 0, -0.01, 0.3);
    box(0.06, 0.16, 0.08, dark, 0, -0.14, 0.1).rotation.x = -0.2;
    box(0.02, 0.02, 0.3, glowMat, 0.07, 0.03, -0.03);
    box(0.02, 0.02, 0.3, glowMat, -0.07, 0.03, -0.03);
    muzzle.position.set(0, 0, -0.58);
  } else {
    box(0.09, 0.11, 0.7, metal, 0, 0, 0);
    box(0.02, 0.06, 0.7, dark, 0.07, 0, -0.1);
    box(0.02, 0.06, 0.7, dark, -0.07, 0, -0.1);
    cyl(0.025, 0.025, 0.75, glowMat, 0, 0.0, -0.12);
    box(0.08, 0.11, 0.2, dark, 0, -0.02, 0.42);
    box(0.06, 0.15, 0.08, dark, 0, -0.13, 0.12).rotation.x = -0.2;
    for (let i = 0; i < 4; i++) box(0.17, 0.016, 0.03, glowMat, 0, 0.0, -0.3 - i * 0.12);
    muzzle.position.set(0, 0, -0.55);
  }
  g.add(muzzle);
  return { group: g, muzzle, glowMat };
}

// ---------- pickups & world items ----------
export function makeEnergyCell(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.38, 10), new THREE.MeshBasicMaterial({ color: 0x22e5ff }));
  m.position.y = 0.7;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.025, 6, 20), new THREE.MeshBasicMaterial({ color: 0x9ff6ff }));
  ring.position.y = 0.7;
  ring.rotation.x = Math.PI / 2;
  g.add(m, ring);
  return g;
}

export function makeMedkit(): THREE.Group {
  const g = new THREE.Group();
  const m = new THREE.MeshBasicMaterial({ color: 0x2bff7a });
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.14), m);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.14), m);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.22), new THREE.MeshStandardMaterial({ color: 0x0b2a18, roughness: 0.5 }));
  a.position.z = b.position.z = 0.12;
  g.add(shell, a, b);
  g.position.y = 0.7;
  const w = new THREE.Group();
  w.add(g);
  return w;
}

export function makeObjectiveItem(kind: "cell" | "shard", color: number): THREE.Group {
  const w = new THREE.Group();
  const item = new THREE.Group();
  item.position.y = 1.1;
  if (kind === "cell") {
    item.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.7, 12), new THREE.MeshBasicMaterial({ color })));
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.04, 8, 24), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    r.rotation.x = Math.PI / 2;
    item.add(r);
  } else {
    item.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), new THREE.MeshBasicMaterial({ color })));
    const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true }));
    item.add(o);
  }
  w.add(item);
  w.userData.item = item;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 70, 12, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })
  );
  beam.position.y = 35;
  w.add(beam);
  const base = new THREE.Mesh(
    new THREE.RingGeometry(0.6, 1.1, 24),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  base.rotation.x = -Math.PI / 2;
  base.position.y = 0.05;
  w.add(base);
  return w;
}

export function makeBeacon(color: number): THREE.Group {
  const w = new THREE.Group();
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(1.4, 1.4, 120, 16, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })
  );
  beam.position.y = 60;
  w.add(beam);
  const r1 = new THREE.Mesh(
    new THREE.RingGeometry(2.4, 3.2, 40),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  );
  r1.rotation.x = -Math.PI / 2;
  r1.position.y = 0.06;
  w.add(r1);
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.8, 0.2, 24), new THREE.MeshStandardMaterial({ color: 0x1a2a22, emissive: color, emissiveIntensity: 0.3 }));
  pad.position.y = 0.1;
  w.add(pad);
  w.userData.ring = r1;
  return w;
}

export function disposeObject(o: THREE.Object3D) {
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mat = m.material as THREE.Material | THREE.Material[] | undefined;
    const disposeMat = (x: THREE.Material) => {
      const record = x as unknown as Record<string, unknown>;
      for (const key of ["map", "bumpMap", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap", "alphaMap"]) {
        const tex = record[key];
        if (tex && typeof (tex as THREE.Texture).dispose === "function") {
          (tex as THREE.Texture).dispose();
        }
      }
      x.dispose();
    };
    if (Array.isArray(mat)) mat.forEach(disposeMat);
    else if (mat) disposeMat(mat);
  });
}
