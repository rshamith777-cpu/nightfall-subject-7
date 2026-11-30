import { useCallback, useEffect, useRef, useState } from "react";
import { Engine } from "./game/Engine";
import type { GraphicsSettings, LiveState, Snapshot, Stats } from "./game/types";
import Hud, { type RadioItem, type ToastItem } from "./components/Hud";
import { Briefing, ChapterComplete, DeadScreen, IntroLoadingScreen, LoadingScreen, MainMenu, PauseScreen, SettingsModal, VictoryScreen } from "./components/Screens";
import { CHAPTERS } from "./game/chapters";
import { waitForChapterAssets } from "./game/assets";

type Phase = "intro" | "menu" | "briefing" | "loading" | "playing" | "paused" | "complete" | "dead" | "victory";

const EMPTY_LIVE: LiveState = { px: 0, pz: 0, yaw: 0, targets: [], enemies: [], time: 0 };
const EMPTY_STATS: Stats = { kills: 0, shots: 0, hits: 0, time: 0, deaths: 0 };

function loadProgress() {
  try {
    const raw = localStorage.getItem("nf_progress") || "0";
    if (!/^\d+$/.test(raw)) return 0;
    return Math.min(CHAPTERS.length, Math.max(0, parseInt(raw, 10) || 0));
  } catch {
    return 0;
  }
}

const DEFAULT_GFX: GraphicsSettings = { quality: "high", fpsCap: 60, showFps: true, touchControls: "auto" };

