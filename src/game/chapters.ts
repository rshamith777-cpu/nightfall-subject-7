export type WeaponId = "pulse" | "arc" | "scorch" | "rail";

export interface ObjectiveDef {
  id: string;
  label: string;
  how: string;
  target: number;
  icon: string;
}

export interface ThreatDef {
  icon: string;
  name: string;
  note: string;
}

export interface ChapterDef {
  id: number;
  title: string;
  subtitle: string;
  location: string;
  accent: string;
  story: string[];
  goal: string;
  steps: { what: string; how: string }[];
  tips: string[];
  threats: ThreatDef[];
  objectives: ObjectiveDef[];
  twistTitle: string;
  twist: string[];
  reward?: { weapon: WeaponId; text: string };
  sky: {
    fog: number;
    density: number;
    hemiSky: number;
    hemiGround: number;
    hemi: number;
    moonColor: number;
    moon: number;
  };
  start: [number, number];
  startYaw: number;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 1,
    title: "BLACKOUT",
    subtitle: "Something dragged the pilot out of the cockpit.",
    location: "Crash Site // Sector 7-K",
    accent: "#22e5ff",
    story: [
      "Your cargo ship, the HALCYON, came down hard on a moon that is not on any chart. Every light is dead. The generator is cold.",
      "ECHO, the ship's AI, is running on 4% battery. It can still hear something moving out in the trees. It is circling you.",
    ],
    goal: "Bring the HALCYON's generator back online and survive until it finishes rebooting.",
    steps: [
      {
        what: "Find 3 glowing POWER CELLS thrown from the wreck",
        how: "Follow the cyan light beams and the diamond markers on your compass. Walk into a cell to pick it up.",
      },
      {
        what: "Install the cells in the GENERATOR next to the ship",
        how: "Return to the burning wreck. Stand close to the generator and press [E].",
      },
      {
        what: "Hold out for 45 seconds while it reboots",
        how: "Stay near the ship, keep your back to the wreck and shoot every pair of red eyes that comes out of the dark.",
      },
    ],
    tips: [
      "Hold LEFT CLICK to fire your laser. The pulse pistol never runs out of energy.",
      "Press F to toggle the flashlight. The battery drains, so use it in bursts.",
      "Dead creatures sometimes drop energy cells (cyan) and med-kits (green).",
    ],
    threats: [
      { icon: "🐺", name: "Gloom Hound", note: "Fast pack animal. Crouches, then leaps. Dodge sideways." },
    ],
    objectives: [
      { id: "cells", label: "Recover power cells", how: "Follow the cyan beams", target: 3, icon: "🔋" },
      { id: "install", label: "Install cells in the generator", how: "Stand at the generator, press [E]", target: 1, icon: "⚡" },
      { id: "reboot", label: "Survive the reboot", how: "Defend the ship for 45 seconds", target: 45, icon: "🛡" },
    ],
    twistTitle: "THE BLACK BOX",
    twist: [
      "The generator hums back to life and the black box finally plays its last recording.",
      "It is not a crash log. It is a containment log. The HALCYON was not carrying cargo. It was carrying them.",
      "And the cargo hold was opened from the inside, 40 minutes before you woke up.",
    ],
    reward: { weapon: "arc", text: "ARC-7 Laser Rifle recovered from the ship's armory." },
    sky: { fog: 0x091020, density: 0.015, hemiSky: 0x6f8fd8, hemiGround: 0x1d1a2a, hemi: 1.25, moonColor: 0xaac4ff, moon: 1.25 },
    start: [0, 9],
    startYaw: 0,
  },
  {
    id: 2,
    title: "THE WHISPERING WOODS",
    subtitle: "It only moves when you are not looking.",
    location: "Hollow Forest // Western Treeline",
    accent: "#4dffb0",
    story: [
      "With power restored, ECHO picks up a distress signal from deep inside the forest, scattered across four encrypted data shards.",
      "The woods are quiet. Too quiet. Then ECHO whispers: 'Do not turn your flashlight off. It hunts in the dark.'",
    ],
    goal: "Collect all 4 signal shards and destroy the Stalkers hunting you through the trees.",
    steps: [
      {
        what: "Collect 4 SIGNAL SHARDS scattered through the forest",
        how: "Follow the violet beams. Picking up shards triggers the Stalkers, so be ready after the 1st and the 3rd.",
      },
      {
        what: "Survive the STALKER",
        how: "Keep your flashlight pointed at it. Light FREEZES it in place. A frozen Stalker cannot move or attack.",
      },
      {
        what: "Kill 2 Stalkers",
        how: "Freeze it with light, then shoot it. Use the Arc Rifle for sustained damage. Never let it reach you in the dark.",
      },
    ],
    tips: [
      "Stalkers freeze when you look at them with the flashlight on. Look away and they sprint.",
      "A pounding heartbeat and TV static mean a Stalker is close. Check your radar.",
      "Gloomwings (bats) dive in bursts. Shoot them as they circle.",
    ],
    threats: [
      { icon: "👤", name: "The Stalker", note: "Freezes in light, sprints in the dark. Hits very hard." },
      { icon: "🦇", name: "Gloomwing", note: "Flying swarm animal. Circles, then dives." },
      { icon: "🐺", name: "Gloom Hound", note: "Still hunting in packs." },
    ],
    objectives: [
      { id: "shards", label: "Collect signal shards", how: "Follow the violet beams", target: 4, icon: "💠" },
      { id: "stalkers", label: "Destroy the Stalkers", how: "Freeze with light, then shoot", target: 2, icon: "👤" },
    ],
    twistTitle: "THE DECODED SIGNAL",
    twist: [
      "The four shards lock together and the signal finally decodes. It is the HALCYON's pilot.",
      "'If you hear this, don't trust the quiet ones. The ones that stop when you look at them, I used to be one.'",
      "The Stalkers were crew. Something is turning people into hunters, and the source is south of here.",
    ],
    reward: { weapon: "scorch", text: "SCORCH-12 Plasma Scatter looted from a dead Stalker's pack." },
    sky: { fog: 0x071814, density: 0.016, hemiSky: 0x58b89e, hemiGround: 0x12221c, hemi: 1.15, moonColor: 0x8effd8, moon: 1.1 },
    start: [-46, -38],
    startYaw: 0.6,
  },
  {
    id: 3,
    title: "THE HIVE",
    subtitle: "They were never guarding eggs.",
    location: "The Hive // Eastern Caverns",
    accent: "#ff5a3c",
    story: [
      "The signal's source is a pulsing, living crater. Ribs of bone ring a red glow, and the ground breathes.",
      "ECHO has finally run the scans: three Nests are breeding the hunters. Burn them, and the horde stops growing.",
    ],
    goal: "Destroy all 3 Hive Nests and kill the Brutes that guard them.",
    steps: [
      {
        what: "Destroy 3 HIVE NESTS (glowing red egg clusters)",
        how: "Follow the red beams and compass markers. Shoot the Nest until it bursts. It spawns Hounds until it dies.",
      },
      {
        what: "Kill the 2 BRUTE guardians",
        how: "A Brute spawns when each of the first two Nests falls. When it roars, it is about to CHARGE. Sidestep at the last second.",
      },
      {
        what: "Keep your energy up",
        how: "Fight near the Nests and loot the cyan cells that creatures drop. Switch weapons with 1-4 or the mouse wheel.",
      },
    ],
    tips: [
      "Scorch-12 shreds Brutes at close range, and the Rail Cannon (later) pierces through everything.",
      "Brutes are slow but deadly. Strafe and keep moving. Their charge ends in a stun, which is your window to shoot.",
      "Don't fight in the open. Use bone ribs as cover against Hounds.",
    ],
    threats: [
      { icon: "🦍", name: "Brute", note: "Huge, slow, tanky. Charges after a roar." },
      { icon: "🥚", name: "Hive Nest", note: "Spawns Hounds. Destroy to progress." },
      { icon: "🐺", name: "Gloom Hound", note: "Endless while a Nest lives." },
      { icon: "🦇", name: "Gloomwing", note: "Harass from above." },
    ],
    objectives: [
      { id: "nests", label: "Destroy the Hive Nests", how: "Shoot the red egg clusters", target: 3, icon: "🥚" },
      { id: "brutes", label: "Kill the Brute guardians", how: "Dodge the charge, shoot the stun", target: 2, icon: "🦍" },
    ],
    twistTitle: "WHAT THE HIVE WAS HOLDING",
    twist: [
      "The last Nest bursts and the whole crater goes silent. Then it begins to shake.",
      "The Hive was not breeding an army. It was a lock, and you just broke it.",
      "Something enormous is climbing out of the ground to the north. ECHO says: 'Subject 7... it is calling your name.'",
    ],
    reward: { weapon: "rail", text: "RX-1 Rail Cannon: pierces every enemy in a line." },
    sky: { fog: 0x1a0810, density: 0.016, hemiSky: 0xd05c48, hemiGround: 0x240c0c, hemi: 1.2, moonColor: 0xff9470, moon: 1.15 },
    start: [38, -34],
    startYaw: -0.8,
  },
  {
    id: 4,
    title: "THE APEX",
    subtitle: "It was waiting for you to wake it.",
    location: "Obelisk Arena // Northern Ruins",
    accent: "#c24dff",
    story: [
      "Storm clouds boil above a ring of ancient obelisks. In the center, the ground splits open.",
      "The Apex rises. Every Hound, every Stalker, every wing in the dark was a piece of it, and it wants the piece it lost.",
    ],
    goal: "Destroy the Apex, then run to the extraction beacon before the horde catches you.",
    steps: [
      {
        what: "Destroy the APEX predator",
        how: "It spits plasma orbs (strafe), leaps to slam the ground (run away from the shadow) and summons Hounds at half health. Use the Rail Cannon and Scorch up close.",
      },
      {
        what: "Run to the EXTRACTION BEACON",
        how: "A green beacon lights up once the Apex falls. Sprint with SHIFT and don't stop. Everything left alive will chase you.",
      },
    ],
    tips: [
      "Keep moving. The Apex's slam telegraphs with a dark circle and a roar.",
      "Use obelisks to block plasma orbs.",
      "Sprint uses stamina. Release SHIFT to recover it.",
    ],
    threats: [
      { icon: "🕷", name: "The Apex", note: "Final boss. Orbs, slams, summons Hounds at 50%." },
      { icon: "🐺", name: "Gloom Hound", note: "Called by the Apex." },
      { icon: "👤", name: "Stalker", note: "Hunts you during the final run." },
    ],
    objectives: [
      { id: "apex", label: "Destroy the Apex", how: "Strafe orbs, avoid the slam", target: 1, icon: "🕷" },
      { id: "extract", label: "Reach the extraction beacon", how: "Sprint to the green beam", target: 1, icon: "🚀" },
    ],
    twistTitle: "SUBJECT 7",
    twist: [
      "You reach the beacon. ECHO finally speaks in full, no longer a ship AI, but a voice you know.",
      "'You were never the cargo handler. You were the first subject. The Apex was your clone. It woke you so it wouldn't be alone.'",
      "You step into the dropship and look out of the window. The forest is watching. And one pair of eyes looks just like yours.",
    ],
    sky: { fog: 0x100824, density: 0.015, hemiSky: 0xa66ae8, hemiGround: 0x1b0e2a, hemi: 1.3, moonColor: 0xd2a8ff, moon: 1.3 },
    start: [0, 36],
    startYaw: Math.PI,
  },
];

