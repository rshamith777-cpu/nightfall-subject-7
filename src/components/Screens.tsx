import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";
import { CHAPTERS, WEAPONS, unlockedWeapons } from "../game/chapters";
import type { GraphicsSettings, QualityPreset, Stats } from "../game/types";

const accentStyle = (c: string) => ({ ["--accent" as string]: c }) as CSSProperties;
const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function Keys({ isTouch = false }: { isTouch?: boolean }) {
  const rows: [string, string][] = isTouch
    ? [
        ["LEFT STICK", "Move & sprint"],
        ["RIGHT DRAG", "Look / Aim"],
        ["FIRE", "Fire laser"],
        ["JUMP", "Jump"],
        ["🔦", "Flashlight"],
        ["USE", "Interact"],
        ["↻GUN", "Switch weapon"],
        ["⏸ PAUSE", "Pause & settings"],
      ]
    : [
        ["W A S D", "Move"],
        ["MOUSE", "Look"],
        ["LEFT CLICK", "Fire laser"],
        ["SHIFT", "Sprint"],
        ["SPACE", "Jump"],
        ["F", "Flashlight"],
        ["E", "Interact"],
        ["1 2 3 4 / WHEEL", "Weapons"],
        ["M / TAB", "Mission log"],
        ["ESC", "Pause"],
      ];
  return (
    <div className="grid grid-cols-1 gap-x-8 gap-y-1.5 sm:grid-cols-2">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between gap-3 text-[13px] sm:text-[15px]">
          <span className="keycap whitespace-nowrap">{k}</span>
          <span className="text-white/75">{v}</span>
        </div>
      ))}
    </div>
  );
}

export function SettingsBtn({ quality, onOpen }: { quality: QualityPreset; onOpen: () => void }) {
  return (
    <button onClick={onOpen} className="ghost pointer-events-auto px-4 py-2 text-[11px]" title="Graphics & FPS settings">
      ⚙ GFX: {quality.toUpperCase()}
    </button>
  );
}

