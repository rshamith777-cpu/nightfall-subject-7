import { useEffect, useRef, useState } from "react";
import { CHAPTERS, WEAPONS, WEAPON_ORDER } from "../game/chapters";
import type { LiveState, RadioMsg, Snapshot, ToastMsg } from "../game/types";
import { Compass, Radar } from "./Gauges";

export interface ToastItem extends ToastMsg {
  id: number;
}
export interface RadioItem extends RadioMsg {
  id: number;
}

function Bar({ value, max, color, h = 10, segments = 0 }: { value: number; max: number; color: string; h?: number; segments?: number }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className="relative w-full overflow-hidden rounded-[2px] bg-black/60 ring-1 ring-white/10" style={{ height: h }}>
      <div className="h-full transition-[width] duration-150" style={{ width: `${pct}%`, background: color, boxShadow: `0 0 12px ${color}` }} />
      {segments > 0 && (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: `repeating-linear-gradient(90deg, transparent 0, transparent calc(${100 / segments}% - 2px), rgba(0,0,0,0.75) calc(${100 / segments}% - 2px), rgba(0,0,0,0.75) ${100 / segments}%)` }}
        />
      )}
    </div>
  );
}

function RadioBox({ item, onDone }: { item: RadioItem; onDone: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    setN(0);
    const iv = setInterval(() => setN((v) => Math.min(item.text.length, v + 2)), 22);
    const to = setTimeout(onDone, 2200 + item.text.length * 48);
    return () => {
      clearInterval(iv);
      clearTimeout(to);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id]);
  return (
    <div className="hud-panel fade-in w-[min(720px,92vw)] px-5 py-3" style={{ ["--accent" as string]: "#4dffb0" }}>
      <div className="mb-1 flex items-center gap-2 font-display text-[10px] font-bold tracking-[0.3em] text-[#4dffb0]">
        <span className="blink inline-block h-2 w-2 rounded-full bg-[#4dffb0]" /> {item.speaker} // INCOMING TRANSMISSION
      </div>
      <p className="font-story text-[18px] leading-snug text-white/95">
        {item.text.slice(0, n)}
        <span className="blink text-[#4dffb0]">▌</span>
      </p>
    </div>
  );
}

export interface TouchActions {
  move: (x: number, y: number) => void;
  look: (dx: number, dy: number) => void;
  fire: (d: boolean) => void;
  sprint: (d: boolean) => void;
  jump: () => void;
  interact: () => void;
  flash: () => void;
  nextWeapon: () => void;
  pause: () => void;
}

