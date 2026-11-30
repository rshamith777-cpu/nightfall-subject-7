import { useEffect, useRef } from "react";
import type { LiveState } from "../game/types";

const TAU = Math.PI * 2;
function norm(a: number) {
  while (a > Math.PI) a -= TAU;
  while (a < -Math.PI) a += TAU;
  return a;
}

export function Compass({ getLive }: { getLive: () => LiveState }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext("2d")!;
    let raf = 0;
    const W = cv.width;
    const H = cv.height;
    const labels: Record<number, string> = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" };
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const L = getLive();
      ctx.clearRect(0, 0, W, H);
      const heading = -L.yaw;
      const half = Math.PI / 2;
      const xOf = (rel: number) => W / 2 + (rel / half) * (W / 2);
      ctx.textAlign = "center";
      // ticks
      for (let deg = 0; deg < 360; deg += 15) {
        const rel = norm((deg * Math.PI) / 180 - heading);
        if (Math.abs(rel) > half) continue;
        const x = xOf(rel);
        const major = deg % 45 === 0;
        const fade = 1 - Math.abs(rel) / half;
        ctx.strokeStyle = `rgba(150,230,255,${0.2 + fade * 0.6})`;
        ctx.lineWidth = major ? 2 : 1;
        ctx.beginPath();
        ctx.moveTo(x, H - 8);
        ctx.lineTo(x, H - (major ? 20 : 14));
        ctx.stroke();
        if (major) {
          ctx.fillStyle = deg === 0 ? "#ff5a6a" : `rgba(200,245,255,${0.4 + fade * 0.6})`;
          ctx.font = '700 13px "Bitcount Single", "Roboto Flex", sans-serif';
          ctx.fillText(labels[deg], x, H - 26);
        }
      }
      // center notch
      ctx.fillStyle = "#22e5ff";
      ctx.beginPath();
      ctx.moveTo(W / 2 - 6, H - 3);
      ctx.lineTo(W / 2 + 6, H - 3);
      ctx.lineTo(W / 2, H - 10);
      ctx.fill();
      // markers
      const list = L.targets
        .map((t) => {
          const dx = t.x - L.px;
          const dz = t.z - L.pz;
          return { t, dist: Math.hypot(dx, dz), rel: norm(Math.atan2(dx, -dz) - heading) };
        })
        .sort((a, b) => b.dist - a.dist);
      for (const m of list) {
        const edge = Math.abs(m.rel) > half;
        const x = edge ? (m.rel > 0 ? W - 12 : 12) : xOf(m.rel);
        const y = 14;
        ctx.save();
        ctx.translate(x, y);
        ctx.shadowColor = m.t.color;
        ctx.shadowBlur = 12;
        ctx.fillStyle = m.t.color;
        if (edge) {
          ctx.beginPath();
          const s = m.rel > 0 ? 1 : -1;
          ctx.moveTo(s * 7, 0);
          ctx.lineTo(-s * 4, -7);
          ctx.lineTo(-s * 4, 7);
          ctx.fill();
        } else {
          ctx.rotate(Math.PI / 4);
          ctx.fillRect(-6, -6, 12, 12);
          ctx.fillStyle = "#02060c";
          ctx.fillRect(-2.5, -2.5, 5, 5);
        }
        ctx.restore();
        if (!edge) {
          ctx.fillStyle = m.t.color;
          ctx.font = '700 9px "Bitcount Single", "Roboto Flex", sans-serif';
          ctx.fillText(`${m.t.label} ${Math.round(m.dist)}m`, x, y + 22);
        }
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [getLive]);
  return <canvas ref={ref} width={620} height={74} className="h-[74px] w-[620px] max-w-[92vw]" />;
}

