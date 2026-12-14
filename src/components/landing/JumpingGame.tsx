import { useCallback, useEffect, useRef, useState } from "react";
import { Gamepad2, X } from "lucide-react";

const W = 640;
const H = 360;
const GROUND = 296;
const PLAYER_X = 84;
const GRAVITY = 0.72;
const JUMP_VELOCITY = -13.8;
const DOUBLE_JUMP_VELOCITY = -12.2;
const BEST_KEY = "codequiz-jump-best";

type GameStatus = "idle" | "playing" | "dead";
type Obstacle = { x: number; w: number; h: number; spikes: number; type: "spike" | "slab" };
type Building = { x: number; w: number; h: number };

function makeBuildings(minH: number, maxH: number): Building[] {
  const buildings: Building[] = [];
  let x = -20;
  while (x < W + 260) {
    const w = 34 + Math.random() * 44;
    const h = minH + Math.random() * (maxH - minH);
    buildings.push({ x, w, h });
    x += w + 6 + Math.random() * 18;
  }
  return buildings;
}

function moveBuildings(buildings: Building[], dx: number, minH: number, maxH: number) {
  for (const b of buildings) b.x -= dx;
  while (buildings.length > 0 && buildings[0].x + buildings[0].w < -30) buildings.shift();
  let rightX = buildings.length ? buildings[buildings.length - 1].x + buildings[buildings.length - 1].w : 0;
  while (rightX < W + 260) {
    const w = 34 + Math.random() * 44;
    const h = minH + Math.random() * (maxH - minH);
    buildings.push({ x: rightX + 6 + Math.random() * 18, w, h });
    rightX = buildings[buildings.length - 1].x + w;
  }
}