export interface WeaponDef {
  id: WeaponId;
  slot: number;
  name: string;
  tag: string;
  desc: string;
  dmg: number;
  rate: number;
  cost: number;
  pellets: number;
  spread: number;
  auto: boolean;
  pierce: boolean;
  color: number;
  width: number;
  css: string;
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pulse: {
    id: "pulse",
    slot: 1,
    name: "VX-9 PULSE PISTOL",
    tag: "UNLIMITED",
    desc: "Reliable cyan bolts. Never runs dry.",
    dmg: 32,
    rate: 0.2,
    cost: 0,
    pellets: 1,
    spread: 0.003,
    auto: true,
    pierce: false,
    color: 0x22e5ff,
    width: 0.04,
    css: "#22e5ff",
  },
  arc: {
    id: "arc",
    slot: 2,
    name: "ARC-7 LASER RIFLE",
    tag: "FULL AUTO",
    desc: "Rapid-fire magenta beam. Burns energy fast.",
    dmg: 14,
    rate: 0.08,
    cost: 1,
    pellets: 1,
    spread: 0.01,
    auto: true,
    pierce: false,
    color: 0xff2bd6,
    width: 0.034,
    css: "#ff2bd6",
  },
  scorch: {
    id: "scorch",
    slot: 3,
    name: "SCORCH-12 SCATTER",
    tag: "CLOSE RANGE",
    desc: "Seven plasma beams per blast. Crushes Brutes.",
    dmg: 14,
    rate: 0.7,
    cost: 6,
    pellets: 7,
    spread: 0.07,
    auto: false,
    pierce: false,
    color: 0xffa020,
    width: 0.044,
    css: "#ffa020",
  },
  rail: {
    id: "rail",
    slot: 4,
    name: "RX-1 RAIL CANNON",
    tag: "PIERCING",
    desc: "A massive beam that punches through everything.",
    dmg: 155,
    rate: 1.15,
    cost: 9,
    pellets: 1,
    spread: 0,
    auto: false,
    pierce: true,
    color: 0x9dff4d,
    width: 0.1,
    css: "#9dff4d",
  },
};

export const WEAPON_ORDER: WeaponId[] = ["pulse", "arc", "scorch", "rail"];

export function unlockedWeapons(chapterIndex: number): WeaponId[] {
  const list: WeaponId[] = ["pulse"];
  for (let i = 0; i < chapterIndex; i++) {
    const r = CHAPTERS[i].reward;
    if (r) list.push(r.weapon);
  }
  return list;
}
