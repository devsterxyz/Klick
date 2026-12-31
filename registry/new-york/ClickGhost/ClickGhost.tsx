
"use client"

import { useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';

type Ghost = {
  x: number;
  y: number;
  vy: number;
  phase: number;
  size: number;
  life: number;
  decay: number;
};

type GhostColor =
  | 'white'
  | 'red'
  | 'blue'
  | 'green'
  | 'yellow'
  | 'purple'
  | 'pink'
  | 'cyan'
  | 'random';

type ClickGhostProps = {
  count?: number;
  scatter?: number;
  minSpeed?: number;
  maxSpeed?: number;
  size?: number;
  wobble?: number;
  decay?: number;
  color?: GhostColor;
  children?: ReactNode;
};

const MAX_PARTICLES = 120;
const CLICK_DELAY = 60;
const SPRITE_SIZE = 128;

let cachedGhostSprite: HTMLCanvasElement | null = null;

function getGhostSprite(): HTMLCanvasElement | null {
  if (cachedGhostSprite) return cachedGhostSprite;
  if (typeof document === 'undefined') return null;

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE;
  canvas.height = SPRITE_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.font = `${Math.round(SPRITE_SIZE * 0.85)}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('👻', SPRITE_SIZE / 2, SPRITE_SIZE / 2);

  cachedGhostSprite = canvas;
  return cachedGhostSprite;
}

export default function ClickGhost({
  count = 6,
  scatter = 40,
  minSpeed = 1,
  maxSpeed = 3,
  size = 24,
  wobble = 1.3,
  decay = 0.012,
  children,
}: ClickGhostProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ghostsRef = useRef<Ghost[]>([]);
  const isRunningRef = useRef<boolean>(false);
  const animationIdRef = useRef<number | null>(null);
  const lastClickRef = useRef<number>(0);

  // canvas is fixed full-viewport, so just sync size to window
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const syncSize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    syncSize();
    window.addEventListener('resize', syncSize);

    return () => {
      window.removeEventListener('resize', syncSize);
    };
  }, []);

  const startLoop = () => {
    if (isRunningRef.current) return;
    isRunningRef.current = true;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const draw = () => {
      if (ghostsRef.current.length === 0) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        isRunningRef.current = false;
        return;
      }

      const sprite = getGhostSprite();
      if (!sprite) {
        isRunningRef.current = false;
        return;
      }

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const ghosts = ghostsRef.current;
      let writeIndex = 0;

      for (let i = 0; i < ghosts.length; i++) {
        const p = ghosts[i];

        p.life -= p.decay;
        if (p.life <= 0) continue;

        p.y -= p.vy;
        p.x += Math.sin(p.phase + p.life * 10) * wobble;

        const drawSize = p.size * 1.35;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.drawImage(
          sprite,
          p.x - drawSize / 2,
          p.y - drawSize / 2,
          drawSize,
          drawSize
        );

        ghosts[writeIndex++] = p;
      }

      ghosts.length = writeIndex;
      ctx.globalAlpha = 1;

      animationIdRef.current = requestAnimationFrame(draw);
    };

    animationIdRef.current = requestAnimationFrame(draw);
  };

  useEffect(() => {
    return () => {
      if (animationIdRef.current !== null) {
        cancelAnimationFrame(animationIdRef.current);
      }
    };
  }, []);

  // click coordinates map directly to fixed canvas coords
  const handleClick = (e: React.MouseEvent) => {
    const now = performance.now();
    if (now - lastClickRef.current < CLICK_DELAY) return;
    lastClickRef.current = now;

    if (ghostsRef.current.length > MAX_PARTICLES) {
      ghostsRef.current.splice(0, count);
    }

    const x = e.clientX;
    const y = e.clientY;
    const PI2 = Math.PI * 2;

    for (let i = 0; i < count; i++) {
      ghostsRef.current.push({
        x: x + (Math.random() - 0.5) * scatter,
        y: y,
        vy: minSpeed + Math.random() * (maxSpeed - minSpeed),
        phase: Math.random() * PI2,
        size,
        life: 1.0,
        decay,
      });
    }

    startLoop();
  };

  return (
    <>
      {/* display:contents — invisible to layout, children participate in parent flex/grid directly */}
      <div style={{ display: 'contents' }} onClick={handleClick}>
        {children}
      </div>

      {/* canvas portalled to body — position:fixed, full viewport, above everything */}
      {typeof window !== 'undefined' &&
        createPortal(
          <canvas
            ref={canvasRef}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: '100vw',
              height: '100vh',
              pointerEvents: 'none',
              zIndex: 9999,
            }}
          />,
          document.body
        )}
    </>
  );
}