function detectTouch(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia?.("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function loadGfx(): GraphicsSettings {
  try {
    const raw = localStorage.getItem("nf_gfx");
    if (!raw) return DEFAULT_GFX;
    const p = JSON.parse(raw) as Partial<GraphicsSettings>;
    const q = p.quality === "low" || p.quality === "medium" || p.quality === "high" || p.quality === "ultra" ? p.quality : "high";
    const fpsCap = p.fpsCap === 0 || p.fpsCap === 30 || p.fpsCap === 60 ? p.fpsCap : 60;
    const showFps = typeof p.showFps === "boolean" ? p.showFps : true;
    const touchControls = p.touchControls === "auto" || p.touchControls === "on" || p.touchControls === "off" ? p.touchControls : "auto";
    return { quality: q, fpsCap, showFps, touchControls };
  } catch {
    return DEFAULT_GFX;
  }
}

export default function App() {
  const boxRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [phase, setPhaseState] = useState<Phase>("intro");
  const phaseRef = useRef<Phase>("intro");
  const setPhase = useCallback((p: Phase | ((p: Phase) => Phase)) => {
    setPhaseState((prev) => {
      const next = typeof p === "function" ? p(prev) : p;
      phaseRef.current = next;
      return next;
    });
  }, []);
  const [chapter, setChapter] = useState(0);
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [radio, setRadio] = useState<RadioItem[]>([]);
  const [showLog, setShowLog] = useState(false);
  const [muted, setMuted] = useState(false);
  const [gfx, setGfx] = useState<GraphicsSettings>(loadGfx);
  const [showSettings, setShowSettings] = useState(false);
  const [progress, setProgress] = useState(loadProgress);
  const [loadPct, setLoadPct] = useState(0);
  const [loadStatus, setLoadStatus] = useState("INITIALIZING...");
  const [loadReady, setLoadReady] = useState(false);
  const idRef = useRef(1);
  const progressRef = useRef(progress);
  progressRef.current = progress;

  useEffect(() => {
    const box = boxRef.current!;
    const engine = new Engine(box, {
      onSnapshot: (s) => setSnap(s),
      onRadio: (m) => setRadio((q) => [...q.slice(-3), { ...m, id: idRef.current++ }]),
      onToast: (t) => {
        const id = idRef.current++;
        setToasts((l) => [...l.slice(-4), { ...t, id }]);
        setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 3300);
      },
      onChapterComplete: (idx, st) => {
        const next = Math.max(progressRef.current, idx + 1);
        try {
          localStorage.setItem("nf_progress", String(next));
        } catch {
          /* ignore */
        }
        setProgress(next);
        setStats(st);
        setShowLog(false);
        setPhase("complete");
      },
      onDeath: (st) => {
        setStats(st);
        setShowLog(false);
        setPhase("dead");
      },
      onVictory: (st) => {
        try {
          localStorage.setItem("nf_progress", String(CHAPTERS.length));
        } catch {
          /* ignore */
        }
        setProgress(CHAPTERS.length);
        setStats(st);
        setShowLog(false);
        setPhase("victory");
      },
      onPause: () => setPhase((p) => (p === "playing" ? "paused" : p)),
      onResume: () => setPhase((p) => (p === "paused" || p === "playing" ? "playing" : p)),
    });
    engineRef.current = engine;
    engine.setGraphics(loadGfx());
    let cancelled = false;
    void waitForChapterAssets(0, (pct, lbl) => {
      if (!cancelled) {
        setLoadPct(pct);
        setLoadStatus(lbl);
      }
    }).then(() => {
      if (cancelled) return;
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (!cancelled) setPhase("menu");
        });
      });
    });
    return () => {
      cancelled = true;
      engine.dispose();
      engineRef.current = null;
    };
  }, [setPhase]);

  // mission log hotkeys
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.code === "KeyM" || e.code === "Tab") && phaseRef.current === "playing") {
        e.preventDefault();
        if (!e.repeat) setShowLog((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const getLive = useCallback(() => engineRef.current?.live ?? EMPTY_LIVE, []);

  const openBriefing = (i: number) => {
    engineRef.current?.sfx.init();
    engineRef.current?.sfx.ui();
    engineRef.current?.setCinematic(i);
    setChapter(i);
    setPhase("briefing");
  };

  const deploy = (i = chapter) => {
    const e = engineRef.current;
    if (!e) return;
    setToasts([]);
    setRadio([]);
    setShowLog(false);
    setSnap(null);
    setChapter(i);
    setLoadPct(10);
    setLoadStatus("PREPARING SECTOR...");
    setLoadReady(false);
    setPhase("loading");
    e.startChapter(i);
    void waitForChapterAssets(i, (pct, lbl) => {
      setLoadPct(pct);
      setLoadStatus(lbl);
    }).then(() => {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setLoadPct(100);
          setLoadStatus("SECTOR READY");
          setLoadReady(true);
        });
      });
    });
  };

  const isTouch = gfx.touchControls === "on" || (gfx.touchControls === "auto" && detectTouch());

  const enterSector = () => {
    const e = engineRef.current;
    if (!e) return;
    if (isTouch) e.enterTouchMode();
    else e.lock();
    setPhase("playing");
  };

  const touchActions = isTouch
    ? {
        move: (x: number, y: number) => engineRef.current?.setTouchMove(x, y),
        look: (dx: number, dy: number) => engineRef.current?.addTouchLook(dx, dy),
        fire: (d: boolean) => engineRef.current?.setTouchFire(d),
        sprint: (d: boolean) => engineRef.current?.setTouchSprint(d),
        jump: () => engineRef.current?.triggerJump(),
        interact: () => engineRef.current?.triggerInteract(),
        flash: () => engineRef.current?.triggerFlash(),
        nextWeapon: () => engineRef.current?.cycleWeapon(1),
        pause: () => engineRef.current?.pause(),
      }
    : null;

  const toMenu = () => {
    engineRef.current?.setCinematic(0);
    setShowLog(false);
    setPhase("menu");
  };

  const toggleMute = () => {
    setMuted((m) => {
      engineRef.current?.setMuted(!m);
      return !m;
    });
  };

  const updateGfx = (next: GraphicsSettings) => {
    setGfx(next);
    try {
      localStorage.setItem("nf_gfx", JSON.stringify(next));
    } catch {
      /* ignore */
    }
    engineRef.current?.setGraphics(next);
  };

  const playing = phase === "playing" || phase === "paused";

  return (
    <div className="relative h-full w-full select-none overflow-hidden bg-black">
      <div ref={boxRef} className="absolute inset-0" />

      {playing && (
        <Hud
          snap={snap}
          getLive={getLive}
          toasts={toasts}
          radio={radio}
          onRadioDone={() => setRadio((q) => q.slice(1))}
          showLog={showLog && phase === "playing"}
          showFps={gfx.showFps}
          touchActions={touchActions}
        />
      )}

      {phase === "intro" && <IntroLoadingScreen progress={loadPct} status={loadStatus} />}
      {phase === "menu" && (
        <MainMenu
          unlocked={progress}
          muted={muted}
          onMute={toggleMute}
          quality={gfx.quality}
          isTouch={isTouch}
          onOpenSettings={() => setShowSettings(true)}
          onStart={() => openBriefing(Math.min(progress, CHAPTERS.length - 1))}
          onPick={(i) => openBriefing(i)}
        />
      )}
      {phase === "briefing" && <Briefing index={chapter} isTouch={isTouch} onDeploy={() => deploy(chapter)} onBack={toMenu} />}
      {phase === "loading" && (
        <LoadingScreen index={chapter} progress={loadPct} status={loadStatus} ready={loadReady} onEnter={enterSector} />
      )}
      {phase === "paused" && (
        <PauseScreen
          chapter={chapter}
          muted={muted}
          onMute={toggleMute}
          quality={gfx.quality}
          onOpenSettings={() => setShowSettings(true)}
          onResume={() => engineRef.current?.resume()}
          onRestart={() => deploy(chapter)}
          onQuit={toMenu}
        />
      )}
      {showSettings && (
        <SettingsModal
          gfx={gfx}
          muted={muted}
          onChange={updateGfx}
          onMute={toggleMute}
          onClose={() => setShowSettings(false)}
        />
      )}
      {phase === "complete" && <ChapterComplete index={chapter} stats={stats} onNext={() => openBriefing(Math.min(chapter + 1, CHAPTERS.length - 1))} />}
      {phase === "dead" && <DeadScreen chapter={chapter} stats={stats} onRetry={() => deploy(chapter)} onQuit={toMenu} />}
      {phase === "victory" && <VictoryScreen stats={stats} onAgain={toMenu} />}
    </div>
  );
}