export default function Hud({
  snap,
  getLive,
  toasts,
  radio,
  onRadioDone,
  showLog,
  showFps = true,
  touchActions = null,
}: {
  snap: Snapshot | null;
  getLive: () => LiveState;
  toasts: ToastItem[];
  radio: RadioItem[];
  onRadioDone: () => void;
  showLog: boolean;
  showFps?: boolean;
  touchActions?: TouchActions | null;
}) {
  const [hintVisible, setHintVisible] = useState(true);
  const [joyOffset, setJoyOffset] = useState({ x: 0, y: 0 });
  const joyPtr = useRef<number | null>(null);
  const joyOrigin = useRef({ x: 0, y: 0 });
  const lookPtr = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const t = setTimeout(() => setHintVisible(false), 26000);
    return () => clearTimeout(t);
  }, []);

  if (!snap) return null;
  const def = CHAPTERS[snap.chapter];
  const w = WEAPONS[snap.weapon];
  const lowHp = snap.hp < 32;
  const active = snap.objectives.find((o) => o.active);

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden font-body" style={{ ["--accent" as string]: def.accent }}>
      {/* screen fx */}
      <div className="vignette" />
      {snap.danger > 0.08 && (
        <div className="noise absolute inset-0 mix-blend-screen" style={{ opacity: Math.min(0.28, snap.danger * snap.danger * 0.35) }} />
      )}
      {snap.danger > 0.35 && (
        <div className="absolute inset-0" style={{ background: `radial-gradient(ellipse at center, transparent 50%, rgba(255,0,40,${(snap.danger - 0.3) * 0.5}) 100%)` }} />
      )}
      {lowHp && <div className="low-hp" />}
      {snap.hurtSeq > 0 && <div key={`h${snap.hurtSeq}`} className="hurt-flash" />}
      {snap.lightningSeq > 0 && <div key={`l${snap.lightningSeq}`} className="lightning-flash" />}
      {snap.hurtSeq > 0 && (
        <div key={`d${snap.hurtSeq}`} className="hurt-dir absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${snap.hurtAngle}rad)` }}>
          <div className="absolute -left-24 -top-[190px] h-24 w-48 rounded-[50%] border-t-[10px] border-[#ff2a4a]" style={{ filter: "drop-shadow(0 0 14px #f03)" }} />
        </div>
      )}

      {/* compass + toasts */}
      <div className="absolute left-1/2 top-2 flex -translate-x-1/2 flex-col items-center">
        <Compass getLive={getLive} />
        <div className="-mt-1.5 font-display text-[9px] tracking-[0.35em] text-white/45">
          CH.{String(def.id).padStart(2, "0")} · {def.location.toUpperCase()}
        </div>
        {snap.boss && (
          <div className="mt-3 w-[min(560px,42vw)]">
            <div className="mb-1 flex justify-between font-display text-xs font-black tracking-[0.3em] text-[#e08cff]">
              <span>☠ {snap.boss.name}</span>
              <span>{Math.ceil((snap.boss.hp / snap.boss.max) * 100)}%</span>
            </div>
            <Bar value={snap.boss.hp} max={snap.boss.max} color="linear-gradient(90deg,#8a1bff,#ff2bd6)" h={14} segments={20} />
          </div>
        )}
        {snap.timer && (
          <div className="mt-3 w-[min(460px,80vw)]">
            <div className="mb-1 flex justify-between font-display text-[11px] font-bold tracking-[0.25em] text-[#ffd23a]">
              <span>⚡ {snap.timer.label}</span>
              <span>{Math.floor(snap.timer.value)}s / {snap.timer.max}s</span>
            </div>
            <Bar value={snap.timer.value} max={snap.timer.max} color="linear-gradient(90deg,#ff9a1f,#ffe14a)" h={12} segments={15} />
          </div>
        )}
        <div className="mt-3 flex flex-col items-center gap-2">
          {toasts.slice(-3).map((t) => (
            <div
              key={t.id}
              className="toast-in hud-panel px-6 py-2 text-center"
              style={{ ["--accent" as string]: t.kind === "good" ? "#4dffb0" : t.kind === "bad" ? "#ff3355" : t.kind === "warn" ? "#ffb020" : "#22e5ff" }}
            >
              <div className="font-display text-[13px] font-black tracking-[0.25em]" style={{ color: "var(--accent)" }}>
                {t.title}
              </div>
              {t.text && <div className="text-sm text-white/80">{t.text}</div>}
            </div>
          ))}
        </div>
      </div>

      {/* objectives (bespoke tactical visor frame, responsive) */}
      <div
        className="absolute left-2 top-2 w-[178px] border-l-2 bg-[#040912]/70 px-2.5 py-2 backdrop-blur-sm sm:left-4 sm:top-4 sm:w-[270px] sm:px-3.5 sm:py-2.5"
        style={{
          borderColor: def.accent,
          clipPath: "polygon(0 0, calc(100% - 12px) 0, 100% 12px, 100% 100%, 0 100%)",
        }}
      >
        <div className="mb-1 flex items-center justify-between border-b border-white/10 pb-1">
          <div className="truncate font-cinzel text-[10px] font-bold tracking-[0.15em] text-white/90 sm:text-xs sm:tracking-[0.2em]">{def.title}</div>
          <span className="hidden font-tech text-[9px] tracking-widest text-white/50 sm:inline">[M] LOG</span>
        </div>
        <div className="space-y-1">
          {snap.objectives.map((o) => {
            const showVal = o.target > 1;
            return (
              <div key={o.id} className={o.active ? "" : "hidden opacity-45 sm:block"}>
                <div className="flex items-center gap-1.5 text-[11px] font-semibold sm:gap-2 sm:text-[13px]">
                  <span className="w-4 text-center text-xs sm:text-sm">{o.done ? "✔" : o.icon}</span>
                  <span className={`truncate ${o.done ? "text-[#4dffb0] line-through decoration-[#4dffb0]/50" : o.active ? "text-white" : "text-white/75"}`}>{o.label}</span>
                  {showVal && (
                    <span className="ml-auto font-tech text-[10px] font-bold sm:text-[11px]" style={{ color: o.done ? "#4dffb0" : def.accent }}>
                      {Math.floor(o.progress)}/{o.target}
                    </span>
                  )}
                </div>
                {showVal && !o.done && (
                  <div className="ml-5 mt-1 sm:ml-6">
                    <Bar value={o.progress} max={o.target} color={def.accent} h={3} />
                  </div>
                )}
                {o.active && <div className="ml-5 mt-0.5 hidden text-[11px] leading-snug text-white/60 sm:ml-6 sm:block">{o.how}</div>}
              </div>
            );
          })}
        </div>
      </div>

      {/* radar */}
      <div className="absolute right-2 top-2 flex flex-col items-end gap-1 sm:right-4 sm:top-4 sm:gap-1.5">
        <Radar getLive={getLive} size={touchActions ? 106 : 156} />
        <div
          className="flex gap-2 border-r-2 border-[#22e5ff]/50 bg-[#040912]/75 px-2 py-0.5 font-tech text-[9px] tracking-wider sm:gap-3 sm:px-3 sm:py-1 sm:text-[10px] sm:tracking-widest"
          style={{ clipPath: "polygon(8px 0, 100% 0, 100% 100%, 0 100%, 0 8px)" }}
        >
          <span className="text-white/50">
            K <span className="text-[#4dffb0]">{snap.kills}</span>
          </span>
          <span className="text-white/50">
            H <span className={snap.enemyCount ? "text-[#ff4a5a]" : "text-white/40"}>{snap.enemyCount}</span>
          </span>
          {showFps && (
            <span className="text-white/50">
              FPS <span className="text-[#22e5ff]">{snap.fps}</span>
            </span>
          )}
        </div>
      </div>

      {/* crosshair */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <div className="relative h-0 w-0">
          {[0, 90, 180, 270].map((r) => (
            <div key={r} className="absolute" style={{ transform: `rotate(${r}deg) translateY(-${10 + snap.cooldown * 12}px)` }}>
              <div className="-translate-x-1/2 rounded-full" style={{ width: 2, height: 9, background: w.css, boxShadow: `0 0 8px ${w.css}` }} />
            </div>
          ))}
          <div className="absolute -left-[1.5px] -top-[1.5px] h-[3px] w-[3px] rounded-full bg-white" />
          {snap.hitSeq > 0 && (
            <div key={`x${snap.hitSeq}`} className="hit-x absolute -left-3 -top-3 h-6 w-6">
              <div className="absolute left-1/2 top-0 h-full w-[2px] rotate-45" style={{ background: w.css, boxShadow: `0 0 8px ${w.css}` }} />
              <div className="absolute left-1/2 top-0 h-full w-[2px] -rotate-45" style={{ background: w.css, boxShadow: `0 0 8px ${w.css}` }} />
            </div>
          )}
          {snap.killSeq > 0 && (
            <div key={`k${snap.killSeq}`} className="hit-x absolute -left-5 -top-5 h-10 w-10">
              <div className="absolute inset-0 rounded-full border border-[#ff3355]/70" style={{ boxShadow: "0 0 14px rgba(255,51,85,0.6)" }} />
              <div className="absolute left-1/2 top-0 h-full w-[3px] rotate-45 bg-[#ff3355]" style={{ boxShadow: "0 0 10px #f35" }} />
              <div className="absolute left-1/2 top-0 h-full w-[3px] -rotate-45 bg-[#ff3355]" style={{ boxShadow: "0 0 10px #f35" }} />
            </div>
          )}
        </div>
        {snap.prompt && (
          <div className="hud-panel absolute left-1/2 top-16 -translate-x-1/2 whitespace-nowrap px-6 py-2 font-display text-sm font-black tracking-[0.2em] text-[#ffd23a]" style={{ ["--accent" as string]: "#ffd23a" }}>
            {snap.prompt}
          </div>
        )}
      </div>

      {/* vitals */}
      <div className="absolute bottom-2 left-2 w-[168px] space-y-1 sm:bottom-5 sm:left-5 sm:w-[290px] md:w-[340px]">
        <div className="hud-panel px-2.5 py-2 sm:px-4 sm:py-3">
          <div className="mb-1 flex items-end justify-between">
            <span className="font-display text-[9px] font-bold tracking-[0.25em] text-white/50 sm:text-[10px]">VITALS</span>
            <span className={`font-display text-xl font-black leading-none sm:text-3xl ${lowHp ? "blink text-[#ff3355]" : "text-white"}`}>
              {Math.ceil(snap.hp)}
              <span className="text-[10px] text-white/40 sm:text-xs"> / {snap.maxHp}</span>
            </span>
          </div>
          <Bar value={snap.hp} max={snap.maxHp} color={lowHp ? "linear-gradient(90deg,#ff1f4a,#ff6a3a)" : "linear-gradient(90deg,#1fff9a,#7dffcf)"} h={10} segments={10} />
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:mt-2 sm:gap-3">
            <div>
              <div className="mb-0.5 flex justify-between font-display text-[8px] font-bold tracking-widest text-white/50 sm:text-[9px]">
                <span>STAMINA</span>
              </div>
              <Bar value={snap.stamina} max={100} color="linear-gradient(90deg,#4d9bff,#9ad0ff)" h={4} />
            </div>
            <div>
              <div className="mb-0.5 flex justify-between font-display text-[8px] font-bold tracking-widest text-white/50 sm:text-[9px]">
                <span>LIGHT</span>
                <span className={snap.flashlight ? "text-[#ffe98a]" : "text-white/40"}>{snap.flashlight ? "ON" : "OFF"}</span>
              </div>
              <Bar value={snap.battery} max={100} color={snap.battery < 20 ? "#ff3355" : "linear-gradient(90deg,#ffd23a,#fff2a8)"} h={4} />
            </div>
          </div>
        </div>
      </div>

      {/* weapons */}
      <div className="absolute bottom-2 right-2 w-[176px] sm:bottom-5 sm:right-5 sm:w-[300px] md:w-[360px]">
        <div className="hud-panel px-2.5 py-2 sm:px-4 sm:py-3" style={{ ["--accent" as string]: w.css }}>
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <div className="hidden font-display text-[10px] font-bold tracking-[0.3em] text-white/50 sm:block">{w.tag}</div>
              <div className="truncate font-display text-xs font-black tracking-wider sm:text-base" style={{ color: w.css, textShadow: `0 0 14px ${w.css}` }}>
                {w.name}
              </div>
            </div>
            <div className="text-right">
              <div className="font-display text-xl font-black leading-none text-white sm:text-3xl">{w.cost === 0 ? "∞" : Math.floor(snap.energy)}</div>
              <div className="font-display text-[8px] tracking-widest text-white/50 sm:text-[9px]">ENERGY</div>
            </div>
          </div>
          <div className="mt-1.5 sm:mt-2">
            <Bar value={snap.energy} max={snap.maxEnergy} color={`linear-gradient(90deg, ${w.css}, #ffffff)`} h={5} segments={16} />
          </div>
          <div className="mt-2 hidden grid-cols-4 gap-2 sm:mt-3 sm:grid">
            {WEAPON_ORDER.map((id) => {
              const wd = WEAPONS[id];
              const has = snap.unlocked.includes(id);
              const cur = snap.weapon === id;
              return (
                <div
                  key={id}
                  className="relative flex h-11 flex-col items-center justify-center border text-center"
                  style={{
                    borderColor: cur ? wd.css : "rgba(255,255,255,0.12)",
                    background: cur ? `color-mix(in srgb, ${wd.css} 20%, transparent)` : "rgba(0,0,0,0.35)",
                    opacity: has ? 1 : 0.35,
                    boxShadow: cur ? `0 0 14px ${wd.css}55` : "none",
                  }}
                >
                  <span className="font-display text-[10px] font-black" style={{ color: has ? wd.css : "#889" }}>
                    {has ? wd.slot : "🔒"}
                  </span>
                  <span className="font-display text-[8px] font-bold tracking-wider text-white/70">{wd.name.split(" ")[0]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* touch controls for phone & tablet */}
      {touchActions && (
        <>
          {/* Right-side touch-drag look area */}
          <div
            className="pointer-events-auto absolute inset-y-0 right-0 z-10 w-1/2 touch-none"
            onPointerDown={(e) => {
              if (lookPtr.current !== null) return;
              lookPtr.current = e.pointerId;
              lookLast.current = { x: e.clientX, y: e.clientY };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (lookPtr.current !== e.pointerId) return;
              const dx = e.clientX - lookLast.current.x;
              const dy = e.clientY - lookLast.current.y;
              lookLast.current = { x: e.clientX, y: e.clientY };
              touchActions.look(dx, dy);
            }}
            onPointerUp={(e) => {
              if (lookPtr.current === e.pointerId) lookPtr.current = null;
            }}
            onPointerCancel={(e) => {
              if (lookPtr.current === e.pointerId) lookPtr.current = null;
            }}
          />

          {/* Top Pause button for mobile/tablet */}
          <button
            onClick={touchActions.pause}
            className="pointer-events-auto absolute left-2 top-[110px] z-30 border border-white/20 bg-black/60 px-2.5 py-1 font-tech text-[10px] tracking-widest text-white/80 backdrop-blur-sm sm:left-4 sm:top-[168px]"
          >
            ⏸ PAUSE
          </button>

          {/* Left Virtual Joystick */}
          <div
            className="pointer-events-auto absolute bottom-24 left-4 z-30 flex h-28 w-28 touch-none items-center justify-center rounded-full border-2 border-[#22e5ff]/35 bg-black/45 backdrop-blur-sm sm:bottom-28 sm:left-6 sm:h-32 sm:w-32"
            onPointerDown={(e) => {
              joyPtr.current = e.pointerId;
              const rect = e.currentTarget.getBoundingClientRect();
              joyOrigin.current = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (joyPtr.current !== e.pointerId) return;
              const maxR = 42;
              let dx = e.clientX - joyOrigin.current.x;
              let dy = e.clientY - joyOrigin.current.y;
              const d = Math.hypot(dx, dy);
              if (d > maxR) {
                dx = (dx / d) * maxR;
                dy = (dy / d) * maxR;
              }
              setJoyOffset({ x: dx, y: dy });
              const nx = dx / maxR;
              const ny = -dy / maxR;
              touchActions.move(nx, ny);
              touchActions.sprint(d > maxR * 0.85 && ny > 0.35);
            }}
            onPointerUp={(e) => {
              if (joyPtr.current === e.pointerId) {
                joyPtr.current = null;
                setJoyOffset({ x: 0, y: 0 });
                touchActions.move(0, 0);
                touchActions.sprint(false);
              }
            }}
            onPointerCancel={() => {
              joyPtr.current = null;
              setJoyOffset({ x: 0, y: 0 });
              touchActions.move(0, 0);
              touchActions.sprint(false);
            }}
          >
            <div
              className="h-11 w-11 rounded-full border-2 border-[#22e5ff] bg-[#22e5ff]/30 shadow-[0_0_16px_rgba(34,229,255,0.45)]"
              style={{ transform: `translate(${joyOffset.x}px, ${joyOffset.y}px)` }}
            />
          </div>

          {/* Right Action Cluster */}
          <div className="pointer-events-auto absolute bottom-24 right-4 z-30 flex flex-col items-end gap-2.5 sm:bottom-28 sm:right-6">
            <div className="flex gap-2">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchActions.flash();
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#ffd23a]/50 bg-black/60 font-tech text-[10px] font-bold text-[#ffd23a]"
              >
                🔦
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchActions.nextWeapon();
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-white/30 bg-black/60 font-tech text-[10px] font-bold text-white"
              >
                ↻GUN
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchActions.interact();
                }}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#4dffb0]/60 bg-black/60 font-tech text-[10px] font-bold text-[#4dffb0]"
              >
                USE
              </button>
            </div>
            <div className="flex items-center gap-3">
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchActions.jump();
                }}
                className="flex h-12 w-12 items-center justify-center rounded-full border border-white/30 bg-black/60 font-tech text-[10px] font-bold text-white"
              >
                JUMP
              </button>
              <button
                onPointerDown={(e) => {
                  e.stopPropagation();
                  touchActions.fire(true);
                }}
                onPointerUp={(e) => {
                  e.stopPropagation();
                  touchActions.fire(false);
                }}
                onPointerCancel={() => touchActions.fire(false)}
                className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-[#ff2bd6] bg-[#ff2bd6]/30 font-tech text-xs font-black tracking-wider text-white shadow-[0_0_20px_rgba(255,43,214,0.5)]"
              >
                FIRE
              </button>
            </div>
          </div>
        </>
      )}

      {/* radio */}
      <div className="absolute bottom-[200px] left-1/2 -translate-x-1/2">{radio.length > 0 && <RadioBox key={radio[0].id} item={radio[0]} onDone={onRadioDone} />}</div>

      {/* subtle bottom controls hint (desktop only) */}
      {hintVisible && !touchActions && (
        <div className="fade-in absolute bottom-3 left-1/2 hidden -translate-x-1/2 whitespace-nowrap border-b border-[#22e5ff]/35 bg-[#040912]/70 px-4 py-1 font-tech text-[10px] tracking-widest text-white/60 sm:block">
          WASD MOVE · SHIFT SPRINT · F LIGHT · E INTERACT · 1-4 WEAPONS · M LOG
        </div>
      )}

      {/* mission log */}
      {showLog && (
        <div className="fade-in absolute inset-0 flex items-center justify-center bg-black/40">
          <div className="big-panel scroll-thin max-h-[80vh] w-[min(820px,92vw)] overflow-y-auto p-7">
            <div className="font-display text-[11px] font-bold tracking-[0.35em] text-white/50">MISSION LOG · CHAPTER {def.id}</div>
            <div className="neon mb-1 font-cinzel text-3xl font-black tracking-wide">{def.title}</div>
            <p className="mb-4 text-lg text-white/80">
              <b className="text-[#ffd23a]">GOAL:</b> {def.goal}
            </p>
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <div className="mb-2 font-display text-xs font-black tracking-[0.25em] text-[#ffd23a]">WHAT TO DO</div>
                <div className="space-y-3">
                  {def.steps.map((s, i) => (
                    <div key={i} className="flex gap-3">
                      <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-sm bg-[var(--accent)] font-display text-sm font-black text-black">{i + 1}</div>
                      <div>
                        <div className="text-[16px] font-bold text-white">{s.what}</div>
                        <div className="text-[14px] text-white/65">▸ {s.how}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <div className="mb-2 font-display text-xs font-black tracking-[0.25em] text-[#ff5a6a]">THREATS</div>
                <div className="mb-4 space-y-1.5">
                  {def.threats.map((t) => (
                    <div key={t.name} className="text-[14px] text-white/80">
                      <span className="mr-1 text-lg">{t.icon}</span>
                      <b className="text-white">{t.name}</b> — {t.note}
                    </div>
                  ))}
                </div>
                <div className="mb-2 font-display text-xs font-black tracking-[0.25em] text-[#4dffb0]">TIPS</div>
                <ul className="space-y-1 text-[14px] text-white/75">
                  {def.tips.map((t) => (
                    <li key={t}>• {t}</li>
                  ))}
                </ul>
              </div>
            </div>
            {active && (
              <div className="mt-5 border-l-4 border-[#ffd23a] bg-[#ffd23a]/10 px-4 py-2 text-[15px]">
                <b className="text-[#ffd23a]">CURRENT OBJECTIVE:</b> {active.label} — {active.how}
              </div>
            )}
            <div className="mt-4 text-center font-display text-[10px] tracking-[0.3em] text-white/40">PRESS M OR TAB TO CLOSE</div>
          </div>
        </div>
      )}
    </div>
  );
}
