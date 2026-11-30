import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { CHAPTERS, WEAPONS, WEAPON_ORDER, unlockedWeapons, type WeaponId } from "./chapters";
import type { Callbacks, GraphicsSettings, LiveState, ObjectiveState, Snapshot, Stats } from "./types";
import { Sfx } from "./audio";
import {
  disposeObject,
  makeApex,
  makeBat,
  makeBeacon,
  makeBrute,
  makeEnergyCell,
  makeHound,
  makeMedkit,
  makeNest,
  makeObjectiveItem,
  makeStalker,
  makeWeaponModel,
  type Model,
  type WeaponModel,
} from "./models";
import { ARENA_ZONE, GEN_POS, HIVE_ZONE, WORLD_R, buildWorld, type World } from "./world";
import {
  MODEL_PATHS,
  instantiateRiggedModel,
  instantiateStaticModel,
  loadGltfAsset,
  preloadChapterModels,
  type LoadedAsset,
} from "./assets";

type Kind = "hound" | "bat" | "stalker" | "brute" | "apex" | "nest";

interface Enemy {
  id: number;
  kind: Kind;
  model: Model;
  mixer?: THREE.AnimationMixer | null;
  obj: THREE.Group;
  hp: number;
  maxHp: number;
  hitR: number;
  hitY: number;
  radius: number;
  speed: number;
  state: string;
  t: number;
  cd: number;
  attackCd: number;
  flash: number;
  phase: number;
  dead: boolean;
  deathT: number;
  dir: THREE.Vector3;
  start: THREE.Vector3;
  done: boolean;
  frozen: boolean;
  stagger: number;
  p2: boolean;
  fired: boolean;
  spawnT: number;
  lightIdx: number;
  orbitDir: number;
  invuln: boolean;
}

interface Item {
  kind: "cell" | "shard";
  obj: THREE.Group;
  taken: boolean;
}

interface Pickup {
  kind: "energy" | "health";
  obj: THREE.Object3D;
  life: number;
  t: number;
}

interface Orb {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  dmg: number;
}

interface BeamFx {
  grp: THREE.Group;
  mats: THREE.MeshBasicMaterial[];
  life: number;
  max: number;
}

