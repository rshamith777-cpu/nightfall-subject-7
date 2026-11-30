import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { MODEL_PATHS, extractAllInstancedParts, instantiateStaticModel, loadGltfAsset, shrinkTexture } from "./assets";

export interface Obstacle {
  x: number;
  z: number;
  r: number;
  h: number;
}

export const WORLD_R = 94;
export const SHIP_ZONE = { x: 0, z: 0, r: 20 };
export const HIVE_ZONE = { x: 55, z: -50, r: 28 };
export const ARENA_ZONE = { x: 0, z: 62, r: 30 };
export const GEN_POS = new THREE.Vector3(5, 0, -2);

export function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function groundTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#24302c";
  x.fillRect(0, 0, 512, 512);
  const rnd = mulberry32(7);
  for (let i = 0; i < 9000; i++) {
    const v = Math.floor(24 + rnd() * 44);
    x.fillStyle = `rgba(${v},${v + 10},${v + 6},${0.25 + rnd() * 0.4})`;
    const s = 1 + rnd() * 5;
    x.fillRect(rnd() * 512, rnd() * 512, s, s);
  }
  for (let i = 0; i < 40; i++) {
    const g = x.createRadialGradient(rnd() * 512, rnd() * 512, 0, rnd() * 512, rnd() * 512, 60 + rnd() * 80);
    g.addColorStop(0, "rgba(8,12,10,0.35)");
    g.addColorStop(1, "rgba(8,12,10,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 512, 512);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(70, 70);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function groundBumpTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d")!;
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 512, 512);
  const rnd = mulberry32(19);
  for (let i = 0; i < 6500; i++) {
    const v = Math.floor(70 + rnd() * 140);
    x.fillStyle = `rgba(${v},${v},${v},${0.22 + rnd() * 0.35})`;
    const s = 1 + rnd() * 4;
    x.fillRect(rnd() * 512, rnd() * 512, s, s);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(70, 70);
  t.anisotropy = 4;
  return t;
}

