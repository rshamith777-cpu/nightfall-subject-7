import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";

export interface LoadedAsset {
  scene: THREE.Group;
  animations: THREE.AnimationClip[];
  size: THREE.Vector3;
  minY: number;
}

export interface InstancedMeshPart {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  scale: number;
  yOffset: number;
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<LoadedAsset | null>>();

/**
 * Downscales oversized 2K/4K textures in-memory to maxDim (default 512px)
 * so WebGL VRAM stays tiny and laptops run lag-free.
 */
export function shrinkTexture(tex: THREE.Texture | null | undefined, maxDim = 256): void {
  if (!tex || !tex.image) return;
  const img = tex.image as { width?: number; height?: number; close?: () => void };
  const w = img.width ?? 0;
  const h = img.height ?? 0;
  if (w <= maxDim && h <= maxDim) return;
  const scale = maxDim / Math.max(w, h);
  const nw = Math.max(64, Math.round(w * scale));
  const nh = Math.max(64, Math.round(h * scale));
  const c = document.createElement("canvas");
  c.width = nw;
  c.height = nh;
  const ctx = c.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(tex.image as CanvasImageSource, 0, 0, nw, nh);
  if (typeof img.close === "function") img.close();
  tex.image = c;
  tex.needsUpdate = true;
}

function shrinkSceneTextures(root: THREE.Object3D, maxDim = 512) {
  const seen = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const m = obj as THREE.Mesh;
    if (!m.isMesh || !m.material) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mat of mats) {
      const rec = mat as unknown as Record<string, unknown>;
      for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap"]) {
        const tex = rec[k] as THREE.Texture | undefined;
        if (tex && !seen.has(tex)) {
          seen.add(tex);
          shrinkTexture(tex, maxDim);
        }
      }
    }
  });
}

export function loadGltfAsset(url: string): Promise<LoadedAsset | null> {
  const existing = cache.get(url);
  if (existing) return existing;
  const p = new Promise<LoadedAsset | null>((resolve) => {
    loader.load(
      url,
      (gltf: GLTF) => {
        const root = gltf.scene;
        shrinkSceneTextures(root, 256);
        root.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        box.getSize(size);
        resolve({
          scene: root,
          animations: gltf.animations ?? [],
          size,
          minY: Number.isFinite(box.min.y) ? box.min.y : 0,
        });
      },
      undefined,
      (err) => {
        console.warn(`[assets] Failed to load ${url}:`, err);
        resolve(null);
      }
    );
  });
  cache.set(url, p);
  return p;
}

function prepareMaterial(srcMat: THREE.Material, foliage: boolean): THREE.Material {
  if (foliage && (srcMat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
    const std = srcMat as THREE.MeshStandardMaterial;
    const lam = new THREE.MeshLambertMaterial({
      color: std.color ? std.color.clone() : new THREE.Color(0xffffff),
      map: std.map ?? null,
      alphaMap: std.alphaMap ?? null,
      emissive: std.emissive ? std.emissive.clone() : new THREE.Color(0x000000),
      emissiveIntensity: std.emissiveIntensity ?? 1,
      side: std.map || std.alphaMap ? THREE.DoubleSide : std.side,
    });
    if (std.map || std.alphaMap) {
      lam.alphaTest = 0.38;
      lam.transparent = false;
      lam.depthWrite = true;
    }
    return lam;
  }
  const mat = srcMat.clone();
  if (foliage) {
    const std = mat as THREE.MeshStandardMaterial;
    if (std.map || std.alphaMap) {
      std.alphaTest = 0.38;
      std.transparent = false;
      std.side = THREE.DoubleSide;
      std.depthWrite = true;
    }
    std.needsUpdate = true;
  }
  return mat;
}

/**
 * Extracts all mesh sub-parts (e.g. trunk + leaves on trees) from a loaded glTF/GLB
 * normalized to a shared targetHeight for high-performance InstancedMesh rendering.
 */
export function extractAllInstancedParts(
  asset: LoadedAsset,
  targetHeight: number,
  options: { foliage?: boolean; centerXZ?: boolean } = {}
): InstancedMeshPart[] {
  const meshes: THREE.Mesh[] = [];
  asset.scene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      if (m.geometry && m.geometry.attributes.position) meshes.push(m);
    }
  });
  if (!meshes.length) return [];

  const totalH = Math.max(0.001, asset.size.y);
  const scale = targetHeight / totalH;
  const yOffset = -asset.minY * scale;

  let cx = 0;
  let cz = 0;
  if (options.centerXZ) {
    const box = new THREE.Box3().setFromObject(asset.scene);
    const ctr = new THREE.Vector3();
    box.getCenter(ctr);
    cx = ctr.x;
    cz = ctr.z;
  }

  const parts: InstancedMeshPart[] = [];
  for (const mesh of meshes) {
    const geo = mesh.geometry.clone();
    geo.deleteAttribute("tangent");
    geo.deleteAttribute("uv1");
    geo.deleteAttribute("uv2");
    mesh.updateWorldMatrix(true, false);
    geo.applyMatrix4(mesh.matrixWorld);
    if (options.centerXZ) geo.translate(-cx, 0, -cz);
    const srcMat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
    if (!srcMat) continue;
    parts.push({
      geometry: geo,
      material: prepareMaterial(srcMat, !!options.foliage),
      scale,
      yOffset,
    });
  }
  return parts;
}