export function Radar({ getLive, size = 156, range = 90 }: { getLive: () => LiveState; size?: number; range?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const dpr = 2;
    cv.width = size * dpr;
    cv.height = size * dpr;
    const ctx = cv.getContext("2d")!;
    ctx.scale(dpr, dpr);
    let raf = 0;
    const R = size / 2 - 2;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const L = getLive();
      ctx.clearRect(0, 0, size, size);
      ctx.save();
      ctx.translate(size / 2, size / 2);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.clip();
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
      g.addColorStop(0, "rgba(10, 14, 24, 0.76)");
      g.addColorStop(1, "rgba(4, 6, 12, 0.88)");
      ctx.fillStyle = g;
      ctx.fillRect(-R, -R, R * 2, R * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      for (const f of [0.35, 0.7]) {
        ctx.beginPath();
        ctx.arc(0, 0, R * f, 0, TAU);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(-R, 0);
      ctx.lineTo(R, 0);
      ctx.moveTo(0, -R);
      ctx.lineTo(0, R);
      ctx.stroke();
      // subtle sweep
      const a = (L.time * 1.6) % TAU;
      const sg = ctx.createConicGradient(a - Math.PI / 2 - 0.75, 0, 0);
      sg.addColorStop(0, "rgba(255,255,255,0)");
      sg.addColorStop(0.12, "rgba(34,229,255,0.12)");
      sg.addColorStop(0.13, "rgba(255,255,255,0)");
      sg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(-R, -R, R * 2, R * 2);

      const fx = -Math.sin(L.yaw);
      const fz = -Math.cos(L.yaw);
      const rx = Math.cos(L.yaw);
      const rz = -Math.sin(L.yaw);
      const proj = (x: number, z: number) => {
        const dx = x - L.px;
        const dz = z - L.pz;
        return { sx: ((dx * rx + dz * rz) / range) * R, sy: (-(dx * fx + dz * fz) / range) * R };
      };
      // cardinal rim markers (N/E/S/W)
      ctx.font = '700 8px "Bitcount Single", "Roboto Flex", sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const cardinals: [string, number, number][] = [
        ["N", 0, -1],
        ["E", 1, 0],
        ["S", 0, 1],
        ["W", -1, 0],
      ];
      for (const [lbl, cx, cz] of cardinals) {
        const sx = (cx * rx + cz * rz) * (R - 9);
        const sy = -(cx * fx + cz * fz) * (R - 9);
        ctx.fillStyle = lbl === "N" ? "#ff5a6a" : "rgba(180,235,255,0.55)";
        ctx.fillText(lbl, sx, sy);
      }

      for (const e of L.enemies) {
        const { sx, sy } = proj(e.x, e.z);
        if (Math.hypot(sx, sy) > R) continue;
        const pulse = 0.6 + 0.4 * Math.sin(L.time * 8);
        if (e.kind === "stalker") {
          ctx.fillStyle = `rgba(230,250,255,${pulse})`;
          ctx.shadowColor = "#fff";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 4.5, 0, TAU);
          ctx.fill();
        } else if (e.kind === "nest") {
          ctx.fillStyle = "#ff8a20";
          ctx.fillRect(sx - 4, sy - 4, 8, 8);
        } else if (e.kind === "apex" || e.kind === "brute") {
          ctx.fillStyle = "#ff3355";
          ctx.shadowColor = "#f05";
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(sx, sy, 5.5, 0, TAU);
          ctx.fill();
        } else {
          ctx.fillStyle = e.kind === "bat" ? "#ff6df0" : "#ff4a4a";
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(sx, sy, 2.8, 0, TAU);
          ctx.fill();
        }
        ctx.shadowBlur = 0;
      }
      for (const t of L.targets) {
        const raw = proj(t.x, t.z);
        let { sx, sy } = raw;
        const d = Math.hypot(sx, sy);
        const distM = Math.round(Math.hypot(t.x - L.px, t.z - L.pz));
        const clamped = d > R - 10;
        if (clamped) {
          sx = (sx / d) * (R - 10);
          sy = (sy / d) * (R - 10);
        }
        const pulse = 0.65 + 0.35 * Math.sin(L.time * 6);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.strokeStyle = t.color;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, TAU);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = t.color;
        ctx.shadowColor = t.color;
        ctx.shadowBlur = 12;
        ctx.fillRect(-4.5, -4.5, 9, 9);
        ctx.restore();
        ctx.fillStyle = t.color;
        ctx.font = '700 8px "Bitcount Single", "Roboto Flex", sans-serif';
        ctx.textAlign = "center";
        ctx.fillText(`${t.label} ${distM}m`, sx, sy + (sy > R - 22 ? -11 : 13));
      }
      // player
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(34,229,255,0.12)";
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, R, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55);
      ctx.fill();
      ctx.fillStyle = "#e8fbff";
      ctx.beginPath();
      ctx.moveTo(0, -7);
      ctx.lineTo(5, 6);
      ctx.lineTo(0, 3);
      ctx.lineTo(-5, 6);
      ctx.fill();
      ctx.restore();
      ctx.strokeStyle = "rgba(34,229,255,0.35)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, R, 0, TAU);
      ctx.stroke();
      // Tactical outer ticks
      ctx.strokeStyle = "rgba(34,229,255,0.45)";
      ctx.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * TAU;
        ctx.beginPath();
        ctx.moveTo(size / 2 + Math.cos(ang) * (R - 4), size / 2 + Math.sin(ang) * (R - 4));
        ctx.lineTo(size / 2 + Math.cos(ang) * R, size / 2 + Math.sin(ang) * R);
        ctx.stroke();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [getLive, size, range]);
  return (
    <div className="relative rounded-full border border-[#22e5ff]/25 bg-[#030710]/80 p-1 shadow-[0_0_24px_rgba(0,0,0,0.8)]">
      <canvas ref={ref} style={{ width: size, height: size }} className="block rounded-full" />
    </div>
  );
}