function discTexture(inner: string, outer: string, rings: string, glyphs = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0, inner);
  g.addColorStop(0.75, outer);
  g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 512, 512);
  x.strokeStyle = rings;
  x.lineWidth = 3;
  for (const r of [60, 110, 160, 215]) {
    x.beginPath();
    x.arc(256, 256, r, 0, Math.PI * 2);
    x.stroke();
  }
  const rnd = mulberry32(3);
  if (glyphs) {
    x.lineWidth = 5;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      x.beginPath();
      x.moveTo(256 + Math.cos(a) * 165, 256 + Math.sin(a) * 165);
      x.lineTo(256 + Math.cos(a) * (180 + rnd() * 28), 256 + Math.sin(a) * (180 + rnd() * 28));
      x.stroke();
    }
    x.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 4 - Math.PI / 2;
      const px = 256 + Math.cos(a) * 110;
      const py = 256 + Math.sin(a) * 110;
      if (i === 0) x.moveTo(px, py);
      else x.lineTo(px, py);
    }
    x.closePath();
    x.stroke();
  } else {
    x.lineWidth = 2;
    for (let i = 0; i < 28; i++) {
      const a = rnd() * Math.PI * 2;
      x.beginPath();
      x.moveTo(256, 256);
      let px = 256,
        py = 256,
        aa = a;
      for (let k = 0; k < 10; k++) {
        aa += (rnd() - 0.5) * 0.8;
        px += Math.cos(aa) * 24;
        py += Math.sin(aa) * 24;
        x.lineTo(px, py);
      }
      x.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function glowSprite(inner: string, size = 256) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.2, inner);
  g.addColorStop(0.28, "rgba(160,190,255,0.25)");
  g.addColorStop(1, "rgba(100,140,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

export interface World {
  obstacles: Obstacle[];
  sky: THREE.Group;
  generator: { group: THREE.Group; setPowered: (p: boolean) => void };
  shipFire: THREE.PointLight;
  update: (t: number, px?: number, pz?: number) => void;
  groundY: number;
}

export function buildWorld(scene: THREE.Scene): World {
  const rnd = mulberry32(1337);
  const cullables: { obj: THREE.Object3D; x: number; z: number; maxR2: number }[] = [];
  const obstacles: Obstacle[] = [];
  const inZone = (x: number, z: number, pad = 0) => {
    const d = (zn: { x: number; z: number; r: number }) => Math.hypot(x - zn.x, z - zn.z) < zn.r + pad;
    if (d(SHIP_ZONE) || d(HIVE_ZONE) || d(ARENA_ZONE)) return true;
    for (const s of [
      [-46, -38],
      [38, -34],
      [0, 36],
    ]) {
      if (Math.hypot(x - s[0], z - s[1]) < 6 + pad) return true;
    }
    return false;
  };

  // ---------- sculpted terrain & crater rim ----------
  const terrainY = (x: number, z: number) => {
    const r = Math.hypot(x, z);
    if (r <= 93) return 0;
    const t = Math.min(1, (r - 93) / 65);
    const ridge =
      Math.sin(x * 0.045) * Math.cos(z * 0.045) * 8 +
      Math.sin(x * 0.11 + z * 0.08) * 3.5 +
      Math.cos(r * 0.09) * 2.5;
    return t * t * 24 + Math.max(0, ridge) * t;
  };
  const groundGeo = new THREE.PlaneGeometry(700, 700, 56, 56);
  groundGeo.rotateX(-Math.PI / 2);
  const gPos = groundGeo.attributes.position;
  const gCol = new Float32Array(gPos.count * 3);
  const cBase = new THREE.Color(0x9fb8ae);
  const cRidge = new THREE.Color(0x5d5672);
  const cHive = new THREE.Color(0x7d3a42);
  const cTmp = new THREE.Color();
  for (let i = 0; i < gPos.count; i++) {
    const x = gPos.getX(i);
    const z = gPos.getZ(i);
    const y = terrainY(x, z);
    gPos.setY(i, y);
    const dh = Math.hypot(x - HIVE_ZONE.x, z - HIVE_ZONE.z);
    if (dh < HIVE_ZONE.r + 4) {
      cTmp.copy(cHive).lerp(cBase, Math.max(0, (dh - 10) / HIVE_ZONE.r));
    } else if (y > 2) {
      cTmp.copy(cBase).lerp(cRidge, Math.min(1, y / 18));
    } else {
      cTmp.copy(cBase);
    }
    gCol[i * 3] = cTmp.r;
    gCol[i * 3 + 1] = cTmp.g;
    gCol[i * 3 + 2] = cTmp.b;
  }
  groundGeo.setAttribute("color", new THREE.BufferAttribute(gCol, 3));
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: groundTexture(),
    bumpMap: groundBumpTexture(),
    bumpScale: 0.22,
    roughness: 0.92,
    metalness: 0.05,
    vertexColors: true,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  scene.add(ground);

  // Swap ground material to real 2K Fab PBR textures (albedo + normal + ORM)
  const texLoader = new THREE.TextureLoader();
  const prepTile = (t: THREE.Texture, srgb = false) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(55, 55);
    t.anisotropy = 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  texLoader.load(MODEL_PATHS.terrainGroundAlbedo, (alb) => {
    shrinkTexture(alb, 512);
    groundMat.map = prepTile(alb, true);
    groundMat.bumpMap = null;
    groundMat.needsUpdate = true;
  });
  texLoader.load(MODEL_PATHS.terrainGroundNormal, (nrm) => {
    shrinkTexture(nrm, 512);
    groundMat.normalMap = prepTile(nrm, false);
    groundMat.normalScale.set(1.0, 1.0);
    groundMat.needsUpdate = true;
  });
  texLoader.load(MODEL_PATHS.terrainGroundOrm, (orm) => {
    shrinkTexture(orm, 256);
    const t = prepTile(orm, false);
    groundMat.roughnessMap = t;
    groundMat.aoMap = t;
    groundMat.aoMapIntensity = 0.7;
    groundMat.needsUpdate = true;
  });

  // ---------- trees ----------
  const pineParts = [
    new THREE.CylinderGeometry(0.18, 0.55, 10.5, 8).translate(0, 5.25, 0),
    new THREE.ConeGeometry(3.8, 4.6, 9).translate(0, 5.6, 0),
    new THREE.ConeGeometry(3.0, 4.4, 9).translate(0, 8.2, 0),
    new THREE.ConeGeometry(2.1, 4.0, 9).translate(0, 10.6, 0),
    new THREE.ConeGeometry(1.15, 3.2, 8).translate(0, 12.8, 0),
  ];
  const pineGeo = mergeGeometries(pineParts)!;
  const deadParts = [new THREE.CylinderGeometry(0.14, 0.62, 9.8, 7).translate(0, 4.9, 0)];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.CylinderGeometry(0.03, 0.18, 3.6, 6).translate(0, 1.8, 0);
    g.rotateZ(0.85 + (i % 2) * 0.35);
    g.rotateY((i / 6) * Math.PI * 2);
    g.translate(0, 4.2 + i * 0.9, 0);
    deadParts.push(g);
  }
  const deadGeo = mergeGeometries(deadParts)!;
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true });
  const deadMat = new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.95, flatShading: true });

  const treePos: { x: number; z: number; dead: boolean; s: number }[] = [];
  const tryTree = (x: number, z: number, dead: boolean, minGap: number) => {
    if (inZone(x, z, 1)) return false;
    for (const t of treePos) if (Math.hypot(t.x - x, t.z - z) < minGap) return false;
    treePos.push({ x, z, dead, s: 0.8 + rnd() * 0.7 });
    return true;
  };
  let guard = 0;
  while (treePos.length < 62 && guard++ < 3000) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * 89;
    tryTree(Math.cos(a) * d, Math.sin(a) * d, rnd() < 0.25, 9.2);
  }
  guard = 0;
  let ring = 0;
  while (ring < 28 && guard++ < 1500) {
    const a = rnd() * Math.PI * 2;
    const d = 91 + rnd() * 2;
    if (tryTree(Math.cos(a) * d, Math.sin(a) * d, false, 6.5)) ring++;
  }
  const pines = treePos.filter((t) => !t.dead);
  const deads = treePos.filter((t) => t.dead);
  const pineMesh = new THREE.InstancedMesh(pineGeo, pineMat, pines.length);
  const deadMesh = new THREE.InstancedMesh(deadGeo, deadMat, deads.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  pines.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(t.s, t.s * (0.9 + rnd() * 0.4), t.s);
    dummy.updateMatrix();
    pineMesh.setMatrixAt(i, dummy.matrix);
    col.setHSL(0.42 + rnd() * 0.1, 0.35, 0.08 + rnd() * 0.06);
    pineMesh.setColorAt(i, col);
    obstacles.push({ x: t.x, z: t.z, r: 0.9 * t.s, h: 14 });
  });
  deads.forEach((t, i) => {
    dummy.position.set(t.x, 0, t.z);
    dummy.rotation.set(0, rnd() * 6.28, 0);
    dummy.scale.set(t.s, t.s, t.s);
    dummy.updateMatrix();
    deadMesh.setMatrixAt(i, dummy.matrix);
    obstacles.push({ x: t.x, z: t.z, r: 0.85 * t.s, h: 10 });
  });
  pineMesh.castShadow = deadMesh.castShadow = true;
  pineMesh.frustumCulled = deadMesh.frustumCulled = false;
  scene.add(pineMesh, deadMesh);

  // Swap in real Fab trees centered cleanly on each trunk collider
  const swapTrees = (url: string, list: { x: number; z: number; s: number }[], targetH: number, fallback: THREE.InstancedMesh) => {
    void loadGltfAsset(url).then((asset) => {
      if (!asset) return;
      const parts = extractAllInstancedParts(asset, targetH, { foliage: true, centerXZ: true });
      if (!parts.length) return;
      const dObj = new THREE.Object3D();
      for (const part of parts) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
        list.forEach((t, i) => {
          const sc = part.scale * t.s;
          dObj.position.set(t.x, terrainY(t.x, t.z) + part.yOffset * t.s - 0.3, t.z);
          dObj.rotation.set(0, (i * 2.37) % 6.28, 0);
          dObj.scale.setScalar(sc);
          dObj.updateMatrix();
          inst.setMatrixAt(i, dObj.matrix);
        });
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        scene.add(inst);
      }
      if (fallback.parent === scene) {
        scene.remove(fallback);
        fallback.geometry.dispose();
        (fallback.material as THREE.Material).dispose();
      }
    });
  };
  swapTrees(MODEL_PATHS.treeHq, pines, 13.5, pineMesh);
  swapTrees(MODEL_PATHS.treeHq, deads, 10.0, deadMesh);

  // Fallen Nordic forest logs (with solid colliders)
  const logSpots: { x: number; z: number; ry: number; s: number }[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rnd() * 0.3;
    const d = 24 + rnd() * 60;
    const lx = Math.cos(a) * d;
    const lz = Math.sin(a) * d;
    if (inZone(lx, lz, 2)) continue;
    const ls = 0.85 + rnd() * 0.45;
    logSpots.push({ x: lx, z: lz, ry: rnd() * 6.28, s: ls });
    obstacles.push({ x: lx, z: lz, r: 1.35 * ls, h: 1.5 });
  }
  if (logSpots.length) {
    void loadGltfAsset(MODEL_PATHS.treeLog).then((asset) => {
      if (!asset) return;
      const parts = extractAllInstancedParts(asset, 1.4);
      const dObj = new THREE.Object3D();
      for (const part of parts) {
        const inst = new THREE.InstancedMesh(part.geometry, part.material, logSpots.length);
        logSpots.forEach((ls, i) => {
          const sc = part.scale * ls.s;
          dObj.position.set(ls.x, part.yOffset * ls.s, ls.z);
          dObj.rotation.set(0, ls.ry, 0);
          dObj.scale.setScalar(sc);
          dObj.updateMatrix();
          inst.setMatrixAt(i, dObj.matrix);
        });
        inst.castShadow = true;
        inst.receiveShadow = true;
        inst.frustumCulled = false;
        scene.add(inst);
      }
    });
  }

  // ---------- sculpted PBR basalt rocks ----------
  const rockGeo = new THREE.DodecahedronGeometry(1, 2);
  const pos = rockGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const k = 0.72 + Math.sin(vx * 3.1 + vz * 2.7) * 0.18 + Math.cos(vy * 4.3 + vx * 1.9) * 0.14;
    pos.setXYZ(i, vx * k, vy * k * 0.85, vz * k);
  }
  rockGeo.computeVertexNormals();
  const rockCount = 26;
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x525a66,
    roughness: 0.86,
    metalness: 0.08,
    bumpMap: groundBumpTexture(),
    bumpScale: 0.18,
  });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  let rc = 0;
  guard = 0;
  while (rc < rockCount && guard++ < 2000) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * 88;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (inZone(x, z, 1)) continue;
    const s = 0.9 + rnd() * 2.0;
    const sx = s * (1.0 + rnd() * 0.25);
    const sy = s * 0.78;
    dummy.position.set(x, sy * 0.42, z);
    dummy.rotation.set(rnd() * 0.2, rnd() * 6, rnd() * 0.2);
    dummy.scale.set(sx, sy, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(rc++, dummy.matrix);
    obstacles.push({ x, z, r: Math.max(sx, s) * 1.05, h: sy * 1.3 });
  }
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  rocks.frustumCulled = false;
  scene.add(rocks);

  // ---------- grass blades (instant fallback + full Fab floor grass) ----------
  const grassGeo = new THREE.ConeGeometry(0.06, 0.7, 3).translate(0, 0.35, 0);
  const grass = new THREE.InstancedMesh(grassGeo, new THREE.MeshStandardMaterial({ color: 0x23402c, roughness: 1 }), 2400);
  const grassSpots: { x: number; z: number; ry: number; s: number }[] = [];
  for (let i = 0; i < 3600; i++) {
    const a = rnd() * Math.PI * 2;
    const d = Math.sqrt(rnd()) * 94;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const ry = rnd() * 6.28;
    const s = 0.7 + rnd() * 1.15;
    grassSpots.push({ x, z, ry, s });
    if (i < 2400) {
      dummy.position.set(x, 0, z);
      dummy.rotation.set((rnd() - 0.5) * 0.3, ry, (rnd() - 0.5) * 0.3);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      grass.setMatrixAt(i, dummy.matrix);
    }
  }
  grass.frustumCulled = false;
  scene.add(grass);

  const spawnFoliage = (url: string, count: number, height: number, offset: number, clearFallback: boolean) => {
    void loadGltfAsset(url).then((asset) => {
      if (!asset) return;
      const parts = extractAllInstancedParts(asset, height, { foliage: true });
      if (!parts.length) return;
      // Group spots into 3x3 spatial chunks (~66m cells) so distant foliage culls completely
      const buckets = new Map<string, { x: number; z: number; ry: number; s: number }[]>();
      for (let i = 0; i < count; i++) {
        const sp = grassSpots[(offset + i) % grassSpots.length];
        const cx = Math.floor((sp.x + 100) / 67);
        const cz = Math.floor((sp.z + 100) / 67);
        const key = `${cx},${cz}`;
        let list = buckets.get(key);
        if (!list) {
          list = [];
          buckets.set(key, list);
        }
        list.push(sp);
      }
      const dObj = new THREE.Object3D();
      for (const [key, list] of buckets) {
        const [cx, cz] = key.split(",").map(Number);
        const centerX = cx * 67 - 100 + 33.5;
        const centerZ = cz * 67 - 100 + 33.5;
        for (const part of parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, list.length);
          list.forEach((sp, idx) => {
            const sc = part.scale * sp.s;
            dObj.position.set(sp.x, part.yOffset * sp.s, sp.z);
            dObj.rotation.set(0, sp.ry, 0);
            dObj.scale.setScalar(sc);
            dObj.updateMatrix();
            inst.setMatrixAt(idx, dObj.matrix);
          });
          inst.computeBoundingSphere();
          scene.add(inst);
          cullables.push({ obj: inst, x: centerX, z: centerZ, maxR2: 92 * 92 });
        }
      }
      if (clearFallback && grass.parent === scene) {
        scene.remove(grass);
        grass.geometry.dispose();
        (grass.material as THREE.Material).dispose();
      }
    });
  };
  spawnFoliage(MODEL_PATHS.grassClumps, 480, 0.72, 0, true);
  spawnFoliage(MODEL_PATHS.grassCluster, 420, 0.78, 480, false);

  // ---------- glowing flora ----------
  const glowField = (n: number, color: number, cx: number, cz: number, radius: number, minR = 0, size = 0.28) => {
    const m = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 8, 6), new THREE.MeshBasicMaterial({ color }), n);
    const stems = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.03, 0.05, 0.5, 5).translate(0, 0.25, 0),
      new THREE.MeshStandardMaterial({ color: 0x1a2020 }),
      n
    );
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const d = minR + Math.sqrt(rnd()) * (radius - minR);
      const x = cx + Math.cos(a) * d;
      const z = cz + Math.sin(a) * d;
      const s = 0.6 + rnd() * 1.4;
      dummy.position.set(x, 0.5 * s, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(s, s * 0.7, s);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      dummy.position.set(x, 0, z);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);
    }
    m.frustumCulled = stems.frustumCulled = false;
    scene.add(m, stems);
  };
  glowField(45, 0x28ffd2, 0, 0, 92, 8, 0.22);
  glowField(24, 0x7a6bff, -30, -30, 60, 0, 0.26);
  glowField(32, 0xff2a3a, HIVE_ZONE.x, HIVE_ZONE.z, 26, 4, 0.3);
  glowField(20, 0xc050ff, ARENA_ZONE.x, ARENA_ZONE.z, 28, 24, 0.3);

  // ---------- crashed ship ----------
  const ship = new THREE.Group();
  ship.position.set(-6, 1.4, -12);
  ship.rotation.set(0, 0.5, 0.12);
  const hullMat = new THREE.MeshStandardMaterial({ color: 0x3b4150, metalness: 0.8, roughness: 0.4, emissive: 0x050810 });
  const hull = new THREE.Mesh(new THREE.CapsuleGeometry(2.4, 10, 8, 16), hullMat);
  hull.rotation.x = Math.PI / 2;
  hull.scale.set(1, 1, 0.85);
  hull.castShadow = true;
  ship.add(hull);
  const nose = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1b3a55, emissive: 0x0a3050, emissiveIntensity: 0.5, metalness: 0.9, roughness: 0.1 })
  );
  nose.position.set(0, 1.4, -4.2);
  nose.rotation.x = -0.5;
  ship.add(nose);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(7, 0.3, 3.5), hullMat);
    wing.position.set(s * 4.8, -0.3, 2.4);
    wing.rotation.set(0.05, s * -0.25, s * 0.2);
    wing.castShadow = true;
    ship.add(wing);
    const eng = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 3, 12), new THREE.MeshStandardMaterial({ color: 0x20242e, metalness: 0.9, roughness: 0.4 }));
    eng.rotation.x = Math.PI / 2;
    eng.position.set(s * 3.6, -0.4, 4.2);
    ship.add(eng);
    const glowE = new THREE.Mesh(new THREE.CircleGeometry(0.8, 14), new THREE.MeshBasicMaterial({ color: 0xff5a1f, side: THREE.DoubleSide }));
    glowE.position.set(s * 3.6, -0.4, 5.75);
    ship.add(glowE);
  }
  const stripeMat = new THREE.MeshBasicMaterial({ color: 0xff6a20 });
  for (let i = 0; i < 4; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2 + rnd() * 2), stripeMat);
    st.position.set(-2.2 + rnd() * 0.3, -0.5 + rnd() * 1.5, -1 + i * 1.8);
    ship.add(st);
  }
  // Hull armor ribs & broken mast
  for (let i = -2; i <= 2; i++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.12, 6, 16), new THREE.MeshStandardMaterial({ color: 0x262b36, metalness: 0.85, roughness: 0.35 }));
    rib.position.set(0, 0, i * 2.1);
    ship.add(rib);
  }
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 4.5, 6), hullMat);
  mast.position.set(0.4, 3.2, 1.2);
  mast.rotation.z = -0.25;
  const beaconTip = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3355 }));
  beaconTip.position.set(0.95, 5.3, 1.2);
  ship.add(mast, beaconTip);
  scene.add(ship);

  // Swap procedural ship with real Derelict glTF wreck once loaded
  void loadGltfAsset(MODEL_PATHS.derelict).then((asset) => {
    if (!asset) return;
    const realShip = instantiateStaticModel(asset, 17);
    realShip.group.position.set(-6, 0, -12);
    realShip.group.rotation.set(0.06, 0.5, 0.14);
    scene.remove(ship);
    scene.add(realShip.group);
  });

  // Impact scorch trench behind crashed ship
  const trench = new THREE.Mesh(
    new THREE.PlaneGeometry(5.5, 22),
    new THREE.MeshStandardMaterial({ color: 0x0b0a0c, roughness: 1, transparent: true, opacity: 0.85 })
  );
  trench.rotation.x = -Math.PI / 2;
  trench.rotation.z = 0.5;
  trench.position.set(-11, 0.03, -21);
  scene.add(trench);
  for (const lz of [-5.5, -2.5, 0.5, 3.5]) {
    obstacles.push({ x: -6 + lz * Math.sin(0.5), z: -12 + lz * Math.cos(0.5), r: 2.35, h: 6 });
  }
  // Port & starboard wing colliders aligned with ship rotation (0.5 rad)
  for (const side of [-1, 1]) {
    const wx = -6 + Math.cos(0.5) * side * 4.4 + Math.sin(0.5) * 1.8;
    const wz = -12 - Math.sin(0.5) * side * 4.4 + Math.cos(0.5) * 1.8;
    obstacles.push({ x: wx, z: wz, r: 2.1, h: 3 });
  }
  // debris (with solid colliders for larger hull plates)
  for (let i = 0; i < 18; i++) {
    const a = rnd() * Math.PI * 2;
    const d = 6 + rnd() * 11;
    const px = -6 + Math.cos(a) * d;
    const pz = -12 + Math.sin(a) * d;
    const w = 0.5 + rnd() * 1.5;
    const piece = new THREE.Mesh(new THREE.BoxGeometry(w, 0.2 + rnd() * 0.4, 0.5 + rnd() * 1.4), hullMat);
    piece.position.set(px, 0.2, pz);
    piece.rotation.set(rnd() * 0.4, rnd() * 6, rnd() * 0.4);
    scene.add(piece);
    if (w > 1.2) obstacles.push({ x: px, z: pz, r: 0.9, h: 1.0 });
  }
  // realistic particle fire + smoke plume on crashed ship
  const shipFire = new THREE.PointLight(0xff7a30, 140, 42, 2);
  shipFire.position.set(-4.5, 3.2, -9);
  scene.add(shipFire);

  const fireTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,210,130,0.85)");
    g.addColorStop(0.7, "rgba(255,90,20,0.35)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();

  const FN = 64;
  const firePos = new Float32Array(FN * 3);
  const fireCol = new Float32Array(FN * 3);
  const fireSeed = new Float32Array(FN * 4); // ox, oz, speed, phase
  for (let i = 0; i < FN; i++) {
    fireSeed[i * 4] = -4.8 + (rnd() - 0.5) * 3.0;
    fireSeed[i * 4 + 1] = -9.2 + (rnd() - 0.5) * 3.6;
    fireSeed[i * 4 + 2] = 0.65 + rnd() * 0.9;
    fireSeed[i * 4 + 3] = rnd();
  }
  const fireGeo = new THREE.BufferGeometry();
  fireGeo.setAttribute("position", new THREE.BufferAttribute(firePos, 3));
  fireGeo.setAttribute("color", new THREE.BufferAttribute(fireCol, 3));
  const firePoints = new THREE.Points(
    fireGeo,
    new THREE.PointsMaterial({
      size: 2.3,
      map: fireTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  firePoints.frustumCulled = false;
  scene.add(firePoints);

  const SN = 22;
  const smokePos = new Float32Array(SN * 3);
  const smokeSeed = new Float32Array(SN * 4);
  for (let i = 0; i < SN; i++) {
    smokeSeed[i * 4] = -4.8 + (rnd() - 0.5) * 2.6;
    smokeSeed[i * 4 + 1] = -9.2 + (rnd() - 0.5) * 3.0;
    smokeSeed[i * 4 + 2] = 0.3 + rnd() * 0.4;
    smokeSeed[i * 4 + 3] = rnd();
  }
  const smokeGeo = new THREE.BufferGeometry();
  smokeGeo.setAttribute("position", new THREE.BufferAttribute(smokePos, 3));
  const smokePoints = new THREE.Points(
    smokeGeo,
    new THREE.PointsMaterial({
      size: 4.2,
      map: fireTex,
      color: 0x16181e,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      sizeAttenuation: true,
    })
  );
  smokePoints.frustumCulled = false;
  scene.add(smokePoints);

  // ---------- generator ----------
  const gen = new THREE.Group();
  gen.position.copy(GEN_POS);
  const genMat = new THREE.MeshStandardMaterial({ color: 0x2c313d, metalness: 0.8, roughness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.3, 1.3, 12), genMat);
  base.position.y = 0.65;
  const mid = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.0, 1.2, 12), genMat);
  mid.position.y = 1.9;
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2a3a });
  const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.07, 8, 28), ringMat);
  r1.rotation.x = Math.PI / 2;
  r1.position.y = 1.3;
  const r2 = r1.clone();
  r2.position.y = 2.55;
  r2.scale.setScalar(0.85);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 10), ringMat);
  core.position.y = 3.1;
  gen.add(base, mid, r1, r2, core);
  gen.traverse((o) => (o.castShadow = true));
  scene.add(gen);

  void loadGltfAsset(MODEL_PATHS.generator).then((asset) => {
    if (!asset) return;
    const realGen = instantiateStaticModel(asset, 2.8);
    gen.remove(base, mid);
    gen.add(realGen.group);
    r1.position.y = 2.6;
    r2.position.y = 3.05;
    core.position.y = 3.45;
  });
  obstacles.push({ x: GEN_POS.x, z: GEN_POS.z, r: 1.4, h: 3 });
  const generator = {
    group: gen,
    setPowered(p: boolean) {
      ringMat.color.setHex(p ? 0x22e5ff : 0xff2a3a);
    },
  };

  // ---------- hive crater ----------
  const hiveDisc = new THREE.Mesh(
    new THREE.CircleGeometry(HIVE_ZONE.r, 48),
    new THREE.MeshBasicMaterial({
      map: discTexture("rgba(120,10,25,0.95)", "rgba(50,4,14,0.8)", "rgba(255,60,60,0.35)"),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  hiveDisc.rotation.x = -Math.PI / 2;
  hiveDisc.position.set(HIVE_ZONE.x, 0.04, HIVE_ZONE.z);
  scene.add(hiveDisc);
  const boneMat = new THREE.MeshStandardMaterial({ color: 0xd9ccb2, roughness: 0.6, emissive: 0x330805, emissiveIntensity: 0.8 });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1;
    const rr = HIVE_ZONE.r - 1 + rnd() * 2;
    const x = HIVE_ZONE.x + Math.cos(a) * rr;
    const z = HIVE_ZONE.z + Math.sin(a) * rr;
    const rib = new THREE.Mesh(new THREE.ConeGeometry(1.0, 12 + rnd() * 5, 6), boneMat);
    rib.position.set(x, 6, z);
    rib.rotation.z = Math.cos(a) * 0.32;
    rib.rotation.x = -Math.sin(a) * 0.32;
    rib.castShadow = true;
    scene.add(rib);
    obstacles.push({ x, z, r: 1.1, h: 12 });
  }
  for (let i = 0; i < 5; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = 6 + rnd() * 12;
    const x = HIVE_ZONE.x + Math.cos(a) * rr;
    const z = HIVE_ZONE.z + Math.sin(a) * rr;
    const rib = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4 + rnd() * 3, 5), boneMat);
    rib.position.set(x, 1.8, z);
    rib.rotation.set((rnd() - 0.5) * 0.4, 0, (rnd() - 0.5) * 0.4);
    scene.add(rib);
    obstacles.push({ x, z, r: 0.7, h: 4 });
  }

  // ---------- arena ----------
  const arenaDisc = new THREE.Mesh(
    new THREE.CircleGeometry(24, 56),
    new THREE.MeshBasicMaterial({
      map: discTexture("rgba(60,10,100,0.9)", "rgba(25,5,50,0.75)", "rgba(190,90,255,0.5)", true),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  arenaDisc.rotation.x = -Math.PI / 2;
  arenaDisc.position.set(ARENA_ZONE.x, 0.04, ARENA_ZONE.z);
  scene.add(arenaDisc);
  const obMat = new THREE.MeshStandardMaterial({ color: 0x1a1824, metalness: 0.6, roughness: 0.45 });
  const runeMat = new THREE.MeshBasicMaterial({ color: 0xc24dff });
  const obelisks: { ob: THREE.Group; body: THREE.Mesh; tip: THREE.Mesh }[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const x = ARENA_ZONE.x + Math.cos(a) * 24;
    const z = ARENA_ZONE.z + Math.sin(a) * 24;
    const ob = new THREE.Group();
    ob.position.set(x, 0, z);
    ob.rotation.y = -a;
    const body = new THREE.Mesh(new THREE.BoxGeometry(2, 12, 2), obMat);
    body.position.y = 6;
    body.castShadow = true;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(1.45, 2.2, 4), obMat);
    tip.position.y = 13;
    tip.rotation.y = Math.PI / 4;
    ob.add(body, tip);
    for (let k = 0; k < 5; k++) {
      const rune = new THREE.Mesh(new THREE.BoxGeometry(0.9 + (k % 2) * 0.5, 0.12, 0.05), runeMat);
      rune.position.set(0, 2 + k * 2, -1.03);
      ob.add(rune);
    }
    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), runeMat);
    crystal.position.y = 15.2;
    ob.add(crystal);
    scene.add(ob);
    obelisks.push({ ob, body, tip });
    obstacles.push({ x, z, r: 1.5, h: 12 });
  }

  // Swap arena obelisks for real ancient ruin columns
  void loadGltfAsset(MODEL_PATHS.ruinColumn).then((asset) => {
    if (!asset) return;
    for (const { ob, body, tip } of obelisks) {
      const realCol = instantiateStaticModel(asset, 13.5);
      ob.remove(body, tip);
      ob.add(realCol.group);
    }
  });

  // Place ruined brick walls between arena columns & in the woods as cover
  void loadGltfAsset(MODEL_PATHS.ruinWall).then((asset) => {
    if (!asset) return;
    const spots: [number, number, number][] = [
      [-28, -22, 0.4],
      [-55, -18, 1.2],
      [28, -20, -0.7],
      [42, 18, 0.9],
      [ARENA_ZONE.x - 17, ARENA_ZONE.z - 17, 0.78],
      [ARENA_ZONE.x + 17, ARENA_ZONE.z - 17, -0.78],
    ];
    for (const [wx, wz, wry] of spots) {
      const wall = instantiateStaticModel(asset, 5.2);
      wall.group.position.set(wx, 0, wz);
      wall.group.rotation.y = wry;
      scene.add(wall.group);
      obstacles.push({ x: wx, z: wz, r: 2.2, h: 4.5 });
    }
  });

  // ---------- glowing alien crystal / energy rocks ----------
  const crystalGeo = new THREE.OctahedronGeometry(0.65, 0);
  const crystalMats = [
    new THREE.MeshStandardMaterial({ color: 0x12384a, emissive: 0x22e5ff, emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.5 }),
    new THREE.MeshStandardMaterial({ color: 0x2a1444, emissive: 0xb45cff, emissiveIntensity: 1.4, roughness: 0.25, metalness: 0.5 }),
  ];
  const crystalFallback = new THREE.Group();
  const crystalSpots: { x: number; z: number; ry: number; s: number }[] = [];
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rnd() * 0.25;
    const d = 24 + rnd() * 62;
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    if (inZone(cx, cz, 2)) continue;
    crystalSpots.push({ x: cx, z: cz, ry: rnd() * 6.28, s: 1.3 + rnd() * 1.1 });
    const grp = new THREE.Group();
    grp.position.set(cx, 0, cz);
    const mat = crystalMats[i % 2];
    for (let k = 0; k < 3; k++) {
      const m = new THREE.Mesh(crystalGeo, mat);
      const h = 0.7 + rnd() * 1.1;
      m.scale.set(0.45 + rnd() * 0.35, h, 0.45 + rnd() * 0.35);
      m.position.set((rnd() - 0.5) * 0.9, h * 0.45, (rnd() - 0.5) * 0.9);
      m.rotation.set((rnd() - 0.5) * 0.4, rnd() * 3, (rnd() - 0.5) * 0.4);
      grp.add(m);
    }
    crystalFallback.add(grp);
    obstacles.push({ x: cx, z: cz, r: 0.85, h: 2.2 });
  }
  scene.add(crystalFallback);

  void loadGltfAsset(MODEL_PATHS.alienRock).then((asset) => {
    if (!asset) return;
    scene.remove(crystalFallback);
    crystalSpots.forEach((cs, idx) => {
      const built = instantiateStaticModel(asset, cs.s, {
        emissiveHex: idx % 2 === 0 ? 0x22e5ff : 0xb45cff,
        emissiveIntensity: 0.85,
      });
      built.group.position.set(cs.x, 0, cs.z);
      built.group.rotation.y = cs.ry;
      scene.add(built.group);
      cullables.push({ obj: built.group, x: cs.x, z: cs.z, maxR2: 64 * 64 });
    });
  });

  // ---------- realistic night sky dome ----------
  const sky = new THREE.Group();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(0x02050d) },
      uMid: { value: new THREE.Color(0x091324) },
      uHorizon: { value: new THREE.Color(0x132033) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.28, h));
        col = mix(col, uTop, smoothstep(0.22, 0.85, h));
        float band = exp(-pow((vDir.y * 0.8 + vDir.x * 0.45 - 0.32) * 3.8, 2.0));
        col += vec3(0.03, 0.045, 0.075) * band;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  sky.add(new THREE.Mesh(new THREE.SphereGeometry(78, 18, 12), skyMat));

  const starGeo = new THREE.BufferGeometry();
  const sp = new Float32Array(700 * 3);
  const sc = new Float32Array(700 * 3);
  const starPalette = [
    new THREE.Color(0xdbe8ff),
    new THREE.Color(0xfff4e0),
    new THREE.Color(0xb8d4ff),
  ];
  for (let i = 0; i < 700; i++) {
    const u = rnd() * 2 - 1;
    const th = rnd() * Math.PI * 2;
    const r = Math.sqrt(1 - u * u);
    const y = Math.abs(u);
    sp[i * 3] = Math.cos(th) * r * 72;
    sp[i * 3 + 1] = y * 72;
    sp[i * 3 + 2] = Math.sin(th) * r * 72;
    const col = starPalette[Math.floor(rnd() * starPalette.length)];
    const dim = 0.5 + rnd() * 0.5;
    sc[i * 3] = col.r * dim;
    sc[i * 3 + 1] = col.g * dim;
    sc[i * 3 + 2] = col.b * dim;
  }
  starGeo.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute("color", new THREE.BufferAttribute(sc, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ vertexColors: true, size: 1.4, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.82, depthWrite: false })
  );
  sky.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite("rgba(235,244,255,0.95)"), fog: false, depthWrite: false, transparent: true }));
  moon.scale.set(20, 20, 1);
  moon.position.set(-40, 50, -60);
  sky.add(moon);
  scene.add(sky);

  const update = (t: number, px = 0, pz = 0) => {
    const dShip2 = (px + 4) * (px + 4) + (pz + 8) * (pz + 8);
    if (dShip2 < 85 * 85) {
      shipFire.intensity = 125 + Math.sin(t * 17) * 22 + Math.sin(t * 7.3) * 18 + (Math.random() - 0.5) * 12;
      firePoints.visible = true;
      smokePoints.visible = true;
      for (let i = 0; i < FN; i++) {
        const ox = fireSeed[i * 4];
        const oz = fireSeed[i * 4 + 1];
        const sp = fireSeed[i * 4 + 2];
        const ph = (t * sp + fireSeed[i * 4 + 3]) % 1;
        const swirl = Math.sin(t * 4 + i) * 0.35 * ph;
        firePos[i * 3] = ox + swirl;
        firePos[i * 3 + 1] = 1.8 + ph * 3.8;
        firePos[i * 3 + 2] = oz + Math.cos(t * 3.5 + i) * 0.3 * ph;
        // White-yellow base -> bright orange mid -> deep red fading tip
        fireCol[i * 3] = 1.0 * (1 - ph * 0.35);
        fireCol[i * 3 + 1] = Math.max(0.08, (1 - ph) * 0.85);
        fireCol[i * 3 + 2] = Math.max(0.0, (1 - ph * 2.2) * 0.55);
      }
      fireGeo.attributes.position.needsUpdate = true;
      fireGeo.attributes.color.needsUpdate = true;
      for (let i = 0; i < SN; i++) {
        const ox = smokeSeed[i * 4];
        const oz = smokeSeed[i * 4 + 1];
        const sp = smokeSeed[i * 4 + 2];
        const ph = (t * sp + smokeSeed[i * 4 + 3]) % 1;
        smokePos[i * 3] = ox + Math.sin(t * 1.4 + i) * 0.9 * ph;
        smokePos[i * 3 + 1] = 4.2 + ph * 7.5;
        smokePos[i * 3 + 2] = oz + Math.cos(t * 1.2 + i) * 0.8 * ph;
      }
      smokeGeo.attributes.position.needsUpdate = true;
    } else {
      shipFire.intensity = 0;
      firePoints.visible = false;
      smokePoints.visible = false;
    }
    for (let i = 0; i < cullables.length; i++) {
      const c = cullables[i];
      const dx = px - c.x;
      const dz = pz - c.z;
      c.obj.visible = dx * dx + dz * dz <= c.maxR2;
    }
    (hiveDisc.material as THREE.MeshBasicMaterial).opacity = 0.85 + Math.sin(t * 2) * 0.15;
    (arenaDisc.material as THREE.MeshBasicMaterial).opacity = 0.8 + Math.sin(t * 1.4) * 0.2;
    r1.rotation.z = t * 1.5;
    r2.rotation.z = -t * 1.8;
  };

  return { obstacles, sky, generator, shipFire, update, groundY: 0 };
}