export function JumpingGame({ onClose }: { onClose?: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const [status, setStatus] = useState<GameStatus>("idle");
  const [finalScore, setFinalScore] = useState(0);
  const [best, setBest] = useState<number>(() => {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch {
      return 0;
    }
  });

  const statusRef = useRef<GameStatus>("idle");
  const bestRef = useRef(best);
  const playerRef = useRef({ y: GROUND, vy: 0, onGround: true, jumps: 0, phase: 0 });
  const obstaclesRef = useRef<Obstacle[]>([]);
  const spawnTimerRef = useRef(70);
  const speedRef = useRef(5.2);
  const distanceRef = useRef(0);
  const farBuildingsRef = useRef<Building[]>(makeBuildings(70, 170));
  const nearBuildingsRef = useRef<Building[]>(makeBuildings(40, 110));

  const reset = useCallback(() => {
    playerRef.current = { y: GROUND, vy: 0, onGround: true, jumps: 0, phase: 0 };
    obstaclesRef.current = [];
    spawnTimerRef.current = 75;
    speedRef.current = 5.2;
    distanceRef.current = 0;
    statusRef.current = "playing";
    setStatus("playing");
    if (scoreRef.current) scoreRef.current.textContent = "0";
  }, []);

  const jump = useCallback(() => {
    if (statusRef.current === "dead") {
      reset();
      return;
    }
    if (statusRef.current === "idle") {
      reset();
      const p = playerRef.current;
      p.vy = JUMP_VELOCITY;
      p.jumps = 1;
      p.onGround = false;
      return;
    }
    const p = playerRef.current;
    if (p.jumps < 2) {
      p.vy = p.jumps === 0 ? JUMP_VELOCITY : DOUBLE_JUMP_VELOCITY;
      p.jumps += 1;
      p.onGround = false;
    }
  }, [reset]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== "Space" && e.code !== "ArrowUp" && e.code !== "KeyW") return;
      const target = e.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      e.preventDefault();
      jump();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [jump]);

  const step = useCallback((dt: number) => {
    if (statusRef.current !== "playing") return;
    const p = playerRef.current;
    const speed = speedRef.current;
    speedRef.current = Math.min(11, speed + 0.0028 * dt);
    distanceRef.current += speed * dt;
    if (scoreRef.current) scoreRef.current.textContent = String(Math.floor(distanceRef.current / 18));

    // player physics
    p.vy += GRAVITY * dt;
    p.y += p.vy * dt;
    if (p.y >= GROUND) {
      p.y = GROUND;
      p.vy = 0;
      p.onGround = true;
      p.jumps = 0;
    } else {
      p.onGround = false;
    }
    if (p.onGround) p.phase += 0.34 * dt;

    // spawn obstacles
    spawnTimerRef.current -= dt;
    if (spawnTimerRef.current <= 0) {
      const isSlab = Math.random() < 0.32;
      obstaclesRef.current.push({
        x: W + 40,
        w: isSlab ? 14 : 30 + Math.floor(Math.random() * 3) * 15,
        h: isSlab ? 132 + Math.random() * 26 : 20,
        spikes: isSlab ? 0 : 2 + Math.floor(Math.random() * 2),
        type: isSlab ? "slab" : "spike",
      });
      spawnTimerRef.current = 105 + Math.random() * 95;
    }

    // move obstacles + collision (forgiving hitboxes)
    const box = { x: PLAYER_X - 13, y: p.y - 40, w: 26, h: 40 };
    for (const o of obstaclesRef.current) {
      o.x -= speed * dt;
      const ox = o.x + (o.type === "spike" ? 6 : 2);
      const ow = o.w - (o.type === "spike" ? 12 : 4);
      const oy = o.type === "spike" ? GROUND - o.h + 6 : GROUND - o.h;
      const oh = o.h;
      if (box.x < ox + ow && box.x + box.w > ox && box.y + box.h > oy && box.y < oy + oh) {
        const score = Math.floor(distanceRef.current / 18);
        setFinalScore(score);
        if (score > bestRef.current) {
          bestRef.current = score;
          setBest(score);
          try {
            localStorage.setItem(BEST_KEY, String(score));
          } catch {
            /* ignore */
          }
        }
        statusRef.current = "dead";
        setStatus("dead");
        break;
      }
    }
    obstaclesRef.current = obstaclesRef.current.filter((o) => o.x + o.w > -20);

    // parallax buildings
    moveBuildings(farBuildingsRef.current, speed * 0.25 * dt, 70, 170);
    moveBuildings(nearBuildingsRef.current, speed * 0.55 * dt, 40, 110);
  }, []);

  const draw = useCallback((ctx: CanvasRenderingContext2D) => {
    const p = playerRef.current;
    // sky
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND);
    sky.addColorStop(0, "#8fd3f4");
    sky.addColorStop(1, "#d7f0fc");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // buildings (parallax)
    ctx.fillStyle = "#a9c8dd";
    for (const b of farBuildingsRef.current) ctx.fillRect(b.x, GROUND - b.h, b.w, b.h);
    ctx.fillStyle = "#7fa8c4";
    for (const b of nearBuildingsRef.current) ctx.fillRect(b.x, GROUND - b.h, b.w, b.h);

    // ground / platform (screenshot style): top + front face
    ctx.fillStyle = "#d9d9d9";
    ctx.fillRect(0, GROUND, W, H - GROUND);
    ctx.fillStyle = "#b5b5b5";
    ctx.fillRect(0, GROUND + 26, W, H - GROUND - 26);
    ctx.fillStyle = "#9a9a9a";
    ctx.fillRect(0, GROUND, W, 3);

    // obstacles
    for (const o of obstaclesRef.current) {
      if (o.type === "slab") {
        ctx.fillStyle = "#6f6f6f";
        ctx.fillRect(o.x, GROUND - o.h, o.w, o.h);
        ctx.fillStyle = "#8a8a8a";
        ctx.fillRect(o.x, GROUND - o.h, 4, o.h);
        ctx.fillStyle = "#555";
        ctx.fillRect(o.x + o.w - 3, GROUND - o.h, 3, o.h);
      } else {
        // shadow
        ctx.fillStyle = "rgba(0,0,0,0.15)";
        ctx.beginPath();
        ctx.ellipse(o.x + o.w / 2, GROUND + 4, o.w / 1.6, 4, 0, 0, Math.PI * 2);
        ctx.fill();
        // spikes
        ctx.fillStyle = "#2b2b2b";
        const stepW = o.w / Math.max(1, o.spikes);
        for (let i = 0; i < o.spikes; i++) {
          const sx = o.x + i * stepW;
          ctx.beginPath();
          ctx.moveTo(sx, GROUND);
          ctx.lineTo(sx + stepW / 2, GROUND - o.h);
          ctx.lineTo(sx + stepW, GROUND);
          ctx.closePath();
          ctx.fill();
        }
      }
    }

    // player shadow
    const airH = Math.max(0, GROUND - p.y);
    ctx.fillStyle = `rgba(0,0,0,${Math.max(0.08, 0.22 - airH / 900)})`;
    ctx.beginPath();
    ctx.ellipse(PLAYER_X, GROUND + 5, Math.max(7, 15 - airH / 18), 4, 0, 0, Math.PI * 2);
    ctx.fill();

    // stickman
    const running = p.onGround && statusRef.current === "playing";
    const s = running ? Math.sin(p.phase) : 0;
    const hipY = p.y - 16;
    const shoulderY = p.y - 30;
    const headY = p.y - 37;
    ctx.strokeStyle = "#111";
    ctx.fillStyle = "#111";
    ctx.lineWidth = 3;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const limb = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.stroke();
    };
    if (running) {
      limb(PLAYER_X, hipY, PLAYER_X + 6 + s * 9, hipY + 8, PLAYER_X + 4 + s * 11, p.y);
      limb(PLAYER_X, hipY, PLAYER_X - 4 - s * 9, hipY + 8, PLAYER_X - 3 - s * 11, p.y);
      limb(PLAYER_X, shoulderY, PLAYER_X - 6 - s * 8, shoulderY + 7, PLAYER_X - 5 - s * 9, shoulderY + 13);
      limb(PLAYER_X, shoulderY, PLAYER_X + 6 + s * 7, shoulderY + 7, PLAYER_X + 8 + s * 6, shoulderY + 13);
    } else if (!p.onGround) {
      // airborne: legs tucked forward, arms up
      limb(PLAYER_X, hipY, PLAYER_X + 8, hipY + 7, PLAYER_X + 11, p.y - 2);
      limb(PLAYER_X, hipY, PLAYER_X - 6, hipY + 8, PLAYER_X - 9, p.y - 5);
      limb(PLAYER_X, shoulderY, PLAYER_X + 8, shoulderY + 4, PLAYER_X + 11, shoulderY - 3);
      limb(PLAYER_X, shoulderY, PLAYER_X - 7, shoulderY + 4, PLAYER_X - 10, shoulderY - 2);
    } else {
      // standing (idle/dead)
      limb(PLAYER_X, hipY, PLAYER_X + 5, hipY + 8, PLAYER_X + 5, p.y);
      limb(PLAYER_X, hipY, PLAYER_X - 5, hipY + 8, PLAYER_X - 5, p.y);
      limb(PLAYER_X, shoulderY, PLAYER_X - 6, shoulderY + 7, PLAYER_X - 6, shoulderY + 13);
      limb(PLAYER_X, shoulderY, PLAYER_X + 6, shoulderY + 7, PLAYER_X + 6, shoulderY + 13);
    }
    // torso
    ctx.beginPath();
    ctx.moveTo(PLAYER_X, hipY);
    ctx.lineTo(PLAYER_X, shoulderY);
    ctx.stroke();
    // head
    ctx.beginPath();
    ctx.arc(PLAYER_X + 2, headY, 6, 0, Math.PI * 2);
    ctx.fill();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 16.666, 3) || 1;
      last = now;
      step(dt);
      draw(ctx);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [step, draw]);

  return (
    <div className="select-none">
      <div className="flex items-center gap-3 px-1 pb-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full neu-inset-sm">
          <Gamepad2 className="h-5 w-5 text-red" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-base font-bold leading-tight">Stickman Jump</p>
          <p className="text-xs text-muted-foreground">Quiz ready hone tak khelo!</p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game"
            className="grid h-9 w-9 shrink-0 place-items-center rounded-full neu-raised-sm neu-interactive"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>

      <div
        className="relative overflow-hidden rounded-2xl"
        onPointerDown={(e) => {
          e.preventDefault();
          jump();
        }}
      >
        <canvas ref={canvasRef} width={W} height={H} className="block h-auto w-full cursor-pointer touch-none" />
        <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-[#1a060c]/70 px-3 py-1 text-xs font-bold text-[#f8e9ec]">
          Score <span ref={scoreRef}>0</span> · Best {best}
        </div>
        {status === "idle" ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="animate-pulse rounded-full bg-[#1a060c]/70 px-4 py-2 text-sm font-semibold text-[#f8e9ec]">
              Tap, Click or press Space
            </div>
          </div>
        ) : null}
        {status === "dead" ? (
          <div className="absolute inset-0 grid place-items-center bg-[#1a060c]/55">
            <div className="text-center">
              <p className="font-display text-2xl font-extrabold tracking-wide text-white">GAME OVER</p>
              <p className="mt-1 text-sm text-[#f8e9ec]">
                Score {finalScore} · Best {best}
              </p>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  jump();
                }}
                className="mt-3 rounded-full px-5 py-2 text-sm font-bold text-white shadow-[var(--glow)] transition-transform hover:scale-105 active:scale-95"
                style={{ background: "var(--gradient-red)" }}
              >
                Retry
              </button>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex items-center justify-between gap-2 px-1 pt-3 text-xs text-muted-foreground">
        <span>Space · ↑ · Click · Tap = Jump (x2)</span>
        <span>Spikes &amp; slab se bacho!</span>
      </div>
    </div>
  );
}