export function extractInstancedPart(
  asset: LoadedAsset,
  targetHeight: number,
  options: { foliage?: boolean } = {}
): InstancedMeshPart | null {
  const all = extractAllInstancedParts(asset, targetHeight, options);
  return all[0] ?? null;
}

/**
 * Clones a static glTF/GLB prop normalized to targetSize (using max dimension or height),
 * returning its Group and StandardMaterials.
 */
export function instantiateStaticModel(
  asset: LoadedAsset,
  targetSize: number,
  options: { centerY?: boolean; emissiveHex?: number; emissiveIntensity?: number } = {}
): { group: THREE.Group; mats: THREE.MeshStandardMaterial[] } {
  const clone = asset.scene.clone(true);
  const maxDim = Math.max(0.001, asset.size.x, asset.size.y, asset.size.z);
  const s = targetSize / maxDim;
  clone.scale.setScalar(s);
  if (options.centerY) {
    const box = new THREE.Box3().setFromObject(clone);
    const center = new THREE.Vector3();
    box.getCenter(center);
    clone.position.sub(center);
  } else {
    clone.position.y = -asset.minY * s;
  }

  const mats: THREE.MeshStandardMaterial[] = [];
  clone.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const applyMat = (src: THREE.Material) => {
      const cloned = src.clone();
      if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = cloned as THREE.MeshStandardMaterial;
        if (options.emissiveHex !== undefined) {
          std.emissive.setHex(options.emissiveHex);
          std.emissiveIntensity = options.emissiveIntensity ?? 1.2;
        }
        std.userData.base = std.emissive ? std.emissive.getHex() : 0;
        std.userData.baseI = std.emissiveIntensity ?? 1;
        mats.push(std);
      }
      return cloned;
    };
    if (Array.isArray(m.material)) m.material = m.material.map(applyMat);
    else if (m.material) m.material = applyMat(m.material);
  });

  const wrapper = new THREE.Group();
  wrapper.add(clone);
  return { group: wrapper, mats };
}

/**
 * Clones a rigged glTF character/creature scaled to targetHeight, with its feet at y = 0,
 * returning its AnimationMixer and StandardMaterials for hit-flash/emissive effects.
 */