export function SettingsModal({
  gfx,
  muted,
  onChange,
  onMute,
  onClose,
}: {
  gfx: GraphicsSettings;
  muted: boolean;
  onChange: (next: GraphicsSettings) => void;
  onMute: () => void;
  onClose: () => void;
}) {
  const presets: { id: QualityPreset; label: string; desc: string }[] = [
    { id: "low", label: "LOW", desc: "0.7x res · 55m view · max FPS for low-spec PCs" },
    { id: "medium", label: "MEDIUM", desc: "0.95x res · 85m view · balanced smooth play" },
    { id: "high", label: "HIGH", desc: "1.25x res · 115m view · flashlight shadows" },
    { id: "ultra", label: "ULTRA", desc: "1.5x res · 150m view · full moon + flashlight shadows" },
  ];
  const caps: { val: 0 | 30 | 60; label: string }[] = [
    { val: 30, label: "30 FPS" },
    { val: 60, label: "60 FPS" },
    { val: 0, label: "UNLIMITED" },
  ];
  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="big-panel w-full max-w-lg p-6" style={accentStyle("#22e5ff")}>
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <div className="neon font-tech text-[10px] tracking-[0.4em]">SYSTEM CONFIGURATION</div>
            <h3 className="font-cinzel text-2xl font-black text-white">GRAPHICS & FPS</h3>
          </div>
          <button onClick={onClose} className="ghost px-3 py-1.5 text-[11px]">
            ✕ CLOSE
          </button>
        </div>

        <div className="mt-5 space-y-5">
          <div>
            <div className="mb-2 font-tech text-[11px] tracking-[0.3em] text-white/60">GRAPHICS QUALITY</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {presets.map((p) => {
                const active = gfx.quality === p.id;
                return (
                  <button
                    key={p.id}
                    onClick={() => onChange({ ...gfx, quality: p.id })}
                    className={`border px-3 py-2.5 font-tech text-xs font-bold tracking-wider transition ${
                      active ? "border-[#22e5ff] bg-[#22e5ff]/20 text-[#22e5ff]" : "border-white/15 bg-black/40 text-white/70 hover:border-white/40"
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-2 font-body text-xs text-white/60">
              {presets.find((p) => p.id === gfx.quality)?.desc}
            </div>
          </div>

          <div>
            <div className="mb-2 font-tech text-[11px] tracking-[0.3em] text-white/60">FPS LIMIT</div>
            <div className="grid grid-cols-3 gap-2">
              {caps.map((c) => {
                const active = gfx.fpsCap === c.val;
                return (
                  <button
                    key={c.val}
                    onClick={() => onChange({ ...gfx, fpsCap: c.val })}
                    className={`border px-3 py-2 font-tech text-xs font-bold tracking-wider transition ${
                      active ? "border-[#4dffb0] bg-[#4dffb0]/20 text-[#4dffb0]" : "border-white/15 bg-black/40 text-white/70 hover:border-white/40"
                    }`}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
            <div className="flex gap-1.5">
              {(["auto", "on", "off"] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onChange({ ...gfx, touchControls: mode })}
                  className={`border px-2.5 py-1.5 font-tech text-[10px] font-bold tracking-wider ${
                    gfx.touchControls === mode ? "border-[#ffd23a] bg-[#ffd23a]/20 text-[#ffd23a]" : "border-white/15 bg-black/40 text-white/65"
                  }`}
                >
                  TOUCH: {mode.toUpperCase()}
                </button>
              ))}
            </div>
            <button
              onClick={() => onChange({ ...gfx, showFps: !gfx.showFps })}
              className="ghost px-3 py-1.5 text-[10px]"
            >
              {gfx.showFps ? "📊 FPS: ON" : "📊 FPS: OFF"}
            </button>
            <SoundBtn muted={muted} onToggle={onMute} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function SoundBtn({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button onClick={onToggle} className="ghost pointer-events-auto px-4 py-2 text-[11px]">
      {muted ? "🔇 SOUND OFF" : "🔊 SOUND ON"}
    </button>
  );
}

function Layer({ children, dim = "bg-black/55" }: { children: ReactNode; dim?: string }) {
  return (
    <div className={`pointer-events-auto absolute inset-0 z-20 overflow-hidden ${dim}`}>
      <div className="scanlines" />
      {children}
    </div>
  );
}

// ------------------------------------------------------------------ INTRO LOADING
export function IntroLoadingScreen({ progress, status }: { progress: number; status: string }) {
  return (
    <Layer dim="bg-[#02050c]/95">
      <div className="vignette" />
      <div className="relative flex h-full flex-col items-center justify-center p-6 text-center" style={accentStyle("#22e5ff")}>
        <div className="mb-2 font-tech text-[11px] font-bold tracking-[0.5em] text-[#ff2bd6]">
          BATH GAME JAM 2026 // OUT OF THIS WORLD
        </div>
        <h1 className="glitch font-cinzel text-5xl font-black leading-none tracking-[0.08em] text-white md:text-7xl" data-text="NIGHTFALL">
          NIGHTFALL
        </h1>
        <div className="neon font-tech mt-1 text-xl font-bold tracking-[0.55em] md:text-2xl">SUBJECT 7</div>
        <div className="mt-8 w-full max-w-md">
          <div className="mb-2 flex items-center justify-between font-tech text-xs tracking-[0.25em]">
            <span className="text-white/70">{status}</span>
            <span className="neon">{progress}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full border border-white/15 bg-black/60">
            <div
              className="h-full transition-all duration-200"
              style={{
                width: `${progress}%`,
                background: "linear-gradient(90deg, #22e5ff, #ffffff)",
                boxShadow: "0 0 14px #22e5ff",
              }}
            />
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ MAIN MENU
export function MainMenu({
  unlocked,
  onStart,
  onPick,
  muted,
  onMute,
  quality,
  onOpenSettings,
  isTouch = false,
}: {
  unlocked: number;
  onStart: () => void;
  onPick: (i: number) => void;
  muted: boolean;
  onMute: () => void;
  quality: QualityPreset;
  onOpenSettings: () => void;
  isTouch?: boolean;
}) {
  return (
    <Layer dim="bg-gradient-to-r from-black/90 via-black/60 to-black/10">
      <div className="vignette" />
      <div className="absolute right-3 top-3 z-30 flex items-center gap-2 sm:right-5 sm:top-5">
        <SettingsBtn quality={quality} onOpen={onOpenSettings} />
        <SoundBtn muted={muted} onToggle={onMute} />
      </div>
      <div className="scroll-thin relative flex h-full touch-pan-y overflow-y-auto px-4 py-12 sm:px-8 sm:py-8 md:px-16">
        <div className="fade-up m-auto ml-0 w-full max-w-4xl">
          <div className="mb-2 flex items-center gap-3 font-display text-[10px] font-bold tracking-[0.35em] text-[#ff2bd6] sm:mb-3 sm:text-[11px] sm:tracking-[0.5em]">
            <span className="h-[2px] w-8 bg-[#ff2bd6] sm:w-12" /> 3D SURVIVAL HORROR · LASER SHOOTER
          </div>
          <h1 className="glitch font-cinzel text-4xl font-black leading-none tracking-[0.08em] text-white sm:text-6xl md:text-8xl" data-text="NIGHTFALL" style={{ textShadow: "0 0 40px rgba(34,229,255,0.35)" }}>
            NIGHTFALL
          </h1>
          <div className="neon font-tech mt-1 text-lg font-bold tracking-[0.4em] sm:text-2xl sm:tracking-[0.55em] md:text-3xl">SUBJECT 7</div>
          <p className="font-story mt-3 max-w-xl text-sm leading-relaxed text-white/85 sm:mt-6 sm:text-xl">
            You wake in a burning wreck on a moon that isn't on any chart. Something is circling you in the dark.
            <span className="italic text-[#ff5a6a]"> It knows your heartbeat.</span> Light is your lifeline. Lasers are your answer.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-8 sm:gap-4">
            <button onClick={onStart} className="cta pulse-glow px-8 py-3 text-sm sm:px-10 sm:py-4 sm:text-base" style={accentStyle("#22e5ff")}>
              {unlocked > 0 ? `CONTINUE · CHAPTER ${Math.min(unlocked + 1, 4)}` : "BEGIN MISSION"}
            </button>
            {unlocked > 0 && (
              <button onClick={() => onPick(0)} className="ghost px-5 py-3 text-xs sm:px-6 sm:py-4">
                NEW GAME
              </button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-10 sm:gap-3">
            <div className="font-display text-[11px] font-bold tracking-[0.4em] text-white/50">CHAPTER SELECT</div>
            <span className="border border-[#4dffb0]/50 bg-[#4dffb0]/10 px-2.5 py-0.5 font-display text-[9px] font-black tracking-[0.25em] text-[#4dffb0]">
              ALL CHAPTERS UNLOCKED FOR TESTING
            </span>
          </div>
          <div className="mt-2.5 grid max-w-4xl grid-cols-2 gap-2.5 sm:mt-3 sm:grid-cols-4 sm:gap-3">
            {CHAPTERS.map((c, i) => {
              const cleared = i < unlocked;
              return (
                <button
                  key={c.id}
                  onClick={() => onPick(i)}
                  className="hud-panel group p-4 text-left transition hover:-translate-y-1"
                  style={accentStyle(c.accent)}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs font-black tracking-[0.25em]" style={{ color: c.accent }}>
                      CH.{String(c.id).padStart(2, "0")}
                    </span>
                    <span className="text-sm">{cleared ? "✔" : "▶"}</span>
                  </div>
                  <div className="mt-1 font-cinzel text-[15px] font-bold leading-tight text-white group-hover:text-[var(--accent)]">{c.title}</div>
                  <div className="mt-1 text-[13px] leading-tight text-white/60">{c.location}</div>
                </button>
              );
            })}
          </div>

          <div className="mt-5 grid max-w-3xl gap-4 sm:mt-8 sm:gap-6 md:grid-cols-[1.2fr_1fr]">
            <div className="hud-panel p-4">
              <div className="mb-3 font-display text-[11px] font-bold tracking-[0.35em] text-white/50">
                {isTouch ? "TOUCH CONTROLS" : "CONTROLS"}
              </div>
              <Keys isTouch={isTouch} />
            </div>
            <div className="hud-panel p-4 text-[14px] leading-snug text-white/70">
              <div className="mb-2 font-display text-[11px] font-bold tracking-[0.35em] text-white/50">ARSENAL & TECH</div>
              Four laser weapons, five predator types, four story chapters with a twist each.
              <div className="mt-2 text-white/45">Built with three.js (free open-source SDK), Unreal-style HDR bloom, procedural creature models and synthesized audio. No downloads needed.</div>
            </div>
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ BRIEFING
export function Briefing({
  index,
  onDeploy,
  onBack,
  isTouch = false,
}: {
  index: number;
  onDeploy: () => void;
  onBack: () => void;
  isTouch?: boolean;
}) {
  const c = CHAPTERS[index];
  const weapons = unlockedWeapons(index);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Enter") {
        e.preventDefault();
        onDeploy();
      } else if (e.code === "Escape") {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDeploy, onBack]);
  return (
    <Layer dim="bg-black/60">
      <div className="vignette" />
      <div className="scroll-thin relative flex h-full items-start justify-center overflow-y-auto p-3 md:items-center md:p-6" style={accentStyle(c.accent)}>
        <div className="big-panel fade-up w-full max-w-6xl p-5 md:p-6">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <div className="neon font-display text-xs font-black tracking-[0.5em]">CHAPTER {String(c.id).padStart(2, "0")} · BRIEFING</div>
              <h2 className="mt-1 font-cinzel text-4xl font-black tracking-wider text-white md:text-5xl">{c.title}</h2>
              <div className="font-story mt-1 text-lg italic text-white/65">“{c.subtitle}”</div>
            </div>
            <div className="text-right font-display text-[11px] font-bold tracking-[0.3em] text-white/50">
              <div>LOCATION</div>
              <div className="neon text-sm">{c.location.toUpperCase()}</div>
            </div>
          </div>

          <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_1.35fr_1fr]">
            {/* story + goal */}
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-cinzel text-xs font-bold tracking-[0.25em] text-white/60">SITUATION</div>
                {c.story.map((s, i) => (
                  <p key={i} className="font-story mb-2 text-[15px] leading-relaxed text-white/85">
                    {s}
                  </p>
                ))}
              </div>
              <div className="border-l-4 bg-[#ffd23a]/10 px-4 py-3" style={{ borderColor: "#ffd23a" }}>
                <div className="font-cinzel text-xs font-bold tracking-[0.25em] text-[#ffd23a]">MAIN GOAL</div>
                <div className="font-story mt-1 text-[16px] font-semibold leading-snug text-white">{c.goal}</div>
              </div>
              <div>
                <div className="mb-2 font-cinzel text-xs font-bold tracking-[0.25em] text-white/60">LOADOUT</div>
                <div className="flex flex-wrap gap-2">
                  {weapons.map((id) => (
                    <span key={id} className="border px-2 py-1 font-tech text-[10px] font-bold tracking-wider" style={{ borderColor: WEAPONS[id].css, color: WEAPONS[id].css }}>
                      {WEAPONS[id].slot} · {WEAPONS[id].name}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* what to do */}
            <div>
              <div className="mb-3 font-cinzel text-xs font-bold tracking-[0.25em] text-[#ffd23a]">WHAT TO DO · HOW TO ACHIEVE IT</div>
              <div className="space-y-3">
                {c.steps.map((s, i) => (
                  <div key={i} className="hud-panel flex gap-4 p-4" style={{ animation: `fade-up .6s ${0.15 + i * 0.12}s ease-out both` }}>
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center bg-[var(--accent)] font-tech text-xl font-black text-black" style={{ clipPath: "polygon(0 0,80% 0,100% 20%,100% 100%,0 100%)" }}>
                      {i + 1}
                    </div>
                    <div>
                      <div className="font-body text-[17px] font-bold leading-tight text-white">{s.what}</div>
                      <div className="font-body mt-1 flex gap-2 text-[14px] leading-snug text-white/75">
                        <span className="pt-[2px] font-tech text-[9px] font-black tracking-widest text-[#ffd23a]">HOW▸</span>
                        <span>{s.how}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* threats + tips */}
            <div className="space-y-4">
              <div>
                <div className="mb-2 font-cinzel text-xs font-bold tracking-[0.25em] text-[#ff5a6a]">THREATS</div>
                <div className="space-y-2">
                  {c.threats.map((t) => (
                    <div key={t.name} className="flex items-center gap-3 border border-[#ff3355]/30 bg-[#ff3355]/10 px-3 py-2">
                      <span className="text-3xl">{t.icon}</span>
                      <div>
                        <div className="font-cinzel text-[13px] font-bold tracking-wider text-white">{t.name}</div>
                        <div className="font-story text-[13px] italic leading-tight text-white/70">{t.note}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 font-cinzel text-xs font-bold tracking-[0.25em] text-[#4dffb0]">FIELD TIPS</div>
                <ul className="font-story space-y-1.5 text-[14px] leading-snug text-white/80">
                  {c.tips.map((t) => (
                    <li key={t} className="flex gap-2">
                      <span className="text-[#4dffb0]">◆</span>
                      {t}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5">
            <button onClick={onBack} className="ghost px-6 py-3 text-xs">
              ◀ BACK
            </button>
            <div className="text-[12px] text-white/50 sm:text-[13px]">
              {isTouch ? "Touch joystick & drag-look enabled. Tap ⏸ PAUSE to pause." : "Your mouse will be captured. Press ESC to pause."}
            </div>
            <button onClick={onDeploy} className="cta pulse-glow px-12 py-4 text-base">
              DEPLOY ▶
            </button>
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ LOADING
export function LoadingScreen({
  index,
  progress,
  status,
  ready,
  onEnter,
}: {
  index: number;
  progress: number;
  status: string;
  ready: boolean;
  onEnter: () => void;
}) {
  const c = CHAPTERS[index];
  useEffect(() => {
    if (!ready) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        onEnter();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ready, onEnter]);

  return (
    <Layer dim="bg-black/85">
      <div className="vignette" />
      <div className="relative flex h-full flex-col items-center justify-center p-6 text-center" style={accentStyle(c.accent)}>
        <div className="big-panel fade-up w-full max-w-xl p-8">
          <div className="neon font-tech text-xs font-bold tracking-[0.45em]">
            DEPLOYING TO SECTOR // CH.{String(c.id).padStart(2, "0")}
          </div>
          <h2 className="mt-2 font-cinzel text-4xl font-black tracking-wider text-white md:text-5xl">{c.title}</h2>
          <p className="font-story mt-2 text-base italic text-white/65">“{c.subtitle}”</p>

          <div className="mt-7">
            <div className="mb-2 flex items-center justify-between font-tech text-xs tracking-[0.25em]">
              <span className="text-white/75">{status}</span>
              <span className="neon">{progress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/15 bg-black/60">
              <div
                className="h-full transition-all duration-200"
                style={{
                  width: `${progress}%`,
                  background: `linear-gradient(90deg, ${c.accent}, #ffffff)`,
                  boxShadow: `0 0 14px ${c.accent}`,
                }}
              />
            </div>
          </div>

          <div className="mt-6 min-h-[56px] flex items-center justify-center">
            {ready ? (
              <button onClick={onEnter} className="cta pulse-glow px-10 py-3.5 text-sm">
                ENTER SECTOR ▶
              </button>
            ) : (
              <div className="font-story text-sm text-white/55">
                Tip: {c.tips[0]}
              </div>
            )}
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ PAUSE
export function PauseScreen({
  chapter,
  onResume,
  onQuit,
  onRestart,
  muted,
  onMute,
  quality,
  onOpenSettings,
}: {
  chapter: number;
  onResume: () => void;
  onQuit: () => void;
  onRestart: () => void;
  muted: boolean;
  onMute: () => void;
  quality: QualityPreset;
  onOpenSettings: () => void;
}) {
  const c = CHAPTERS[chapter];
  return (
    <Layer dim="bg-black/70">
      <div className="relative flex h-full items-center justify-center overflow-y-auto p-4" style={accentStyle(c.accent)}>
        <div className="big-panel fade-in w-full max-w-3xl p-7">
          <div className="font-display text-[11px] font-bold tracking-[0.4em] text-white/50">PAUSED · CHAPTER {c.id}</div>
          <div className="neon font-display text-4xl font-black">{c.title}</div>
          <p className="mt-2 text-[17px] text-white/80">
            <b className="text-[#ffd23a]">GOAL:</b> {c.goal}
          </p>
          <div className="mt-4 grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              {c.steps.map((s, i) => (
                <div key={i} className="text-[15px] leading-snug">
                  <span className="mr-2 font-display font-black text-[var(--accent)]">{i + 1}.</span>
                  <b className="text-white">{s.what}</b>
                  <div className="ml-5 text-white/60">▸ {s.how}</div>
                </div>
              ))}
            </div>
            <div>
              <Keys />
              <div className="mt-3 text-[13px] leading-snug text-white/50">
                Mouse not capturing? Hold <b>RIGHT MOUSE</b> and move to look, or use the <b>ARROW KEYS</b>.
              </div>
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button onClick={onResume} className="cta pulse-glow px-10 py-3.5 text-sm">
              CLICK TO RESUME
            </button>
            <button onClick={onRestart} className="ghost px-5 py-3.5 text-[11px]">
              RESTART CHAPTER
            </button>
            <button onClick={onQuit} className="ghost px-5 py-3.5 text-[11px]">
              MAIN MENU
            </button>
            <div className="ml-auto flex items-center gap-2">
              <SettingsBtn quality={quality} onOpen={onOpenSettings} />
              <SoundBtn muted={muted} onToggle={onMute} />
            </div>
          </div>
        </div>
      </div>
    </Layer>
  );
}

function StatBox({ label, value, color = "#fff" }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="hud-panel px-4 py-3 text-center">
      <div className="font-display text-2xl font-black" style={{ color }}>
        {value}
      </div>
      <div className="font-display text-[9px] font-bold tracking-[0.3em] text-white/50">{label}</div>
    </div>
  );
}

// ------------------------------------------------------------------ CHAPTER COMPLETE
export function ChapterComplete({ index, stats, onNext }: { index: number; stats: Stats; onNext: () => void }) {
  const c = CHAPTERS[index];
  const next = CHAPTERS[index + 1];
  const acc = stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0;
  return (
    <Layer dim="bg-black/75">
      <div className="vignette" />
      <div className="scroll-thin relative flex h-full items-start justify-center overflow-y-auto p-4 md:items-center" style={accentStyle(c.accent)}>
        <div className="big-panel w-full max-w-4xl p-7 md:p-9">
          <div className="fade-in neon font-display text-xs font-black tracking-[0.5em]">CHAPTER {c.id} COMPLETE</div>
          <h2 className="fade-in font-cinzel text-4xl font-black tracking-wider text-white">{c.title}</h2>

          <div className="mt-5 border-l-4 border-[#ff2bd6] bg-[#ff2bd6]/10 p-5">
            <div className="fade-in font-display text-[11px] font-black tracking-[0.4em] text-[#ff2bd6]">⚠ TWIST · {c.twistTitle}</div>
            <div className="mt-2 space-y-2">
              {c.twist.map((t, i) => (
                <p key={i} className="font-story text-[17px] leading-relaxed text-white/90" style={{ animation: `fade-up .8s ${0.6 + i * 1.2}s ease-out both` }}>
                  {t}
                </p>
              ))}
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-[1fr_1.2fr]" style={{ animation: `fade-up .8s ${0.8 + c.twist.length * 1.0}s ease-out both` }}>
            <div className="grid grid-cols-3 gap-3">
              <StatBox label="KILLS" value={stats.kills} color="#4dffb0" />
              <StatBox label="ACCURACY" value={`${acc}%`} color="#22e5ff" />
              <StatBox label="TIME" value={fmtTime(stats.time)} color="#ffd23a" />
            </div>
            {c.reward && (
              <div className="hud-panel pulse-glow flex items-center gap-4 p-4" style={accentStyle(WEAPONS[c.reward.weapon].css)}>
                <div className="text-4xl">🔫</div>
                <div>
                  <div className="font-display text-[10px] font-black tracking-[0.3em] text-[#ffd23a]">NEW WEAPON UNLOCKED</div>
                  <div className="font-display text-lg font-black" style={{ color: WEAPONS[c.reward.weapon].css }}>
                    {WEAPONS[c.reward.weapon].name}
                  </div>
                  <div className="text-[14px] text-white/70">{c.reward.text}</div>
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-between gap-4" style={{ animation: `fade-up .8s ${1.2 + c.twist.length * 1.0}s ease-out both` }}>
            <div className="text-[14px] text-white/60">{next ? `Next: Chapter ${next.id} — ${next.title}` : ""}</div>
            <button onClick={onNext} className="cta pulse-glow px-10 py-4 text-sm">
              NEXT CHAPTER ▶
            </button>
          </div>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ DEAD
export function DeadScreen({ chapter, stats, onRetry, onQuit }: { chapter: number; stats: Stats; onRetry: () => void; onQuit: () => void }) {
  const c = CHAPTERS[chapter];
  const tip = useMemo(() => c.tips[Math.floor(Math.random() * c.tips.length)], [c]);
  return (
    <Layer dim="bg-[radial-gradient(ellipse_at_center,rgba(120,0,20,0.35),rgba(0,0,0,0.92))]">
      <div className="relative flex h-full flex-col items-center justify-center p-6 text-center" style={accentStyle("#ff3355")}>
        <div className="noise absolute inset-0 opacity-[0.12] mix-blend-screen" />
        <div className="fade-in font-display text-xs font-black tracking-[0.6em] text-[#ff3355]">CHAPTER {c.id} · {c.title}</div>
        <h2 className="glitch fade-up font-cinzel text-6xl font-black tracking-[0.12em] text-white md:text-8xl" data-text="SIGNAL LOST">
          SIGNAL LOST
        </h2>
        <p className="font-story fade-up mt-3 max-w-lg text-lg italic text-white/75" style={{ animationDelay: "0.3s" }}>
          The dark got you this time. Tip: {tip}
        </p>
        <div className="fade-up mt-6 grid grid-cols-3 gap-3" style={{ animationDelay: "0.5s" }}>
          <StatBox label="KILLS" value={stats.kills} color="#4dffb0" />
          <StatBox label="TIME" value={fmtTime(stats.time)} color="#ffd23a" />
          <StatBox label="DEATHS" value={stats.deaths} color="#ff3355" />
        </div>
        <div className="fade-up mt-8 flex gap-4" style={{ animationDelay: "0.7s" }}>
          <button onClick={onRetry} className="cta pulse-glow px-10 py-4 text-sm">
            RETRY CHAPTER
          </button>
          <button onClick={onQuit} className="ghost px-8 py-4 text-xs">
            MAIN MENU
          </button>
        </div>
      </div>
    </Layer>
  );
}

// ------------------------------------------------------------------ VICTORY
export function VictoryScreen({ stats, onAgain }: { stats: Stats; onAgain: () => void }) {
  const c = CHAPTERS[CHAPTERS.length - 1];
  const acc = stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0;
  return (
    <Layer dim="bg-black/80">
      <div className="vignette" />
      <div className="scroll-thin relative flex h-full items-start justify-center overflow-y-auto p-4 md:items-center" style={accentStyle("#2bff7a")}>
        <div className="big-panel w-full max-w-4xl p-8 text-center md:p-10">
          <div className="fade-in neon font-display text-xs font-black tracking-[0.6em]">MISSION COMPLETE</div>
          <h2 className="fade-up font-cinzel text-5xl font-black tracking-[0.15em] text-white md:text-7xl" style={{ textShadow: "0 0 40px rgba(43,255,122,0.5)" }}>
            EXTRACTED
          </h2>
          <div className="mx-auto mt-6 max-w-2xl border border-[#ff2bd6]/40 bg-[#ff2bd6]/10 p-5 text-left">
            <div className="font-display text-[11px] font-black tracking-[0.4em] text-[#ff2bd6]">⚠ FINAL TWIST · {c.twistTitle}</div>
            <div className="mt-2 space-y-2">
              {c.twist.map((t, i) => (
                <p key={i} className="font-story text-[17px] leading-relaxed text-white/90" style={{ animation: `fade-up .8s ${0.6 + i * 1.4}s ease-out both` }}>
                  {t}
                </p>
              ))}
            </div>
          </div>
          <div className="mx-auto mt-6 grid max-w-2xl grid-cols-2 gap-3 md:grid-cols-4" style={{ animation: `fade-up .8s ${0.8 + c.twist.length * 1.3}s ease-out both` }}>
            <StatBox label="KILLS" value={stats.kills} color="#4dffb0" />
            <StatBox label="ACCURACY" value={`${acc}%`} color="#22e5ff" />
            <StatBox label="LAST CH. TIME" value={fmtTime(stats.time)} color="#ffd23a" />
            <StatBox label="DEATHS" value={stats.deaths} color="#ff3355" />
          </div>
          <div className="mt-8" style={{ animation: `fade-up .8s ${1.2 + c.twist.length * 1.3}s ease-out both` }}>
            <button onClick={onAgain} className="cta pulse-glow px-12 py-4 text-sm">
              PLAY AGAIN
            </button>
            <div className="mt-4 text-xs tracking-widest text-white/40">THANK YOU FOR PLAYING NIGHTFALL: SUBJECT 7</div>
          </div>
        </div>
      </div>
    </Layer>
  );
}