const UP = new THREE.Vector3(0, 1, 0);
const EYE = 1.7;

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
function angLerp(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class Engine {
  private container: HTMLElement;
  private cb: Callbacks;
  renderer: THREE.WebGLRenderer;
  private canvas: HTMLCanvasElement;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private world: World;
  sfx = new Sfx();

  private hemi: THREE.HemisphereLight;
  private moon: THREE.DirectionalLight;
  private flash: THREE.SpotLight;
  private flashTarget = new THREE.Object3D();
  private muzzleLight: THREE.PointLight;
  private pool: THREE.PointLight[] = [];
  private gunPivot = new THREE.Group();
  private guns: Record<string, WeaponModel> = {};

  // state
  private raf = 0;
  private last = 0;
  private time = 0;
  private clockT = 0;
  private running = false;
  private paused = true;
  private cinematic = true;
  private cineChapter = 0;
  private finishing = false;
  private dead = false;
  private fallback = false;
  private everLocked = false;
  private lockedAt = 0;
  private rightDrag = false;
  private firing = false;
  private keys = new Set<string>();
  private interact = false;
  private queue: { t: number; fn: () => void }[] = [];

  private p = {
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    y: 0,
    vy: 0,
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    energy: 100,
    maxEnergy: 160,
    battery: 100,
    flashOn: true,
    flashLocked: false,
    stamina: 100,
    sprintLock: false,
    inv: 0,
    stepD: 0,
    bob: 0,
    recoil: 0,
    swap: 0,
  };
  private weapon: WeaponId = "pulse";
  private unlocked: WeaponId[] = ["pulse"];
  private wCd = 0;

  private chapter = 0;
  private prog: number[] = [];
  private enemies: Enemy[] = [];
  private items: Item[] = [];
  private pickups: Pickup[] = [];
  private orbs: Orb[] = [];
  private beams: BeamFx[] = [];
  private nextId = 1;
  private installed = false;
  private rebootStarted = false;
  private rebootT = 0;
  private stalkersSpawned = 0;
  private spawnTimer = 0;
  private batTimer = 0;
  private beacon: THREE.Group | null = null;
  private beaconPos = new THREE.Vector3();
  private extractWave = 0;
  private nestsDown = 0;
  private lightningT = 0;
  private lightningNext = 6;
  private lightningSeq = 0;
  private warnT = 0;
  private telegraph: THREE.Group;
  private hbT = 0;
  private danger = 0;
  private shake = 0;
  private stats: Stats = { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0 };
  private hitSeq = 0;
  private killSeq = 0;
  private hurtSeq = 0;
  private hurtAngle = 0;
  private snapT = 0;
  private whisperT = 5;

  // particles
  private PN = 600;
  private pPos: Float32Array;
  private pCol: Float32Array;
  private pBase: Float32Array;
  private pVel: Float32Array;
  private pLife: Float32Array;
  private pMax: Float32Array;
  private pGrav: Float32Array;
  private pCursor = 0;
  private pts: THREE.Points;
  private spores: THREE.Points;
  private sporePos: Float32Array;

  // atmosphere
  private atm = {
    fog: new THREE.Color(0x060a14),
    density: 0.019,
    hemiSky: new THREE.Color(0x4b66a8),
    hemiGround: new THREE.Color(0x15121c),
    hemi: 0.75,
    moonColor: new THREE.Color(0x8fa8ff),
    moon: 0.8,
  };
  private tgt = {
    fog: new THREE.Color(),
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    moonColor: new THREE.Color(),
    density: 0.019,
    hemi: 0.75,
    moon: 0.8,
  };

  live: LiveState = { px: 0, pz: 0, yaw: 0, targets: [], enemies: [], time: 0 };

  private beamGeo = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
  private orbGeo = new THREE.SphereGeometry(0.38, 12, 10);
  private orbMat = new THREE.MeshBasicMaterial({ color: 0xff4df0 });
  private orbHalo = new THREE.MeshBasicMaterial({ color: 0xc24dff, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  private onContextMenu = (e: MouseEvent) => e.preventDefault();
  private onContextLost = (e: Event) => e.preventDefault();
  private chirpTimer = 6;
  private fpsCap: 0 | 30 | 60 = 0;
  private fps = 60;
  private envTex: THREE.Texture | null = null;
  private touchMove = { x: 0, y: 0 };
  private touchSprint = false;
  private _v1 = new THREE.Vector3();
  private _v2 = new THREE.Vector3();
  private _v3 = new THREE.Vector3();
  private rigged: {
    cyclops: LoadedAsset | null;
    insectoid: LoadedAsset | null;
    grimhound: LoadedAsset | null;
    alienRock: LoadedAsset | null;
  } = { cyclops: null, insectoid: null, grimhound: null, alienRock: null };

  constructor(container: HTMLElement, cb: Callbacks) {
    this.container = container;
    this.cb = cb;
    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.95));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = false;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.25;
    this.canvas = this.renderer.domElement;
    this.canvas.style.display = "block";
    this.canvas.style.width = "100%";
    this.canvas.style.height = "100%";
    container.appendChild(this.canvas);

    this.camera = new THREE.PerspectiveCamera(76, w / h, 0.1, 85);
    this.camera.rotation.order = "YXZ";
    this.scene.add(this.camera);
    this.scene.fog = new THREE.FogExp2(0x060a14, 0.015);
    this.scene.background = new THREE.Color(0x060a14);

    // lights
    this.hemi = new THREE.HemisphereLight(0x6b88cc, 0x1d1928, 1.2);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(0xa4bcff, 1.15);
    this.moon.position.set(-40, 70, -50);
    this.moon.castShadow = false;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.camera.left = -85;
    this.moon.shadow.camera.right = 85;
    this.moon.shadow.camera.top = 85;
    this.moon.shadow.camera.bottom = -85;
    this.moon.shadow.camera.near = 10;
    this.moon.shadow.camera.far = 200;
    this.moon.shadow.bias = -0.0006;
    this.scene.add(this.moon);
    const visorFill = new THREE.PointLight(0x8bb8ff, 1.35, 14, 1.4);
    visorFill.position.set(0, 0.1, 0);
    this.camera.add(visorFill);
    this.flash = new THREE.SpotLight(0xdfeaff, 0, 62, 0.54, 0.62, 1.35);
    this.flash.position.set(0.18, -0.12, 0);
    this.flash.castShadow = false;
    this.flash.shadow.mapSize.set(1024, 1024);
    this.flash.shadow.camera.near = 0.6;
    this.flash.shadow.camera.far = 55;
    this.flash.shadow.bias = -0.0004;
    this.flash.shadow.normalBias = 0.05;
    this.flashTarget.position.set(0, 0, -10);
    this.flash.target = this.flashTarget;
    this.camera.add(this.flash, this.flashTarget);
    this.muzzleLight = new THREE.PointLight(0x22e5ff, 0, 14, 2);
    this.muzzleLight.position.set(0.2, -0.1, -1.0);
    this.camera.add(this.muzzleLight);
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 34, 2);
      this.scene.add(l);
      this.pool.push(l);
    }

    this.world = buildWorld(this.scene);
    preloadChapterModels(0);
    void loadGltfAsset(MODEL_PATHS.cyclops).then((a) => (this.rigged.cyclops = a));
    void loadGltfAsset(MODEL_PATHS.insectoid).then((a) => (this.rigged.insectoid = a));
    void loadGltfAsset(MODEL_PATHS.grimhound).then((a) => (this.rigged.grimhound = a));
    void loadGltfAsset(MODEL_PATHS.alienRock).then((a) => (this.rigged.alienRock = a));

    // Swap first-person weapons with real Fab sci-fi gun glTFs once loaded
    const swapGun = (id: WeaponId, url: string, size: number, muzzleZ: number, tint = false) => {
      void loadGltfAsset(url).then((asset) => {
        if (!asset) return;
        const wm = this.guns[id];
        if (!wm) return;
        const built = instantiateStaticModel(
          asset,
          size,
          tint ? { centerY: true, emissiveHex: WEAPONS[id].color, emissiveIntensity: 0.35 } : { centerY: true }
        );
        built.group.rotation.y = Math.PI / 2;
        built.group.traverse((o) => ((o as THREE.Mesh).frustumCulled = false));
        wm.group.clear();
        wm.muzzle.position.set(0, 0.04, muzzleZ);
        wm.group.add(built.group, wm.muzzle);
      });
    };
    swapGun("pulse", MODEL_PATHS.gunPistol, 0.32, -0.28, false);
    swapGun("arc", MODEL_PATHS.gunRifle, 0.52, -0.42, true);
    swapGun("scorch", MODEL_PATHS.gunRifle, 0.56, -0.45, true);
    swapGun("rail", MODEL_PATHS.gunRifle, 0.60, -0.48, true);

    // weapons
    this.gunPivot.position.set(0.26, -0.24, -0.58);
    this.camera.add(this.gunPivot);
    for (const id of WEAPON_ORDER) {
      const wm = makeWeaponModel(id, WEAPONS[id].color);
      wm.group.traverse((o) => ((o as THREE.Mesh).frustumCulled = false));
      wm.group.visible = false;
      this.gunPivot.add(wm.group);
      this.guns[id] = wm;
    }
    this.gunPivot.visible = false;

    // telegraph decal
    this.telegraph = new THREE.Group();
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(1, 48),
      new THREE.MeshBasicMaterial({ color: 0xff2030, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.93, 1, 48),
      new THREE.MeshBasicMaterial({ color: 0xff5060, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    disc.rotation.x = ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.01;
    this.telegraph.add(disc, ring);
    this.telegraph.position.y = 0.08;
    this.telegraph.visible = false;
    this.scene.add(this.telegraph);

    // particles
    const N = this.PN;
    this.pPos = new Float32Array(N * 3).fill(-9999);
    this.pCol = new Float32Array(N * 3);
    this.pBase = new Float32Array(N * 3);
    this.pVel = new Float32Array(N * 3);
    this.pLife = new Float32Array(N);
    this.pMax = new Float32Array(N).fill(1);
    this.pGrav = new Float32Array(N);
    const pg = new THREE.BufferGeometry();
    pg.setAttribute("position", new THREE.BufferAttribute(this.pPos, 3));
    pg.setAttribute("color", new THREE.BufferAttribute(this.pCol, 3));
    const spriteTex = this.softSprite();
    this.pts = new THREE.Points(
      pg,
      new THREE.PointsMaterial({ size: 0.5, map: spriteTex, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
    );
    this.pts.frustumCulled = false;
    this.scene.add(this.pts);

    const SN = 280;
    this.sporePos = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) {
      this.sporePos[i * 3] = rand(-30, 30);
      this.sporePos[i * 3 + 1] = rand(0.3, 9);
      this.sporePos[i * 3 + 2] = rand(-30, 30);
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute("position", new THREE.BufferAttribute(this.sporePos, 3));
    this.spores = new THREE.Points(
      sg,
      new THREE.PointsMaterial({ size: 0.16, map: spriteTex, color: 0x6affd8, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
    );
    this.spores.frustumCulled = false;
    this.scene.add(this.spores);

    this.setCinematic(0);

    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("mousemove", this.onMouseMove);
    window.addEventListener("mousedown", this.onMouseDown);
    window.addEventListener("mouseup", this.onMouseUp);
    this.canvas.addEventListener("contextmenu", this.onContextMenu);
    this.canvas.addEventListener("webglcontextlost", this.onContextLost);
    window.addEventListener("wheel", this.onWheel, { passive: true });
    document.addEventListener("pointerlockchange", this.onLockChange);
    document.addEventListener("pointerlockerror", this.onLockError);

    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ------------------------------------------------------------------ public API
  setCinematic(chapter: number) {
    this.running = false;
    this.cinematic = true;
    this.cineChapter = chapter;
    preloadChapterModels(chapter);
    this.setAtmosphere(chapter, true);
    this.gunPivot.visible = false;
    this.clearEntities();
    this.world.generator.setPowered(chapter > 0);
    this.flash.intensity = 0;
    this.telegraph.visible = false;
  }

  startChapter(index: number) {
    this.sfx.init();
    preloadChapterModels(index);
    this.clearEntities();
    this.chapter = index;
    const def = CHAPTERS[index];
    this.cinematic = false;
    this.running = true;
    this.finishing = false;
    this.dead = false;
    this.paused = true;
    this.queue = [];
    this.prog = def.objectives.map(() => 0);
    this.installed = false;
    this.rebootStarted = false;
    this.rebootT = 0;
    this.stalkersSpawned = 0;
    this.nestsDown = 0;
    this.extractWave = 0;
    this.spawnTimer = 4;
    this.batTimer = 12;
    this.lightningNext = 5;
    this.warnT = 0;
    this.stats = { kills: 0, shots: 0, hits: 0, time: 0, deaths: this.stats.deaths };

    const p = this.p;
    p.pos.set(def.start[0], EYE, def.start[1]);
    p.vel.set(0, 0, 0);
    p.y = 0;
    p.vy = 0;
    p.yaw = def.startYaw;
    p.pitch = 0;
    p.hp = p.maxHp;
    p.energy = Math.max(p.energy, 100);
    p.battery = 100;
    p.flashOn = true;
    p.flashLocked = false;
    p.stamina = 100;
    p.inv = 1.5;
    this.unlocked = unlockedWeapons(index);
    this.setWeapon(this.unlocked[this.unlocked.length - 1], true);
    this.gunPivot.visible = true;
    this.setAtmosphere(index, true);
    this.world.generator.setPowered(index > 0);
    this.pool.forEach((l) => (l.intensity = 0));

    this.setupChapter(index);
    this.updateCamera(0);
  }

  lock() {
    this.sfx.init();
    try {
      const r = this.canvas.requestPointerLock() as unknown;
      if (r instanceof Promise) r.catch(() => undefined);
    } catch {
      /* ignore */
    }
  }

  resume() {
    if (!this.running || this.dead) return;
    this.sfx.init();
    if (this.fallback) {
      this.paused = false;
      this.cb.onResume();
    } else this.lock();
  }

  enterTouchMode() {
    if (!this.running || this.dead) return;
    this.sfx.init();
    this.fallback = true;
    this.paused = false;
    this.cb.onResume();
  }

  setTouchMove(x: number, y: number) {
    this.touchMove.x = clamp(x, -1, 1);
    this.touchMove.y = clamp(y, -1, 1);
  }

  addTouchLook(dx: number, dy: number) {
    if (!this.running || this.paused) return;
    const s = 0.0042;
    this.p.yaw -= dx * s;
    this.p.pitch = clamp(this.p.pitch - dy * s, -1.45, 1.45);
  }

  setTouchFire(down: boolean) {
    this.sfx.init();
    this.firing = down;
  }

  setTouchSprint(down: boolean) {
    this.touchSprint = down;
  }

  triggerJump() {
    if (this.running && !this.paused && this.p.y <= 0.001) this.p.vy = 7.2;
  }

  triggerInteract() {
    if (this.running && !this.paused) this.interact = true;
  }

  triggerFlash() {
    if (this.running && !this.paused) this.toggleFlash();
  }

  cycleWeapon(dir = 1) {
    if (!this.running || this.paused) return;
    const list = WEAPON_ORDER.filter((w) => this.unlocked.includes(w));
    const i = list.indexOf(this.weapon);
    const n = list[(i + dir + list.length) % list.length];
    this.setWeapon(n);
  }

  private tryExitPointerLock() {
    try {
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    } catch {
      /* ignore */
    }
  }

  pause() {
    if (!this.running || this.paused) return;
    this.paused = true;
    this.firing = false;
    this.tryExitPointerLock();
    this.cb.onPause();
  }

  setMuted(m: boolean) {
    this.sfx.setMuted(m);
  }

  setGraphics(s: GraphicsSettings) {
    this.fpsCap = s.fpsCap;
    const pr =
      s.quality === "low"
        ? 0.7
        : s.quality === "medium"
        ? 0.95
        : s.quality === "high"
        ? Math.min(window.devicePixelRatio, 1.25)
        : Math.min(window.devicePixelRatio, 1.5);
    this.renderer.setPixelRatio(pr);
    this.camera.far = s.quality === "low" ? 55 : s.quality === "medium" ? 85 : s.quality === "high" ? 115 : 150;
    this.camera.updateProjectionMatrix();
    this.spores.visible = s.quality !== "low";
    const shadows = s.quality === "high" || s.quality === "ultra";
    this.renderer.shadowMap.enabled = shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.flash.castShadow = shadows;
    this.moon.castShadow = s.quality === "ultra";
    this.renderer.toneMappingExposure = s.quality === "ultra" ? 1.42 : s.quality === "high" ? 1.32 : 1.25;
    if (shadows) {
      if (!this.envTex) {
        const pmrem = new THREE.PMREMGenerator(this.renderer);
        const roomEnv = new RoomEnvironment();
        this.envTex = pmrem.fromScene(roomEnv, 0.04).texture;
        roomEnv.dispose();
        pmrem.dispose();
      }
      this.scene.environment = this.envTex;
      this.scene.environmentIntensity = s.quality === "ultra" ? 0.55 : 0.38;
    } else {
      this.scene.environment = null;
    }
  }

  getStats(): Stats {
    return { ...this.stats };
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("wheel", this.onWheel);
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.onBlur);
    document.removeEventListener("mousemove", this.onMouseMove);
    window.removeEventListener("mouseup", this.onMouseUp);
    window.removeEventListener("mousedown", this.onMouseDown);
    document.removeEventListener("pointerlockchange", this.onLockChange);
    document.removeEventListener("pointerlockerror", this.onLockError);
    this.canvas.removeEventListener("contextmenu", this.onContextMenu);
    this.canvas.removeEventListener("webglcontextlost", this.onContextLost);
    this.tryExitPointerLock();
    this.clearEntities();
    this.sfx.dispose();
    disposeObject(this.scene);
    this.beamGeo.dispose();
    this.orbGeo.dispose();
    this.orbMat.dispose();
    this.orbHalo.dispose();
    this.envTex?.dispose();
    this.renderer.dispose();
    if (this.canvas.parentElement === this.container) this.container.removeChild(this.canvas);
  }

  // ------------------------------------------------------------------ input
  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private onBlur = () => {
    this.keys.clear();
    this.firing = false;
    if (this.running && !this.paused) this.pause();
  };

  private onKeyDown = (e: KeyboardEvent) => {
    if (!this.running) return;
    if (["Space", "Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    if (this.paused) return;
    this.keys.add(e.code);
    switch (e.code) {
      case "KeyF":
        this.toggleFlash();
        break;
      case "KeyE":
        this.interact = true;
        break;
      case "Digit1":
      case "Digit2":
      case "Digit3":
      case "Digit4": {
        const id = WEAPON_ORDER[parseInt(e.code.slice(5), 10) - 1];
        if (this.unlocked.includes(id)) this.setWeapon(id);
        break;
      }
      case "KeyP":
      case "Escape":
        if (this.fallback) this.pause();
        else if (e.code === "KeyP") this.pause();
        break;
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.running || this.paused) return;
    if (document.pointerLockElement === this.canvas || (this.fallback && this.rightDrag)) {
      // ignore the spurious jump some browsers report right after pointer lock engages
      if (performance.now() - this.lockedAt < 250) return;
      if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
      const s = 0.0022;
      this.p.yaw -= e.movementX * s;
      this.p.pitch = clamp(this.p.pitch - e.movementY * s, -1.45, 1.45);
    }
  };

  private onMouseDown = (e: MouseEvent) => {
    if (!this.running || this.paused) return;
    if (e.button === 0) this.firing = true;
    if (e.button === 2) this.rightDrag = true;
  };

  private onMouseUp = (e: MouseEvent) => {
    if (e.button === 0) this.firing = false;
    if (e.button === 2) this.rightDrag = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (!this.running || this.paused) return;
    const list = WEAPON_ORDER.filter((w) => this.unlocked.includes(w));
    const i = list.indexOf(this.weapon);
    const n = list[(i + (e.deltaY > 0 ? 1 : -1) + list.length) % list.length];
    this.setWeapon(n);
  };

  private onLockChange = () => {
    const locked = document.pointerLockElement === this.canvas;
    if (locked) {
      this.lockedAt = performance.now();
      this.everLocked = true;
      this.fallback = false;
      if (this.running && !this.dead && !this.finishing && this.paused) {
        this.paused = false;
        this.cb.onResume();
      }
    } else if (this.running && !this.paused && !this.fallback) {
      this.paused = true;
      this.firing = false;
      this.keys.clear();
      this.cb.onPause();
    }
  };

  private onLockError = () => {
    if (!this.running) return;
    if (!this.everLocked) {
      this.fallback = true;
      if (this.paused && !this.dead) {
        this.paused = false;
        this.cb.onResume();
      }
    } else {
      this.paused = true;
      this.cb.onPause();
    }
  };

  private toggleFlash() {
    const p = this.p;
    if (p.flashLocked) return;
    p.flashOn = !p.flashOn;
    this.sfx.flashClick(p.flashOn);
  }

  private setWeapon(id: WeaponId, silent = false) {
    this.weapon = id;
    for (const k of WEAPON_ORDER) this.guns[k].group.visible = k === id;
    this.p.swap = 1;
    this.muzzleLight.color.setHex(WEAPONS[id].color);
    if (!silent) this.sfx.swap();
  }

  // ------------------------------------------------------------------ helpers
  private later(delay: number, fn: () => void) {
    this.queue.push({ t: this.time + delay, fn });
  }

  private say(text: string, speaker = "ECHO") {
    this.cb.onRadio({ speaker, text });
  }

  private toast(title: string, text: string | undefined, kind: "info" | "good" | "bad" | "warn" = "info") {
    this.cb.onToast({ title, text, kind });
  }

  private softSprite() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d")!;
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.4, "rgba(255,255,255,0.5)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }

  private clear(x: number, z: number, r: number) {
    for (const o of this.world.obstacles) if (Math.hypot(o.x - x, o.z - z) < o.r + r) return false;
    return true;
  }

  private findClear(x: number, z: number, r = 3): THREE.Vector3 {
    for (let k = 0; k < 40; k++) {
      const a = k * 2.4;
      const d = k * 0.9;
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      if (this.clear(px, pz, r)) return new THREE.Vector3(px, 0, pz);
    }
    return new THREE.Vector3(x, 0, z);
  }

  private resolve(pos: THREE.Vector3, rad: number) {
    const obs = this.world.obstacles;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < obs.length; i++) {
        const o = obs[i];
        const dx = pos.x - o.x;
        const dz = pos.z - o.z;
        const m = o.r + rad;
        const d2 = dx * dx + dz * dz;
        if (d2 < m * m && d2 > 1e-6) {
          const d = Math.sqrt(d2);
          const push = m - d;
          pos.x += (dx / d) * push;
          pos.z += (dz / d) * push;
        }
      }
    }
    const rr = Math.hypot(pos.x, pos.z);
    if (rr > WORLD_R) {
      pos.x *= WORLD_R / rr;
      pos.z *= WORLD_R / rr;
    }
  }

  private forward(out = new THREE.Vector3()) {
    const { yaw, pitch } = this.p;
    const cp = Math.cos(pitch);
    return out.set(-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
  }

  private spawnPoint(minD: number, maxD: number, bias = 0.65): THREE.Vector3 {
    const p = this.p.pos;
    for (let tries = 0; tries < 16; tries++) {
      let a = Math.random() * Math.PI * 2;
      if (Math.random() < bias) a = Math.atan2(Math.cos(this.p.yaw), Math.sin(this.p.yaw)) + (Math.random() - 0.5) * 2.4;
      const d = rand(minD, maxD);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (Math.hypot(x, z) > WORLD_R - 3) continue;
      if (!this.clear(x, z, 1.5)) continue;
      return new THREE.Vector3(x, 0, z);
    }
    const a = Math.random() * Math.PI * 2;
    return new THREE.Vector3(clamp(p.x + Math.cos(a) * minD, -80, 80), 0, clamp(p.z + Math.sin(a) * minD, -80, 80));
  }

  private count(kind: Kind) {
    let n = 0;
    for (const e of this.enemies) if (e.kind === kind && !e.dead) n++;
    return n;
  }

  // ------------------------------------------------------------------ chapter setup
  private clearEntities() {
    for (const e of this.enemies) {
      this.scene.remove(e.obj);
      disposeObject(e.obj);
    }
    this.enemies = [];
    for (const i of this.items) {
      this.scene.remove(i.obj);
      disposeObject(i.obj);
    }
    this.items = [];
    for (const k of this.pickups) {
      this.scene.remove(k.obj);
      disposeObject(k.obj);
    }
    this.pickups = [];
    for (const o of this.orbs) {
      this.scene.remove(o.mesh);
    }
    this.orbs = [];
    for (const b of [...this.beams]) this.freeBeam(b);
    this.beams = [];
    if (this.beacon) {
      this.scene.remove(this.beacon);
      disposeObject(this.beacon);
      this.beacon = null;
    }
    this.pLife.fill(0);
    this.pPos.fill(-9999);
  }

  private placeItems(kind: "cell" | "shard", n: number, color: number) {
    const placed: THREE.Vector3[] = [];
    const start = this.p.pos;
    for (let i = 0; i < n; i++) {
      let best: THREE.Vector3 | null = null;
      for (let tries = 0; tries < 80 && !best; tries++) {
        let x: number, z: number;
        if (kind === "cell") {
          const a = (i / n) * Math.PI * 2 + 0.6 + rand(-0.45, 0.45);
          const d = rand(28, 60);
          x = Math.cos(a) * d;
          z = Math.sin(a) * d;
        } else {
          const a = Math.random() * Math.PI * 2;
          const d = Math.sqrt(Math.random()) * 80;
          x = Math.cos(a) * d;
          z = Math.sin(a) * d;
        }
        if (Math.hypot(x, z) > 84) continue;
        if (Math.hypot(x - HIVE_ZONE.x, z - HIVE_ZONE.z) < HIVE_ZONE.r + 4) continue;
        if (Math.hypot(x - ARENA_ZONE.x, z - ARENA_ZONE.z) < ARENA_ZONE.r) continue;
        if (!this.clear(x, z, 3)) continue;
        if (kind === "shard") {
          if (Math.hypot(x - start.x, z - start.z) < 26) continue;
          if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < 34)) continue;
        } else if (Math.hypot(x, z) < 26) continue;
        best = new THREE.Vector3(x, 0, z);
      }
      const pos = best ?? this.findClear(rand(-40, 40), rand(-40, 40));
      placed.push(pos);
      const obj = makeObjectiveItem(kind, color);
      obj.position.copy(pos);
      this.scene.add(obj);
      this.items.push({ kind, obj, taken: false });
    }
  }

  private setupChapter(i: number) {
    const def = CHAPTERS[i];
    const radio = (d: number, t: string) => this.later(d, () => this.say(t));
    this.toast(`CHAPTER ${def.id}`, def.title, "info");
    // Place 6 world medkits across the chapter so players can heal while exploring
    for (let m = 0; m < 6; m++) {
      const ang = (m / 6) * Math.PI * 2 + 0.4;
      const dist = 18 + (m % 3) * 18;
      const spot = this.findClear(def.start[0] * 0.35 + Math.cos(ang) * dist, def.start[1] * 0.35 + Math.sin(ang) * dist, 1.5);
      this.dropPickup("health", spot.x, spot.z, 9999);
    }
    if (i === 0) {
      this.placeItems("cell", 3, 0x22e5ff);
      radio(1.5, "Captain, can you hear me? It's ECHO. Main power is dead and the generator is cold. I can see three power cells flung across the wreck field.");
      radio(9, "Follow the cyan beams and the diamond markers on your compass. Walk into a cell to pick it up. Left click fires your pulse pistol.");
      radio(18, "Something is moving out there. Press F to toggle your flashlight. Stay sharp.");
    } else if (i === 1) {
      this.placeItems("shard", 4, 0xb45cff);
      radio(1.5, "Power is back, Captain. I'm picking up a distress signal, but it's split into four encrypted shards out in the forest. Follow the violet beams.");
      radio(10, "Warning: something in these woods is hunting by heartbeat. Whatever you do, keep that flashlight on.");
    } else if (i === 2) {
      const angles = [0.26, 1.75, 4.45];
      angles.forEach((a, k) => {
        const e = this.spawnEnemy("nest", HIVE_ZONE.x + Math.cos(a) * 16, HIVE_ZONE.z + Math.sin(a) * 16);
        e.lightIdx = k;
        e.start.set(HIVE_ZONE.x + Math.cos(a) * 16, 0, HIVE_ZONE.z + Math.sin(a) * 16);
        const l = this.pool[k];
        l.color.setHex(0xff2030);
        l.position.set(e.start.x, 2.5, e.start.z);
        l.intensity = 90;
        const beam = new THREE.Mesh(
          new THREE.CylinderGeometry(0.5, 0.5, 70, 10, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })
        );
        beam.position.y = 35;
        e.obj.add(beam);
      });
      radio(1.5, "The Hive. ECHO scans show three Nests feeding on this crater. Destroy them and the horde stops growing.");
      radio(9, "Shoot the glowing eggs until they burst. They'll keep spawning Hounds, and something big is guarding them.");
    } else {
      const apex = this.spawnEnemy("apex", ARENA_ZONE.x, ARENA_ZONE.z);
      apex.state = "rise";
      apex.t = 4;
      apex.invuln = true;
      apex.obj.position.y = -9;
      this.shake = 1.2;
      this.sfx.thunder();
      radio(1.2, "Captain... the ground is splitting open. That's the thing that's been calling the others.");
      radio(8, "It spits plasma and leaps to crush you. Keep moving, strafe the orbs, and run from the dark circle on the ground.");
    }
  }

  // ------------------------------------------------------------------ enemies
  private spawnEnemy(kind: Kind, x: number, z: number): Enemy {
    let model: Model;
    let mixer: THREE.AnimationMixer | null = null;
    let hp = 40,
      hitR = 0.75,
      hitY = 0.85,
      speed = 8,
      radius = 0.5;
    const useRig = (asset: LoadedAsset | null, h: number): Model | null => {
      if (!asset) return null;
      const rig = instantiateRiggedModel(asset, h);
      mixer = rig.mixer;
      return { group: rig.group, mats: rig.mats, legs: [], arms: [], wings: [], extra: {} };
    };
    switch (kind) {
      case "hound":
        model = useRig(this.rigged.insectoid, 1.45) ?? makeHound();
        hp = 32;
        speed = rand(5.6, 6.8);
        break;
      case "bat":
        model = useRig(this.rigged.insectoid, 1.15) ?? makeBat();
        hp = 16;
        hitR = 0.65;
        hitY = 0;
        speed = 7.0;
        radius = 0.3;
        break;
      case "stalker":
        model = useRig(this.rigged.grimhound, 2.75) ?? makeStalker();
        hp = 135;
        hitR = 1.05;
        hitY = 1.7;
        speed = 7.2;
        radius = 0.5;
        break;
      case "brute":
        model = useRig(this.rigged.cyclops, 3.8) ?? makeBrute();
        hp = 280;
        hitR = 1.55;
        hitY = 2.0;
        speed = 3.6;
        radius = 1.2;
        break;
      case "apex":
        model = useRig(this.rigged.insectoid, 8.2) ?? makeApex();
        hp = 1350;
        hitR = 4.0;
        hitY = 4.4;
        speed = 4.1;
        radius = 3.2;
        break;
      default: {
        if (this.rigged.alienRock) {
          const built = instantiateStaticModel(this.rigged.alienRock, 3.8, {
            emissiveHex: 0xff2a3a,
            emissiveIntensity: 0.95,
          });
          model = { group: built.group, mats: built.mats, legs: [], arms: [], wings: [], extra: {} };
        } else {
          model = makeNest();
        }
        hp = 180;
        hitR = 2.1;
        hitY = 1.0;
        speed = 0;
        radius = 2.2;
        break;
      }
    }
    const obj = model.group;
    obj.position.set(x, kind === "bat" ? rand(3, 5) : 0, z);
    obj.rotation.y = Math.random() * 6.28;
    obj.traverse((o) => {
      (o as THREE.Mesh).frustumCulled = false;
    });
    this.scene.add(obj);
    const e: Enemy = {
      id: this.nextId++,
      kind,
      model,
      mixer,
      obj,
      hp,
      maxHp: hp,
      hitR,
      hitY,
      radius,
      speed,
      state: kind === "bat" ? "circle" : kind === "brute" ? "walk" : kind === "apex" ? "chase" : "run",
      t: rand(1.5, 3),
      cd: rand(0.3, 1.5),
      attackCd: 0,
      flash: 0,
      phase: Math.random() * 6.28,
      dead: false,
      deathT: 0,
      dir: new THREE.Vector3(),
      start: new THREE.Vector3(),
      done: false,
      frozen: false,
      stagger: 0,
      p2: false,
      fired: false,
      spawnT: rand(2, 4),
      lightIdx: -1,
      orbitDir: Math.random() < 0.5 ? -1 : 1,
      invuln: false,
    };
    this.enemies.push(e);
    return e;
  }

  private hurtEnemy(e: Enemy, dmg: number, at: THREE.Vector3, color: number) {
    if (e.dead || e.invuln) return;
    if (e.kind === "brute" && e.state === "stun") dmg *= 1.5;
    e.hp -= dmg;
    e.flash = 0.09;
    this.hitSeq++;
    this.stats.hits++;
    this.sfx.hit();
    this.burst(at, color, 6, 5, 0.35, 6);
    const ichor =
      e.kind === "stalker" ? 0x6affff : e.kind === "brute" ? 0xff8a20 : e.kind === "bat" || e.kind === "apex" ? 0xc24dff : 0xff2a4a;
    this.burst(at, ichor, 5, 4.2, 0.45, 12);
    if (e.kind === "stalker") e.stagger = Math.max(e.stagger, 0.25);
    if (e.hp <= 0) this.killEnemy(e);
  }

  private killEnemy(e: Enemy, silent = false) {
    if (e.dead) return;
    e.dead = true;
    e.hp = 0;
    e.deathT = 0;
    const c = new THREE.Vector3(e.obj.position.x, e.obj.position.y + e.hitY, e.obj.position.z);
    if (silent) {
      this.burst(c, 0xffffff, 12, 6, 0.6, 0);
      return;
    }
    this.stats.kills++;
    this.killSeq++;
    this.sfx.kill();
    const big = e.kind === "brute" || e.kind === "apex" || e.kind === "nest";
    const col = e.kind === "nest" ? 0xff2030 : e.kind === "stalker" ? 0xc8f4ff : e.kind === "apex" ? 0xc24dff : e.kind === "brute" ? 0xff8a20 : 0xff3a3a;
    this.burst(c, col, big ? 70 : 22, big ? 14 : 8, big ? 1.1 : 0.7, 4);
    if (big) {
      this.sfx.explosion();
      this.shake = Math.max(this.shake, e.kind === "apex" ? 1.2 : 0.6);
    }
    if (e.lightIdx >= 0) this.pool[e.lightIdx].intensity = 0;
    // loot
    const r = Math.random();
    const drops = e.kind === "apex" ? 0 : big ? 3 : r < 0.36 ? 1 : r < 0.5 ? 1 : 0;
    for (let k = 0; k < drops; k++) {
      const kind: "energy" | "health" = big ? (k === 0 ? "health" : "energy") : r < 0.36 ? "energy" : "health";
      this.dropPickup(kind, e.obj.position.x + rand(-1.2, 1.2), e.obj.position.z + rand(-1.2, 1.2));
    }
    this.onEnemyKilled(e);
  }

  private dropPickup(kind: "energy" | "health", x: number, z: number, life = 45) {
    const obj = kind === "energy" ? makeEnergyCell() : makeMedkit();
    obj.position.set(x, 0, z);
    this.scene.add(obj);
    this.pickups.push({ kind, obj, life, t: Math.random() * 6 });
  }

  private onEnemyKilled(e: Enemy) {
    const c = this.chapter;
    if (c === 1 && e.kind === "stalker") {
      this.addProg(1, 1);
      this.say(this.prog[1] >= 2 ? "That's both of them. The signal is almost decoded." : "It's down! But I'm detecting another heartbeat. Stay in the light.");
    }
    if (c === 2) {
      if (e.kind === "nest") {
        this.nestsDown++;
        this.addProg(0, 1);
        if (this.nestsDown === 1) {
          const b = this.spawnEnemy("brute", e.obj.position.x, e.obj.position.z);
          b.state = "roar";
          b.t = 1.2;
          this.sfx.growl(true);
          this.say("A Brute just tore out of the ground! When it roars, it charges. Step aside at the last second!");
        } else if (this.nestsDown === 2) {
          const b = this.spawnEnemy("brute", e.obj.position.x, e.obj.position.z);
          b.state = "roar";
          b.t = 1.2;
          this.sfx.twist();
          this.say("TWIST: The Brutes aren't guarding the Nests—they're keeping what's underneath locked down! One Nest left!");
        } else {
          this.shake = 1.6;
          this.sfx.thunder();
          this.sfx.twist();
          this.say("That was the last Nest. The ground is shaking... Captain, something is waking up to the north.");
        }
      }
      if (e.kind === "brute") this.addProg(1, 1);
    }
    if (c === 3 && e.kind === "apex") {
      this.addProg(0, 1);
      this.purgeSmall();
      const spot = this.findClear(58, 8, 5);
      this.beaconPos.copy(spot);
      this.beacon = makeBeacon(0x2bff7a);
      this.beacon.position.copy(spot);
      this.scene.add(this.beacon);
      this.say("The Apex is DOWN! Extraction beacon is lit. Sprint, Captain! Everything left in these woods is coming for you!");
      this.sfx.thunder();
      this.extractWave = 1;
      this.spawnTimer = 1;
    }
  }

  private purgeSmall() {
    for (const e of this.enemies) if (!e.dead && e.kind !== "apex") this.killEnemy(e, true);
  }

  private updateEnemies(dt: number) {
    const pp = this.p.pos;
    let nearestStalker = 999;
    let nearestAny = 999;
    const fwd = this.forward();
    const camPos = this.camera.position;

    for (let idx = this.enemies.length - 1; idx >= 0; idx--) {
      const e = this.enemies[idx];
      const o = e.obj;
      if (e.mixer && !e.dead && !e.frozen) e.mixer.update(dt);
      // flash
      e.flash -= dt;
      const on = e.flash > 0;
      for (const m of e.model.mats) {
        m.emissive.setHex(on ? 0xffffff : (m.userData.base as number));
        m.emissiveIntensity = on ? 0.8 : (m.userData.baseI as number);
      }
      if (e.dead) {
        e.deathT += dt;
        o.rotation.z = Math.min(1.5, e.deathT * 4) * (e.kind === "bat" ? 2 : 1);
        o.position.y = Math.max(e.kind === "apex" ? -3 : 0, o.position.y - dt * (e.kind === "bat" ? 8 : 0.6));
        const s = Math.max(0.01, 1 - e.deathT / (e.kind === "apex" ? 2.4 : 0.9));
        o.scale.setScalar(s);
        if (e.deathT > (e.kind === "apex" ? 2.4 : 0.9)) {
          this.scene.remove(o);
          disposeObject(o);
          this.enemies.splice(idx, 1);
        }
        continue;
      }
      e.cd -= dt;
      e.attackCd -= dt;
      e.t -= dt;
      e.phase += dt;

      const dx = pp.x - o.position.x;
      const dz = pp.z - o.position.z;
      const d = Math.hypot(dx, dz) || 0.001;
      const nx = dx / d;
      const nz = dz / d;
      if (e.kind !== "nest") nearestAny = Math.min(nearestAny, d - e.radius);

      const face = (rate = 10) => {
        o.rotation.y = angLerp(o.rotation.y, Math.atan2(dx, dz), Math.min(1, dt * rate));
      };
      const walk = (tx: number, tz: number, sp: number) => {
        const ddx = tx - o.position.x;
        const ddz = tz - o.position.z;
        const dd = Math.hypot(ddx, ddz) || 1;
        const standoff = e.radius + 1.85;
        if (d > standoff) {
          o.position.x += (ddx / dd) * sp * dt;
          o.position.z += (ddz / dd) * sp * dt;
        }
        o.rotation.y = angLerp(o.rotation.y, Math.atan2(ddx, ddz), Math.min(1, dt * 9));
      };
      const gait = (amp: number, rate: number) => {
        e.model.legs.forEach((l, i) => {
          l.rotation.x = Math.sin(e.phase * rate + (i % 2 ? Math.PI : 0) + (i > 1 && e.kind === "hound" ? Math.PI * 0.5 : 0)) * amp;
        });
      };

      switch (e.kind) {
        case "hound": {
          if (e.state === "run") {
            const lat = Math.sin(e.phase * 2.6 + e.id) * (d > 8 ? 2.2 : 0.8);
            walk(pp.x - nz * lat, pp.z + nx * lat, e.speed);
            gait(0.9, 16);
            o.scale.y = 1;
            if (d < 6.5 && d > 2 && e.cd <= 0) {
              e.state = "wind";
              e.t = 0.32;
              if (Math.random() < 0.5) this.sfx.growl();
            }
            if (d < 2.6 && e.attackCd <= 0) {
              e.attackCd = 1.35;
              this.hurt(5, o.position);
            }
          } else if (e.state === "wind") {
            face(18);
            o.scale.y = 0.85;
            e.model.legs.forEach((l) => (l.rotation.x = 0.5));
            if (e.t <= 0) {
              e.state = "leap";
              e.t = 0.46;
              e.dir.set(nx, 0, nz);
              e.done = false;
              o.scale.y = 1;
            }
          } else if (e.state === "leap") {
            o.position.x += e.dir.x * 15 * dt;
            o.position.z += e.dir.z * 15 * dt;
            o.position.y = Math.sin((1 - e.t / 0.46) * Math.PI) * 1.2;
            o.rotation.y = Math.atan2(e.dir.x, e.dir.z);
            e.model.legs.forEach((l, i) => (l.rotation.x = i < 2 ? -1.1 : 1.0));
            if (!e.done && d < 1.8 && Math.abs(o.position.y - 0.6) < 1.3 && this.p.y < 1.2) {
              e.done = true;
              this.hurt(9, o.position);
            }
            if (e.t <= 0) {
              e.state = "run";
              e.cd = rand(1.1, 2.2);
              o.position.y = 0;
            }
          }
          // separation
          for (const f of this.enemies) {
            if (f === e || f.dead || f.kind !== "hound") continue;
            const sx = o.position.x - f.obj.position.x;
            const sz = o.position.z - f.obj.position.z;
            const sd = Math.hypot(sx, sz);
            if (sd < 1.1 && sd > 0.001) {
              o.position.x += (sx / sd) * (1.1 - sd) * 0.5;
              o.position.z += (sz / sd) * (1.1 - sd) * 0.5;
            }
          }
          this.resolve(o.position, e.radius);
          break;
        }
        case "bat": {
          const target = new THREE.Vector3();
          let sp = e.speed;
          if (e.state === "circle") {
            const a = e.phase * 1.5 * e.orbitDir + e.id;
            target.set(pp.x + Math.cos(a) * 8, 3.2 + Math.sin(e.phase * 2) * 0.9, pp.z + Math.sin(a) * 8);
            if (e.t <= 0 && d < 24) {
              e.state = "dive";
              e.t = 2.2;
              this.sfx.screech();
            } else if (e.t <= 0) e.t = 1;
          } else if (e.state === "dive") {
            target.set(pp.x, pp.y - 0.2, pp.z);
            sp = 15;
            const dist3 = o.position.distanceTo(target);
            if (dist3 < 1.3) {
              this.hurt(7, o.position);
              e.state = "retreat";
              e.t = 1.2;
            } else if (e.t <= 0) {
              e.state = "retreat";
              e.t = 1;
            }
          } else {
            target.set(o.position.x - nx * 10, 6, o.position.z - nz * 10);
            if (e.t <= 0) {
              e.state = "circle";
              e.t = rand(1.5, 3.2);
            }
          }
          const tv = target.sub(o.position);
          const tl = tv.length() || 1;
          const step = Math.min(tl, sp * dt);
          o.position.addScaledVector(tv, step / tl);
          o.position.y = Math.max(0.6, o.position.y);
          o.rotation.y = angLerp(o.rotation.y, Math.atan2(tv.x, tv.z), Math.min(1, dt * 8));
          o.rotation.x = clamp(-tv.y / tl, -0.6, 0.6);
          e.model.wings.forEach((w, i) => (w.rotation.z = Math.sin(e.phase * 24 + e.id) * 0.9 * (i === 0 ? 1 : -1)));
          break;
        }
        case "stalker": {
          e.stagger -= dt;
          const camToE = new THREE.Vector3(o.position.x - camPos.x, o.position.y + 1.7 - camPos.y, o.position.z - camPos.z);
          const dist3 = camToE.length();
          camToE.normalize();
          const dot = camToE.dot(fwd);
          const lit = this.p.flashOn && this.p.battery > 0 && dist3 < 34 && dot > 0.9;
          const closeSeen = dist3 < 7 && dot > 0.86;
          e.frozen = lit;
          nearestStalker = Math.min(nearestStalker, d);
          if (lit) {
            face(14);
            e.model.arms.forEach((a, i) => (a.rotation.z = (i === 0 ? -1 : 1) * (1.25 + Math.sin(e.phase * 30) * 0.06)));
            o.rotation.z = Math.sin(e.phase * 40) * 0.02;
            o.position.x += (Math.random() - 0.5) * 0.03;
            o.position.z += (Math.random() - 0.5) * 0.03;
            const flick = Math.random() < 0.35 ? 0xffffff : 0x6affff;
            e.model.mats.forEach((m) => {
              m.emissive.setHex(flick);
              m.emissiveIntensity = 1.6 + Math.random() * 1.4;
            });
            if (Math.random() < dt * 8) {
              this.burst(new THREE.Vector3(o.position.x, o.position.y + 1.5, o.position.z), 0x6affff, 2, 3.5, 0.25, 2);
            }
            if (e.model.extra.head) e.model.extra.head.rotation.z = Math.sin(e.phase * 3) * 0.3;
            if (Math.random() < dt * 1.2) this.sfx.whisper();
          } else {
            o.rotation.z = 0;
            e.model.mats.forEach((m) => {
              m.emissive.setHex((m.userData.base as number) ?? 0);
              m.emissiveIntensity = (m.userData.baseI as number) ?? 1;
            });
            e.model.arms.forEach((a, i) => (a.rotation.z = angLerp(a.rotation.z, (i === 0 ? -1 : 1) * 0.12, dt * 6)));
            if (e.stagger <= 0) {
              let sp = e.speed * (d > 30 ? 0.75 : 1);
              if (closeSeen) sp *= 0.4;
              walk(pp.x, pp.z, sp);
              gait(1.0, 12);
            }
            if (d < 2.3 && e.attackCd <= 0) {
              e.attackCd = 1.45;
              this.sfx.screech();
              this.hurt(14, o.position);
              this.shake = Math.max(this.shake, 0.4);
            }
          }
          this.resolve(o.position, e.radius);
          break;
        }
        case "brute": {
          if (e.state === "walk") {
            walk(pp.x, pp.z, e.speed);
            gait(0.6, 7);
            o.rotation.x = 0;
            if (d < 3.6 && e.attackCd <= 0) {
              e.state = "swing";
              e.t = 0.55;
            } else if (d > 7 && d < 26 && e.cd <= 0) {
              e.state = "roar";
              e.t = 1.0;
              this.sfx.growl(true);
            }
          } else if (e.state === "swing") {
            face(12);
            e.model.arms.forEach((a) => (a.rotation.x = -2.2 + (1 - e.t / 0.55) * 2.6));
            if (e.t <= 0) {
              if (d < 4.4) this.hurt(16, o.position);
              this.sfx.slam();
              this.shake = Math.max(this.shake, 0.4);
              this.burst(new THREE.Vector3(o.position.x, 0.3, o.position.z), 0xff8a20, 14, 7, 0.5, 8);
              e.attackCd = 1.4;
              e.state = "walk";
              e.model.arms.forEach((a) => (a.rotation.x = 0));
            }
          } else if (e.state === "roar") {
            face(14);
            o.position.x += (Math.random() - 0.5) * 0.05;
            e.model.mats.forEach((m) => (m.userData.baseI = 1 + Math.sin(e.phase * 30) * 0.6));
            if (e.model.extra.head) e.model.extra.head.rotation.x = -0.5;
            if (e.t <= 0) {
              e.state = "charge";
              e.t = 1.0;
              e.dir.set(nx, 0, nz);
              e.done = false;
              if (e.model.extra.head) e.model.extra.head.rotation.x = 0.3;
            }
          } else if (e.state === "charge") {
            o.position.x += e.dir.x * 17 * dt;
            o.position.z += e.dir.z * 17 * dt;
            o.rotation.y = Math.atan2(e.dir.x, e.dir.z);
            o.rotation.x = 0.25;
            gait(0.9, 14);
            if (!e.done && d < 3.0) {
              e.done = true;
              this.hurt(22, o.position);
              this.knock(e.dir, 4);
              e.t = 0;
            }
            if (e.t <= 0) {
              e.state = "stun";
              e.t = 1.5;
              this.sfx.slam();
              this.shake = Math.max(this.shake, 0.45);
              this.burst(new THREE.Vector3(o.position.x, 0.4, o.position.z), 0xff6a20, 18, 8, 0.55, 8);
            }
          } else if (e.state === "stun") {
            o.rotation.x = 0.3;
            e.model.mats.forEach((m) => (m.userData.baseI = 1));
            if (e.t <= 0) {
              e.state = "walk";
              e.cd = rand(3, 5);
              o.rotation.x = 0;
              if (e.model.extra.head) e.model.extra.head.rotation.x = 0;
            }
          }
          this.resolve(o.position, e.radius);
          break;
        }
        case "apex":
          this.updateApex(e, dt, d, nx, nz, face, walk);
          break;
        case "nest": {
          const pulse = 1.3 + Math.sin(e.phase * 3 + e.id) * 0.6;
          e.model.mats.forEach((m) => (m.userData.baseI = pulse));
          o.scale.setScalar(1 + Math.sin(e.phase * 2.2) * 0.02);
          e.spawnT -= dt;
          if (e.spawnT <= 0 && d < 80 && this.enemies.length < 30) {
            e.spawnT = rand(5.5, 8);
            if (this.count("hound") < 8) {
              const a = Math.random() * 6.28;
              const h = this.spawnEnemy(Math.random() < 0.25 && this.count("bat") < 3 ? "bat" : "hound", o.position.x + Math.cos(a) * 3.4, o.position.z + Math.sin(a) * 3.4);
              this.burst(h.obj.position.clone().setY(0.6), 0xff2030, 12, 4, 0.5, 0);
            }
          }
          break;
        }
      }
    }
    // danger meter
    let tgt = 0;
    if (nearestStalker < 40) tgt = Math.max(tgt, 1 - (nearestStalker - 2) / 36);
    if (nearestAny < 14) tgt = Math.max(tgt, 0.55 * (1 - nearestAny / 14));
    this.danger += (clamp(tgt, 0, 1) - this.danger) * Math.min(1, dt * 3);
  }

  private updateApex(
    e: Enemy,
    dt: number,
    d: number,
    nx: number,
    nz: number,
    face: (r?: number) => void,
    walk: (x: number, z: number, s: number) => void
  ) {
    const o = e.obj;
    const pp = this.p.pos;
    const core = e.model.extra.core as THREE.Mesh | undefined;
    const legs = e.model.legs;
    if (!e.p2 && e.hp < e.maxHp * 0.5 && e.state !== "rise") {
      e.p2 = true;
      e.speed = 6.2;
      this.sfx.growl(true);
      this.shake = 1.2;
      this.say("It's enraged! The core is going critical. Watch for more Hounds, Captain!");
      this.toast("PHASE 2", "The Apex is enraged", "warn");
      e.state = "summon";
      e.t = 1.3;
      const m = e.model.mats[1];
      m.userData.base = 0xff2030;
      m.color.setHex(0x500010);
    }
    if (core) core.scale.setScalar(1 + Math.sin(e.phase * (e.p2 ? 9 : 4)) * 0.12);
    const gait = (amp: number, rate: number) => legs.forEach((l, i) => (l.rotation.z = Math.sin(e.phase * rate + i * 1.3) * amp));
    switch (e.state) {
      case "rise": {
        o.position.y = -9 * (e.t / 4);
        this.shake = Math.max(this.shake, 0.5);
        if (Math.random() < dt * 20) this.burst(new THREE.Vector3(o.position.x + rand(-6, 6), 0.3, o.position.z + rand(-6, 6)), 0xc24dff, 4, 6, 0.8, 5);
        if (e.t <= 0) {
          o.position.y = 0;
          e.state = "chase";
          e.invuln = false;
          this.sfx.growl(true);
          this.toast("THE APEX", "Destroy it", "bad");
        }
        break;
      }
      case "chase": {
        face(5);
        if (d > 7) walk(pp.x, pp.z, e.speed);
        gait(0.12, 8);
        if (d < 8 && e.attackCd <= 0) {
          e.state = "swipe";
          e.t = 0.6;
        } else if (e.cd <= 0 && d > 6) {
          const r = Math.random();
          if (r < 0.45) {
            e.state = "spit";
            e.t = 0.9;
            e.fired = false;
            this.sfx.spit();
          } else if (r < 0.85) {
            e.state = "slam";
            e.t = 0.95;
            e.start.set(pp.x, 0, pp.z);
            this.telegraph.position.set(pp.x, 0.08, pp.z);
            this.telegraph.scale.setScalar(8);
            this.telegraph.visible = true;
            this.sfx.growl(true);
          } else if (e.p2) {
            e.state = "summon";
            e.t = 1.2;
          } else {
            e.state = "spit";
            e.t = 0.9;
            e.fired = false;
          }
        }
        break;
      }
      case "swipe": {
        face(10);
        if (e.t <= 0) {
          if (d < 9) {
            this.hurt(30, o.position);
            this.knock(new THREE.Vector3(nx, 0, nz), 6);
          }
          e.attackCd = 1.2;
          e.state = "chase";
        }
        break;
      }
      case "spit": {
        face(12);
        if (!e.fired && e.t < 0.4) {
          e.fired = true;
          const n = e.p2 ? 5 : 3;
          for (let k = 0; k < n; k++) {
            const a = Math.atan2(nx, nz) + (k - (n - 1) / 2) * 0.22;
            const mesh = new THREE.Mesh(this.orbGeo, this.orbMat);
            const halo = new THREE.Mesh(this.orbGeo, this.orbHalo);
            halo.scale.setScalar(1.9);
            mesh.add(halo);
            mesh.position.set(o.position.x + Math.sin(a) * 4, 4.2, o.position.z + Math.cos(a) * 4);
            this.scene.add(mesh);
            const dirv = new THREE.Vector3(pp.x - mesh.position.x, 1.5 - mesh.position.y + 0.2, pp.z - mesh.position.z).normalize();
            dirv.x = Math.sin(a) * 0.8 + dirv.x * 0.2;
            dirv.z = Math.cos(a) * 0.8 + dirv.z * 0.2;
            dirv.normalize();
            this.orbs.push({ mesh, vel: dirv.multiplyScalar(17), life: 4, dmg: 14 });
          }
          this.sfx.spit();
        }
        if (e.t <= 0) {
          e.state = "chase";
          e.cd = e.p2 ? 1.8 : 2.8;
        }
        break;
      }
      case "slam": {
        face(6);
        const k = clamp(1 - e.t / 0.95, 0, 1);
        this.telegraph.scale.setScalar(8);
        (this.telegraph.children[0] as THREE.Mesh).scale.setScalar(0.4 + k * 0.6);
        o.position.y = -k * 0.8;
        if (e.t <= 0) {
          e.state = "leap";
          e.t = 0.75;
          e.dir.set(e.start.x - o.position.x, 0, e.start.z - o.position.z);
          this.sfx.growl();
        }
        break;
      }
      case "leap": {
        const k = 1 - e.t / 0.75;
        const dx = e.start.x - o.position.x;
        const dz = e.start.z - o.position.z;
        const dd = Math.hypot(dx, dz);
        if (dd > 0.5) {
          const sp = Math.min(dd / Math.max(0.05, e.t), 38);
          o.position.x += (dx / dd) * sp * dt;
          o.position.z += (dz / dd) * sp * dt;
        }
        o.position.y = Math.sin(k * Math.PI) * 5;
        if (e.t <= 0) {
          o.position.y = 0;
          this.telegraph.visible = false;
          this.sfx.slam();
          this.shake = 1.4;
          this.burst(new THREE.Vector3(o.position.x, 0.4, o.position.z), 0xc24dff, 60, 16, 0.9, 6);
          for (let k = 0; k < 24; k++) {
            const ang = (k / 24) * Math.PI * 2;
            this.burst(
              new THREE.Vector3(o.position.x + Math.cos(ang) * 2.2, 0.25, o.position.z + Math.sin(ang) * 2.2),
              0xe688ff,
              2,
              11,
              0.45,
              1
            );
          }
          const dd2 = Math.hypot(pp.x - o.position.x, pp.z - o.position.z);
          if (dd2 < 9 && this.p.y < 1.5) this.hurt(Math.round(42 * (1 - dd2 / 12)), o.position);
          e.state = "chase";
          e.cd = e.p2 ? 1.6 : 2.6;
        }
        break;
      }
      case "summon": {
        face(5);
        this.shake = Math.max(this.shake, 0.3);
        if (e.t <= 0) {
          for (let k = 0; k < 3; k++) {
            const a = (k / 3) * 6.28 + Math.random();
            const h = this.spawnEnemy("hound", o.position.x + Math.cos(a) * 7, o.position.z + Math.sin(a) * 7);
            this.burst(h.obj.position.clone().setY(0.5), 0xc24dff, 14, 5, 0.6, 0);
          }
          e.state = "chase";
          e.cd = 3.5;
          this.sfx.growl();
        }
        break;
      }
    }
    this.resolve(o.position, 1.5);
  }

  private knock(dir: THREE.Vector3, force: number) {
    this.p.vel.x += dir.x * force;
    this.p.vel.z += dir.z * force;
  }

  // ------------------------------------------------------------------ player
  private hurt(amount: number, from: THREE.Vector3) {
    const p = this.p;
    if (p.inv > 0 || this.dead || this.finishing || !this.running) return;
    p.inv = 0.28;
    p.hp = Math.max(0, p.hp - amount);
    this.hurtSeq++;
    const dx = from.x - p.pos.x;
    const dz = from.z - p.pos.z;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    this.hurtAngle = Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz);
    this.shake = Math.max(this.shake, Math.min(1, amount / 30));
    this.sfx.hurt();
    if (p.hp <= 0) this.die();
  }

  private die() {
    this.dead = true;
    this.running = false;
    this.paused = true;
    this.firing = false;
    this.stats.deaths++;
    this.sfx.growl(true);
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.cb.onDeath(this.getStats());
    this.snapshot();
  }

  private finishChapter() {
    if (this.finishing) return;
    this.finishing = true;
    this.p.inv = 99;
    this.firing = false;
    this.sfx.objective();
    for (const e of this.enemies) if (!e.dead) this.killEnemy(e, true);
    this.telegraph.visible = false;
    this.toast("CHAPTER COMPLETE", CHAPTERS[this.chapter].title, "good");
    const last = this.chapter === CHAPTERS.length - 1;
    this.later(2.2, () => {
      this.running = false;
      this.paused = true;
      if (document.pointerLockElement === this.canvas) document.exitPointerLock();
      if (last) this.cb.onVictory(this.getStats());
      else this.cb.onChapterComplete(this.chapter, this.getStats());
    });
  }

  private addProg(i: number, d: number) {
    const def = CHAPTERS[this.chapter].objectives[i];
    const before = this.prog[i];
    this.prog[i] = Math.min(def.target, before + d);
    if (before < def.target && this.prog[i] >= def.target) {
      this.sfx.objective();
      this.toast("OBJECTIVE COMPLETE", def.label, "good");
    }
  }

  private weaponFire() {
    const w = WEAPONS[this.weapon];
    const p = this.p;
    if (this.wCd > 0) return;
    if (w.cost > 0 && p.energy < w.cost) {
      this.wCd = 0.25;
      this.sfx.empty();
      if (!this.warnT) {
        this.toast("OUT OF ENERGY", "Switch to the Pulse Pistol (1) or loot cyan cells", "warn");
        this.warnT = 4;
      }
      return;
    }
    p.energy -= w.cost;
    this.wCd = w.rate;
    p.recoil = this.weapon === "rail" ? 1 : this.weapon === "scorch" ? 0.8 : 0.4;
    this.shake = Math.max(this.shake, this.weapon === "rail" ? 0.18 : this.weapon === "scorch" ? 0.14 : 0.035);
    p.pitch = clamp(p.pitch + (this.weapon === "rail" ? 0.032 : this.weapon === "scorch" ? 0.024 : 0.006), -1.38, 1.38);
    this.stats.shots++;
    this.sfx.laser(this.weapon);
    this.muzzleLight.intensity = 3.5;
    this.camera.updateMatrixWorld(true);
    const muzzle = this._v1;
    this.guns[this.weapon].muzzle.getWorldPosition(muzzle);
    const origin = this.camera.position;
    const base = this.forward();
    const right = this._v2.crossVectors(base, UP).normalize();
    const up = this._v3.crossVectors(right, base).normalize();
    for (let i = 0; i < w.pellets; i++) {
      const dir = base.clone();
      if (w.spread > 0) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * w.spread;
        dir.addScaledVector(right, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
      }
      const end = this.trace(origin, dir, 130, w.pierce, w.dmg, w.color);
      this.spawnBeam(muzzle, end, w.color, w.width, w.pierce ? 0.22 : 0.1);
    }
  }

  private trace(origin: THREE.Vector3, dir: THREE.Vector3, maxT: number, pierce: boolean, dmg: number, color: number) {
    let tWall = maxT;
    let wallHit = false;
    if (dir.y < -1e-4) {
      const tg = -origin.y / dir.y;
      if (tg < tWall) {
        tWall = tg;
        wallHit = true;
      }
    }
    const a = dir.x * dir.x + dir.z * dir.z;
    if (a > 1e-8) {
      for (const ob of this.world.obstacles) {
        const ox = origin.x - ob.x;
        const oz = origin.z - ob.z;
        const b = ox * dir.x + oz * dir.z;
        const c = ox * ox + oz * oz - ob.r * ob.r;
        const disc = b * b - a * c;
        if (disc < 0) continue;
        const t = (-b - Math.sqrt(disc)) / a;
        if (t < 0 || t >= tWall) continue;
        const y = origin.y + dir.y * t;
        if (y > ob.h || y < 0) continue;
        tWall = t;
        wallHit = true;
      }
    }
    const hits: { e: Enemy; t: number }[] = [];
    const oc = new THREE.Vector3();
    for (const e of this.enemies) {
      if (e.dead) continue;
      const r = e.hitR + 0.22;
      oc.set(origin.x - e.obj.position.x, origin.y - (e.obj.position.y + e.hitY), origin.z - e.obj.position.z);
      const b = oc.dot(dir);
      const c = oc.lengthSq() - r * r;
      const disc = b * b - c;
      if (disc < 0) continue;
      const sq = Math.sqrt(disc);
      let t = -b - sq;
      if (t < 0) {
        if (-b + sq >= 0) t = 0;
        else continue;
      }
      if (t > tWall) continue;
      hits.push({ e, t });
    }
    hits.sort((p, q) => p.t - q.t);
    let endT = tWall;
    const pt = new THREE.Vector3();
    if (pierce) {
      for (const h of hits) {
        pt.copy(origin).addScaledVector(dir, h.t);
        this.hurtEnemy(h.e, dmg, pt, color);
      }
    } else if (hits.length) {
      endT = hits[0].t;
      pt.copy(origin).addScaledVector(dir, endT);
      this.hurtEnemy(hits[0].e, dmg, pt, color);
    } else if (wallHit) {
      pt.copy(origin).addScaledVector(dir, tWall);
      this.burst(pt, color, 5, 3, 0.3, 4);
    }
    return origin.clone().addScaledVector(dir, endT);
  }

  private spawnBeam(a: THREE.Vector3, b: THREE.Vector3, color: number, width: number, life: number) {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    if (len < 0.01) return;
    dir.normalize();
    const grp = new THREE.Group();
    const geo = this.beamGeo;
    const outerMat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const outer = new THREE.Mesh(geo, outerMat);
    outer.scale.set(width * 1.35, 1, width * 1.35);
    const core = new THREE.Mesh(geo, coreMat);
    core.scale.set(width * 0.8, 1, width * 0.8);
    grp.add(outer, core);
    grp.position.copy(a).addScaledVector(dir, len / 2);
    grp.scale.set(1, len, 1);
    grp.quaternion.setFromUnitVectors(UP, dir);
    grp.traverse((o) => ((o as THREE.Mesh).frustumCulled = false));
    this.scene.add(grp);
    this.beams.push({ grp, mats: [outerMat, coreMat], life, max: life });
  }

  private burst(at: THREE.Vector3, color: number, n: number, speed: number, life: number, grav: number) {
    const c = new THREE.Color(color);
    for (let k = 0; k < n; k++) {
      const i = this.pCursor++ % this.PN;
      this.pPos[i * 3] = at.x;
      this.pPos[i * 3 + 1] = at.y;
      this.pPos[i * 3 + 2] = at.z;
      const a = Math.random() * 6.28;
      const u = Math.random() * 2 - 1;
      const r = Math.sqrt(1 - u * u);
      const s = speed * (0.3 + Math.random() * 0.8);
      this.pVel[i * 3] = Math.cos(a) * r * s;
      this.pVel[i * 3 + 1] = u * s * 0.8 + speed * 0.2;
      this.pVel[i * 3 + 2] = Math.sin(a) * r * s;
      this.pLife[i] = life * (0.6 + Math.random() * 0.6);
      this.pMax[i] = this.pLife[i];
      this.pGrav[i] = grav;
      this.pBase[i * 3] = c.r;
      this.pBase[i * 3 + 1] = c.g;
      this.pBase[i * 3 + 2] = c.b;
    }
  }

  // ------------------------------------------------------------------ main loop
  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (this.fpsCap > 0) {
      const minMs = 1000 / this.fpsCap - 0.5;
      if (now - this.last < minMs) return;
    }
    const rawDt = Math.max(0.001, (now - this.last) / 1000);
    this.fps = this.fps * 0.9 + (1 / rawDt) * 0.1;
    const dt = Math.min(0.05, rawDt);
    this.last = now;
    this.clockT += dt;
    this.update(dt);
    this.renderer.render(this.scene, this.camera);
  };

  private update(dt: number) {
    this.world.update(this.clockT, this.camera.position.x, this.camera.position.z);
    this.updateAtmosphere(dt);
    this.updateParticles(dt);
    this.world.sky.position.copy(this.camera.position);

    if (this.cinematic || !this.running) {
      if (this.cinematic) this.updateCinematic();
      return;
    }
    if (this.paused) return;

    this.time += dt;
    this.stats.time += dt;
    const p = this.p;
    p.inv -= dt;
    this.warnT = Math.max(0, this.warnT - dt);
    this.wCd -= dt;
    this.p.swap = Math.max(0, p.swap - dt * 4);

    for (let i = this.queue.length - 1; i >= 0; i--) {
      if (this.time >= this.queue[i].t) {
        const q = this.queue.splice(i, 1)[0];
        q.fn();
      }
    }

    this.updatePlayer(dt);
    if (!this.finishing && this.firing && (WEAPONS[this.weapon].auto || this.wCd <= 0)) this.weaponFire();
    this.updateFlashlight(dt);
    this.updateEnemies(dt);
    this.updateOrbs(dt);
    this.updatePickups(dt);
    this.updateItems(dt);
    this.updateChapter(dt);
    this.updateBeams(dt);
    this.updateCamera(dt);
    this.updateSpores(dt);
    this.chirpTimer -= dt;
    if (this.chirpTimer <= 0) {
      this.chirpTimer = rand(7, 14);
      if (this.danger < 0.4) this.sfx.ambientChirp();
    }
    this.updateAudio(dt);
    this.updateLive();
    this.snapT -= dt;
    if (this.snapT <= 0) {
      this.snapT = 0.08;
      this.snapshot();
    }
  }

  private updateCinematic() {
    const t = this.clockT * 0.08;
    const cx = this.cineChapter === 2 ? HIVE_ZONE.x : this.cineChapter === 3 ? ARENA_ZONE.x : this.cineChapter === 1 ? -20 : -4;
    const cz = this.cineChapter === 2 ? HIVE_ZONE.z : this.cineChapter === 3 ? ARENA_ZONE.z : this.cineChapter === 1 ? -20 : -8;
    const r = this.cineChapter === 1 ? 14 : 26;
    this.camera.position.set(cx + Math.cos(t) * r, 7 + Math.sin(t * 2) * 1.2, cz + Math.sin(t) * r);
    this.camera.lookAt(cx, 3.5, cz);
    this.flash.intensity = 0;
    this.updateSporesAround(this.camera.position, 0.016);
    if (this.cineChapter === 3 && Math.random() < 0.004) this.lightning();
    this.live.px = this.camera.position.x;
    this.live.pz = this.camera.position.z;
  }

  private updatePlayer(dt: number) {
    const p = this.p;
    const k = this.keys;
    // arrow-key look
    const look = 1.9 * dt;
    if (k.has("ArrowLeft")) p.yaw += look;
    if (k.has("ArrowRight")) p.yaw -= look;
    if (k.has("ArrowUp")) p.pitch = clamp(p.pitch + look, -1.45, 1.45);
    if (k.has("ArrowDown")) p.pitch = clamp(p.pitch - look, -1.45, 1.45);

    const iz = (k.has("KeyW") ? 1 : 0) - (k.has("KeyS") ? 1 : 0) + this.touchMove.y;
    const ix = (k.has("KeyD") ? 1 : 0) - (k.has("KeyA") ? 1 : 0) + this.touchMove.x;
    const moving = Math.abs(iz) > 0.05 || Math.abs(ix) > 0.05;
    const wantSprint = ((k.has("ShiftLeft") || k.has("ShiftRight")) && iz > 0) || (this.touchSprint && iz > 0.25);
    let sprint = false;
    if (wantSprint && !p.sprintLock && p.stamina > 0) {
      sprint = true;
      p.stamina = Math.max(0, p.stamina - 26 * dt);
      if (p.stamina <= 0) p.sprintLock = true;
    } else {
      p.stamina = Math.min(100, p.stamina + 20 * dt);
      if (p.stamina > 30) p.sprintLock = false;
    }
    const speed = sprint ? 8.6 : 5.3;
    const fx = -Math.sin(p.yaw);
    const fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw);
    const rz = -Math.sin(p.yaw);
    let wx = fx * iz + rx * ix;
    let wz = fz * iz + rz * ix;
    const wl = Math.hypot(wx, wz);
    if (wl > 0) {
      wx /= wl;
      wz /= wl;
    }
    const ease = p.y > 0 ? 3 : 11;
    p.vel.x += (wx * speed - p.vel.x) * Math.min(1, dt * ease);
    p.vel.z += (wz * speed - p.vel.z) * Math.min(1, dt * ease);
    const wasAir = p.y > 0.01;
    if (k.has("Space") && p.y <= 0.001) {
      p.vy = 7.2;
    }
    p.vy -= 22 * dt;
    p.y = Math.max(0, p.y + p.vy * dt);
    if (p.y === 0 && p.vy < 0) {
      if (wasAir && p.vy < -5) {
        this.sfx.step(true);
        this.shake = Math.max(this.shake, 0.08);
      }
      p.vy = 0;
    }
    p.pos.x += p.vel.x * dt;
    p.pos.z += p.vel.z * dt;
    this.resolve(p.pos, 0.5);
    // Solid body collision against all alive ground creatures & nests
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (e.dead || e.kind === "bat") continue;
      const dx = p.pos.x - e.obj.position.x;
      const dz = p.pos.z - e.obj.position.z;
      const minD = e.radius + 0.55;
      const d2 = dx * dx + dz * dz;
      if (d2 < minD * minD && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const push = minD - d;
        p.pos.x += (dx / d) * push;
        p.pos.z += (dz / d) * push;
      }
    }
    p.pos.y = EYE + p.y;

    const sp = Math.hypot(p.vel.x, p.vel.z);
    if (moving && p.y <= 0.001) {
      p.bob += dt * (sprint ? 12 : 8.5);
      p.stepD += sp * dt;
      if (p.stepD > (sprint ? 2.5 : 2.1)) {
        p.stepD = 0;
        this.sfx.step(sprint);
      }
    }
    // interact
    this.interact = this.interact && !this.finishing;
  }

  private updateFlashlight(dt: number) {
    const p = this.p;
    if (p.flashOn) {
      p.battery = Math.max(0, p.battery - 0.95 * dt);
      if (p.battery <= 0) {
        p.flashOn = false;
        p.flashLocked = true;
        this.toast("FLASHLIGHT DEAD", "Wait for the battery to recharge", "warn");
      }
    } else {
      p.battery = Math.min(100, p.battery + 7.5 * dt);
      if (p.flashLocked && p.battery > 20) p.flashLocked = false;
    }
    let target = p.flashOn ? 540 : 0;
    if (p.flashOn && (p.battery < 18 || this.danger > 0.7) && Math.random() < 0.12) target *= 0.25;
    this.flash.intensity += (target - this.flash.intensity) * Math.min(1, dt * 18);
    this.muzzleLight.intensity = Math.max(0, this.muzzleLight.intensity - dt * 120);
  }

  private updateOrbs(dt: number) {
    const cam = this.camera.position;
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life -= dt;
      o.mesh.position.addScaledVector(o.vel, dt);
      let kill = o.life <= 0 || o.mesh.position.y < 0.2;
      if (!kill && o.mesh.position.distanceTo(cam) < 1.0) {
        this.hurt(o.dmg, o.mesh.position);
        kill = true;
      }
      if (!kill) {
        for (const ob of this.world.obstacles) {
          if (o.mesh.position.y < ob.h && Math.hypot(o.mesh.position.x - ob.x, o.mesh.position.z - ob.z) < ob.r + 0.3) {
            kill = true;
            break;
          }
        }
      }
      if (Math.random() < 0.6) this.burst(o.mesh.position, 0xc24dff, 1, 0.5, 0.3, 0);
      if (kill) {
        this.burst(o.mesh.position, 0xff4df0, 12, 5, 0.4, 3);
        this.scene.remove(o.mesh);
        this.orbs.splice(i, 1);
      }
    }
  }

  private updatePickups(dt: number) {
    const pp = this.p.pos;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const k = this.pickups[i];
      k.life -= dt;
      k.t += dt;
      k.obj.rotation.y += dt * 2;
      k.obj.position.y = Math.sin(k.t * 3) * 0.1;
      const d = Math.hypot(k.obj.position.x - pp.x, k.obj.position.z - pp.z);
      let taken = false;
      if (d < 2.2) {
        if (k.kind === "energy") {
          this.p.energy = Math.min(this.p.maxEnergy, this.p.energy + 25);
          this.toast("+25 ENERGY", undefined, "info");
          taken = true;
        } else if (this.p.hp < this.p.maxHp) {
          this.p.hp = Math.min(this.p.maxHp, this.p.hp + 30);
          this.toast("+30 HEALTH", undefined, "good");
          taken = true;
        }
      }
      if (taken) this.sfx.pickup();
      if (taken || k.life <= 0) {
        this.scene.remove(k.obj);
        disposeObject(k.obj);
        this.pickups.splice(i, 1);
      }
    }
  }

  private updateItems(dt: number) {
    const pp = this.p.pos;
    for (const it of this.items) {
      if (it.taken) continue;
      const item = it.obj.userData.item as THREE.Object3D;
      item.rotation.y += dt * 1.6;
      item.position.y = 1.1 + Math.sin(this.time * 2.4 + it.obj.position.x) * 0.15;
      if (Math.hypot(it.obj.position.x - pp.x, it.obj.position.z - pp.z) < 2.4) {
        it.taken = true;
        this.scene.remove(it.obj);
        this.sfx.pickup();
        this.burst(new THREE.Vector3(it.obj.position.x, 1.2, it.obj.position.z), it.kind === "cell" ? 0x22e5ff : 0xb45cff, 30, 6, 0.8, 0);
        if (it.kind === "cell") {
          this.addProg(0, 1);
          this.toast(`POWER CELL ${this.prog[0]}/3`, undefined, "good");
          if (this.prog[0] === 2) {
            this.sfx.surge();
            this.lightningSeq++;
            this.say("Wait... those cells weren't thrown by the crash. Something pulled them out on purpose. Hurry—get the last one!");
          } else if (this.prog[0] >= 3) {
            this.sfx.twist();
            this.say("All three cells recovered! Return to the glowing yellow GENERATOR by the wreck and press [E].");
          }
        } else {
          this.addProg(0, 1);
          this.toast(`SIGNAL SHARD ${this.prog[0]}/4`, undefined, "good");
          this.shardEvent(this.prog[0]);
        }
      }
    }
    if (this.beacon) {
      const ring = this.beacon.userData.ring as THREE.Object3D;
      ring.rotation.z += dt;
      ring.scale.setScalar(1 + Math.sin(this.time * 3) * 0.06);
    }
  }

  private shardEvent(n: number) {
    if (n === 1) {
      this.say("Shard secured, but... Captain, I'm tracking a tall heat signature behind you. It's following you. Use the flashlight on it!");
      this.spawnStalker();
    } else if (n === 2) {
      this.sfx.twist();
      this.say("Two shards... wait. The signal isn't an SOS—it's a homing beacon calling them to you! Keep your flashlight up!");
    } else if (n === 3) {
      this.say("Third shard! Another heartbeat... a second Stalker has awakened. Don't let either one reach you.");
      this.spawnStalker();
    } else if (n === 4) {
      this.say("All four shards. Decoding... Kill the remaining Stalkers and we can finish this.");
    }
  }

  private spawnStalker() {
    const s = this.spawnPoint(30, 40, 0.9);
    this.stalkersSpawned++;
    const e = this.spawnEnemy("stalker", s.x, s.z);
    e.state = "hunt";
    this.sfx.whisper();
    this.toast("STALKER HUNTING YOU", "Keep your flashlight on it", "bad");
  }

  private updateChapter(dt: number) {
    if (this.finishing) return;
    const c = this.chapter;
    const pp = this.p.pos;
    const def = CHAPTERS[c];
    this.spawnTimer -= dt;
    this.batTimer -= dt;
    const total = this.enemies.length;

    if (c === 0) {
      const gd = Math.hypot(pp.x - GEN_POS.x, pp.z - GEN_POS.z);
      if (!this.installed && this.prog[0] >= 3 && gd < 4.2 && this.interact) {
        this.installed = true;
        this.addProg(1, 1);
        this.world.generator.setPowered(true);
        const l = this.pool[0];
        l.color.setHex(0x22e5ff);
        l.position.set(GEN_POS.x, 3.5, GEN_POS.z);
        l.intensity = 120;
        this.sfx.powerUp();
        this.rebootStarted = true;
        this.shake = 0.5;
        this.say("Cells installed! Generator rebooting, I need 45 seconds. They can smell the surge, so hold the line!");
        this.toast("REBOOT STARTED", "Defend the generator for 45s", "warn");
        for (let k = 0; k < 2; k++) {
          const s = this.spawnPoint(24, 34, 0.2);
          this.spawnEnemy("hound", s.x, s.z);
        }
      }
      if (this.rebootStarted) {
        if (gd < 38) {
          this.rebootT = Math.min(45, this.rebootT + dt);
          this.prog[2] = this.rebootT;
        } else if (this.warnT <= 0) {
          this.toast("RETURN TO THE GENERATOR", "Reboot paused while you are away", "warn");
          this.warnT = 3;
        }
        if (this.spawnTimer <= 0 && total < 7) {
          this.spawnTimer = Math.max(3.0, 5.2 - this.rebootT * 0.04);
          const s = this.spawnPoint(26, 38, 0.2);
          this.spawnEnemy(this.rebootT > 24 && this.count("bat") < 2 && Math.random() < 0.25 ? "bat" : "hound", s.x, s.z);
        }
        if (this.rebootT >= 45) {
          this.prog[2] = 45;
          this.finishChapter();
        }
      } else if (this.spawnTimer <= 0 && this.count("hound") < 2 && this.stats.time > 22) {
        this.spawnTimer = rand(14, 20);
        const s = this.spawnPoint(30, 40, 0.8);
        this.spawnEnemy("hound", s.x, s.z);
        if (!this.rebootStarted && this.count("hound") === 1) this.sfx.growl();
      }
    } else if (c === 1) {
      if (this.spawnTimer <= 0 && this.count("hound") < 2 && this.stalkersSpawned > 0) {
        this.spawnTimer = rand(14, 20);
        const s = this.spawnPoint(30, 40, 0.8);
        this.spawnEnemy("hound", s.x, s.z);
      }
      if (this.batTimer <= 0 && this.count("bat") < 1 && this.prog[0] >= 1) {
        this.batTimer = rand(18, 25);
        const s = this.spawnPoint(25, 35, 0.8);
        this.spawnEnemy("bat", s.x, s.z);
      }
      this.whisperT -= dt;
      if (this.whisperT <= 0) {
        this.whisperT = rand(6, 12);
        this.sfx.whisper();
      }
      if (this.prog[0] >= 4 && this.prog[1] >= 2) this.finishChapter();
    } else if (c === 2) {
      if (this.batTimer <= 0 && this.count("bat") < 1 && total < 12) {
        this.batTimer = rand(18, 26);
        const s = this.spawnPoint(25, 35, 0.8);
        this.spawnEnemy("bat", s.x, s.z);
      }
      if (this.prog[0] >= 3 && this.prog[1] >= 2) this.finishChapter();
    } else {
      const apex = this.enemies.find((e) => e.kind === "apex" && !e.dead);
      if (apex) {
        if (this.batTimer <= 0 && this.count("bat") < 3 && apex.state !== "rise") {
          this.batTimer = rand(9, 14);
          const s = this.spawnPoint(25, 35, 0.5);
          this.spawnEnemy("bat", s.x, s.z);
        }
        if (apex.p2 && this.spawnTimer <= 0 && this.count("hound") < 5) {
          this.spawnTimer = rand(6, 9);
          const s = this.spawnPoint(20, 30, 0.3);
          this.spawnEnemy("hound", s.x, s.z);
        }
      } else if (this.prog[0] >= 1) {
        if (this.spawnTimer <= 0 && total < 14) {
          this.spawnTimer = rand(1.8, 3);
          const s = this.spawnPoint(22, 34, 0.7);
          this.spawnEnemy("hound", s.x, s.z);
          this.extractWave++;
          if (this.extractWave === 4 || this.extractWave === 12) {
            const t = this.spawnPoint(30, 38, 0.8);
            this.spawnEnemy("stalker", t.x, t.z);
          }
          if (this.extractWave % 5 === 0 && this.count("bat") < 3) {
            const t = this.spawnPoint(22, 30, 0.7);
            this.spawnEnemy("bat", t.x, t.z);
          }
        }
        if (Math.hypot(pp.x - this.beaconPos.x, pp.z - this.beaconPos.z) < 3.6) {
          this.addProg(1, 1);
          this.finishChapter();
        }
      }
      // lightning
      this.lightningNext -= dt;
      if (this.lightningNext <= 0) {
        this.lightningNext = rand(6, 12);
        this.lightning();
      }
    }
    this.lightningT = Math.max(0, this.lightningT - dt * 4);
    void def;
  }

  private lightning() {
    this.lightningT = 1;
    this.lightningSeq++;
    this.later(0.25, () => this.sfx.thunder());
  }

  private freeBeam(b: BeamFx) {
    this.scene.remove(b.grp);
    b.mats.forEach((m) => m.dispose());
  }

  private updateBeams(dt: number) {
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i];
      b.life -= dt;
      const k = Math.max(0, b.life / b.max);
      b.mats[0].opacity = 0.5 * k;
      b.mats[1].opacity = k;
      const s = 0.4 + k * 0.6;
      b.grp.scale.x = b.grp.scale.z = s;
      if (b.life <= 0) {
        this.freeBeam(b);
        this.beams.splice(i, 1);
      }
    }
  }

  private updateParticles(dt: number) {
    const N = this.PN;
    for (let i = 0; i < N; i++) {
      if (this.pLife[i] <= 0) {
        if (this.pPos[i * 3 + 1] > -9000) this.pPos[i * 3 + 1] = -9999;
        continue;
      }
      this.pLife[i] -= dt;
      this.pVel[i * 3 + 1] -= this.pGrav[i] * dt;
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;
      if (this.pPos[i * 3 + 1] < 0.05) {
        this.pPos[i * 3 + 1] = 0.05;
        this.pVel[i * 3 + 1] *= -0.3;
      }
      const f = Math.max(0, this.pLife[i] / this.pMax[i]);
      this.pCol[i * 3] = this.pBase[i * 3] * f;
      this.pCol[i * 3 + 1] = this.pBase[i * 3 + 1] * f;
      this.pCol[i * 3 + 2] = this.pBase[i * 3 + 2] * f;
      if (this.pLife[i] <= 0) this.pPos[i * 3 + 1] = -9999;
    }
    (this.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.pts.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateSpores(dt: number) {
    this.updateSporesAround(this.p.pos, dt);
  }

  private updateSporesAround(c: THREE.Vector3, dt: number) {
    const a = this.sporePos;
    const t = this.clockT;
    for (let i = 0; i < a.length / 3; i++) {
      a[i * 3] += Math.sin(t * 0.5 + i) * dt * 0.6;
      a[i * 3 + 1] += Math.cos(t * 0.7 + i * 1.3) * dt * 0.3;
      a[i * 3 + 2] += Math.cos(t * 0.4 + i * 0.7) * dt * 0.6;
      for (const ax of [0, 2]) {
        const d = a[i * 3 + ax] - (ax === 0 ? c.x : c.z);
        if (d > 32) a[i * 3 + ax] -= 64;
        else if (d < -32) a[i * 3 + ax] += 64;
      }
      if (a[i * 3 + 1] < 0.3) a[i * 3 + 1] = 0.3;
      if (a[i * 3 + 1] > 10) a[i * 3 + 1] = 10;
    }
    (this.spores.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private updateCamera(dt: number) {
    const p = this.p;
    this.camera.position.copy(p.pos);
    if (p.hp < 30 && this.running) this.camera.position.y += Math.sin(this.clockT * 8) * 0.01;
    const sp = Math.hypot(p.vel.x, p.vel.z);
    const bobAmt = p.y <= 0.001 ? Math.min(1, sp / 6) : 0;
    this.camera.position.y += Math.sin(p.bob) * 0.045 * bobAmt;
    this.shake = Math.max(0, this.shake - dt * 2.2);
    const s = this.shake * 0.12;
    this.camera.position.x += (Math.random() - 0.5) * s;
    this.camera.position.y += (Math.random() - 0.5) * s;
    this.camera.rotation.set(p.pitch + (Math.random() - 0.5) * s * 0.3, p.yaw, Math.sin(p.bob * 0.5) * 0.004 * bobAmt, "YXZ");
    // gun sway
    p.recoil = Math.max(0, p.recoil - dt * 6);
    this.gunPivot.position.set(
      0.27 + Math.sin(p.bob * 0.5) * 0.008 * bobAmt,
      -0.25 + Math.abs(Math.sin(p.bob)) * 0.012 * bobAmt - p.swap * 0.25,
      -0.52 + p.recoil * 0.1
    );
    this.gunPivot.rotation.x = p.recoil * 0.12 + p.swap * 0.5;
    // flashlight bound to camera already
  }

  private updateAudio(dt: number) {
    this.sfx.setTension(this.danger);
    if (this.danger > 0.2) {
      this.hbT -= dt;
      if (this.hbT <= 0) {
        this.sfx.heartbeat();
        this.hbT = 1.15 - this.danger * 0.7;
      }
    }
  }

  private setAtmosphere(chapter: number, snap: boolean) {
    const s = CHAPTERS[chapter].sky;
    this.tgt.fog.setHex(s.fog);
    this.tgt.hemiSky.setHex(s.hemiSky);
    this.tgt.hemiGround.setHex(s.hemiGround);
    this.tgt.moonColor.setHex(s.moonColor);
    this.tgt.density = s.density;
    this.tgt.hemi = s.hemi;
    this.tgt.moon = s.moon;
    const sp = this.spores.material as THREE.PointsMaterial;
    sp.color.set(CHAPTERS[chapter].accent);
    if (snap) {
      this.atm.fog.copy(this.tgt.fog);
      this.atm.hemiSky.copy(this.tgt.hemiSky);
      this.atm.hemiGround.copy(this.tgt.hemiGround);
      this.atm.moonColor.copy(this.tgt.moonColor);
      this.atm.density = s.density;
      this.atm.hemi = s.hemi;
      this.atm.moon = s.moon;
    }
  }

  private updateAtmosphere(dt: number) {
    const k = 1 - Math.exp(-dt * 1.5);
    const a = this.atm;
    const t = this.tgt;
    a.fog.lerp(t.fog, k);
    a.hemiSky.lerp(t.hemiSky, k);
    a.hemiGround.lerp(t.hemiGround, k);
    a.moonColor.lerp(t.moonColor, k);
    a.density += (t.density - a.density) * k;
    a.hemi += (t.hemi - a.hemi) * k;
    a.moon += (t.moon - a.moon) * k;
    const fogObj = this.scene.fog as THREE.FogExp2;
    fogObj.color.copy(a.fog);
    fogObj.density = a.density;
    (this.scene.background as THREE.Color).copy(a.fog);
    const lf = this.lightningT;
    this.hemi.color.copy(a.hemiSky);
    this.hemi.groundColor.copy(a.hemiGround);
    this.hemi.intensity = a.hemi + lf * lf * 6;
    this.moon.color.copy(a.moonColor);
    this.moon.intensity = a.moon + lf * 4;
    if (!this.running) this.lightningT = Math.max(0, this.lightningT - dt * 4);
  }

  // ------------------------------------------------------------------ HUD feed
  private updateLive() {
    const L = this.live;
    const p = this.p;
    L.px = p.pos.x;
    L.pz = p.pos.z;
    L.yaw = p.yaw;
    L.time = this.clockT;
    L.targets.length = 0;
    L.enemies.length = 0;
    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.kind === "nest") {
        L.targets.push({ x: e.obj.position.x, z: e.obj.position.z, label: "NEST", color: "#ff4a3a" });
      } else if (e.kind === "apex") {
        L.targets.push({ x: e.obj.position.x, z: e.obj.position.z, label: "APEX", color: "#c24dff" });
      } else if (this.chapter === 1 && e.kind === "stalker" && this.prog[0] >= 4) {
        L.targets.push({ x: e.obj.position.x, z: e.obj.position.z, label: "STALKER", color: "#6affff" });
      }
      if (Math.hypot(e.obj.position.x - p.pos.x, e.obj.position.z - p.pos.z) < 85) L.enemies.push({ x: e.obj.position.x, z: e.obj.position.z, kind: e.kind });
    }
    for (const it of this.items) {
      if (it.taken) continue;
      L.targets.push({ x: it.obj.position.x, z: it.obj.position.z, label: it.kind === "cell" ? "CELL" : "SHARD", color: it.kind === "cell" ? "#22e5ff" : "#b45cff" });
    }
    if (this.chapter === 0 && this.prog[0] >= 3) L.targets.push({ x: GEN_POS.x, z: GEN_POS.z, label: this.installed ? "DEFEND" : "GENERATOR", color: "#ffd23a" });
    if (this.beacon) L.targets.push({ x: this.beaconPos.x, z: this.beaconPos.z, label: "EXTRACT", color: "#2bff7a" });
  }

  private objectiveStates(): ObjectiveState[] {
    const def = CHAPTERS[this.chapter];
    let activeFound = false;
    return def.objectives.map((o, i) => {
      const done = this.prog[i] >= o.target;
      let active = false;
      if (!done && !activeFound) {
        active = true;
        activeFound = true;
      }
      return { id: o.id, label: o.label, how: o.how, icon: o.icon, progress: this.prog[i] ?? 0, target: o.target, done, active };
    });
  }

  private snapshot() {
    const p = this.p;
    const pp = p.pos;
    let prompt: string | null = null;
    if (this.chapter === 0 && !this.installed && Math.hypot(pp.x - GEN_POS.x, pp.z - GEN_POS.z) < 4.6) {
      prompt = this.prog[0] >= 3 ? "[E]  INSTALL POWER CELLS" : `NEED ${3 - this.prog[0]} MORE POWER CELL${3 - this.prog[0] > 1 ? "S" : ""}`;
    }
    const boss = this.enemies.find((e) => e.kind === "apex" && !e.dead);
    const w = WEAPONS[this.weapon];
    const snap: Snapshot = {
      hp: p.hp,
      maxHp: p.maxHp,
      energy: p.energy,
      maxEnergy: p.maxEnergy,
      battery: p.battery,
      flashlight: p.flashOn,
      stamina: p.stamina,
      weapon: this.weapon,
      unlocked: this.unlocked,
      chapter: this.chapter,
      objectives: this.objectiveStates(),
      prompt,
      danger: this.danger,
      boss: boss ? { name: "THE APEX", hp: boss.hp, max: boss.maxHp } : null,
      kills: this.stats.kills,
      hitSeq: this.hitSeq,
      killSeq: this.killSeq,
      hurtSeq: this.hurtSeq,
      hurtAngle: this.hurtAngle,
      lightningSeq: this.lightningSeq,
      enemyCount: this.enemies.filter((e) => !e.dead && e.kind !== "nest").length,
      timer: this.chapter === 0 && this.rebootStarted && !this.finishing ? { label: "GENERATOR REBOOT", value: this.rebootT, max: 45 } : null,
      cooldown: clamp(this.wCd / w.rate, 0, 1),
      fps: Math.round(this.fps),
    };
    this.cb.onSnapshot(snap);
    this.interact = false;
  }
}