export function instantiateRiggedModel(
  asset: LoadedAsset,
  targetHeight: number
): {
  group: THREE.Group;
  mats: THREE.MeshStandardMaterial[];
  mixer: THREE.AnimationMixer | null;
} {
  const clone = SkeletonUtils.clone(asset.scene) as THREE.Group;
  const h = Math.max(0.001, asset.size.y);
  const s = targetHeight / h;
  clone.scale.setScalar(s);
  clone.position.y = -asset.minY * s;

  const mats: THREE.MeshStandardMaterial[] = [];
  clone.traverse((c) => {
    const m = c as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    m.receiveShadow = true;
    const applyMat = (one: THREE.Material) => {
      const cloned = one.clone();
      if ((cloned as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
        const std = cloned as THREE.MeshStandardMaterial;
        std.userData.base = std.emissive ? std.emissive.getHex() : 0;
        std.userData.baseI = std.emissiveIntensity ?? 1;
        mats.push(std);
      }
      return cloned;
    };
    if (Array.isArray(m.material)) m.material = m.material.map(applyMat);
    else if (m.material) m.material = applyMat(m.material);
  });

  const wrapper = new THREE.Group();
  wrapper.add(clone);

  let mixer: THREE.AnimationMixer | null = null;
  if (asset.animations.length > 0) {
    mixer = new THREE.AnimationMixer(clone);
    const action = mixer.clipAction(asset.animations[0]);
    action.play();
  }

  return { group: wrapper, mats, mixer };
}

export const MODEL_PATHS = {
  grassClumps: "models/grass_clumps/standard/rbdoo_tier_2_nonUE.gltf",
  grassCluster: "models/grass_cluster/scene.gltf",
  cyclops: "models/cyclops/scene.gltf",
  insectoid: "models/insectoid/scene.gltf",
  grimhound: "models/grimhound/scene.gltf",
  alienRock: "models/alien_rock/scene.gltf",
  treeHq: "models/tree_hq/scene.gltf",
  treesPack: "models/trees_pack/scene.gltf",
  treeLog: "models/tree_log/Nordic_Forest_Tree_Log_Large_xiclaj1r_Mid.gltf",
  derelict: "models/derelict/scene.gltf",
  gunPistol: "models/gun_pistol/scene.gltf",
  gunRifle: "models/gun_rifle/scene.gltf",
  generator: "models/generator/scene.gltf",
  ruinColumn: "models/ruin_column/scene.gltf",
  ruinWall: "models/ruin_wall/Industrial_BrickRuin_Window_Brick_Straight_01_vdcjcfx_Mid.gltf",
  terrainGroundAlbedo: "models/terrain_ground/textures/Forest_European_Broadleaf_Ground_Rock_M_02_xlojbft_Mid_2K_albedo.jpeg",
  terrainGroundNormal: "models/terrain_ground/textures/Forest_European_Broadleaf_Ground_Rock_M_02_xlojbft_Mid_2K_normal.jpeg",
  terrainGroundOrm: "models/terrain_ground/textures/Forest_European_Broadleaf_Ground_Rock_M_02_xlojbft_Mid_2K_orm.png",
} as const;

export function preloadChapterModels(chapter: number): Promise<void> {
  const base = [MODEL_PATHS.gunPistol, MODEL_PATHS.derelict, MODEL_PATHS.generator];
  const byChapter: Record<number, string[]> = {
    0: [MODEL_PATHS.insectoid],
    1: [MODEL_PATHS.grimhound, MODEL_PATHS.insectoid, MODEL_PATHS.gunRifle],
    2: [MODEL_PATHS.cyclops, MODEL_PATHS.alienRock, MODEL_PATHS.insectoid, MODEL_PATHS.gunRifle],
    3: [MODEL_PATHS.insectoid, MODEL_PATHS.grimhound, MODEL_PATHS.ruinColumn, MODEL_PATHS.ruinWall, MODEL_PATHS.gunRifle],
  };
  const urls = [...base, ...(byChapter[chapter] ?? [])];
  return Promise.all(urls.map((u) => loadGltfAsset(u))).then(() => undefined);
}

export async function waitForChapterAssets(
  chapter: number,
  onProgress?: (pct: number, label: string) => void
): Promise<void> {
  const worldUrls = [
    MODEL_PATHS.treeHq,
    MODEL_PATHS.treesPack,
    MODEL_PATHS.grassClumps,
    MODEL_PATHS.grassCluster,
  ];
  const byChapter: Record<number, string[]> = {
    0: [MODEL_PATHS.derelict, MODEL_PATHS.generator, MODEL_PATHS.gunPistol, MODEL_PATHS.insectoid],
    1: [MODEL_PATHS.grimhound, MODEL_PATHS.insectoid, MODEL_PATHS.gunRifle],
    2: [MODEL_PATHS.cyclops, MODEL_PATHS.alienRock, MODEL_PATHS.insectoid, MODEL_PATHS.gunRifle],
    3: [MODEL_PATHS.insectoid, MODEL_PATHS.grimhound, MODEL_PATHS.ruinColumn, MODEL_PATHS.ruinWall, MODEL_PATHS.gunRifle],
  };
  const all = Array.from(new Set([...worldUrls, ...(byChapter[chapter] ?? [])]));
  const labels = [
    "STREAMING LUNAR TERRAIN...",
    "LOADING FOLIAGE & STRUCTURES...",
    "INITIALIZING PREDATOR RIGS...",
    "CALIBRATING LASER OPTICS...",
    "WARMING UP WEBGL SHADERS...",
  ];
  let done = 0;
  onProgress?.(10, labels[0]);
  const work = Promise.all(
    all.map((u) =>
      loadGltfAsset(u).then(() => {
        done++;
        const pct = Math.min(95, Math.round(10 + (done / all.length) * 85));
        const lbl = labels[Math.min(labels.length - 1, Math.floor((done / all.length) * labels.length))];
        onProgress?.(pct, lbl);
      })
    )
  );
  const timeout = new Promise<void>((r) => setTimeout(r, 4500));
  await Promise.race([work, timeout]);
  onProgress?.(100, "SECTOR READY");
}
