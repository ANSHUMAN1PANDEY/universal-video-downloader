import React, { useEffect, useRef } from 'react';

interface Particle {
  x: number;
  y: number;
  z: number; // depth layer 0.25 (far) .. 1.0 (near)
  radius: number;
  vy: number;
  vx: number;
  swayPhase: number;
  swaySpeed: number;
  alpha: number;
  hueShift: number;
}

export function AmbientBackdrop3D({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.25);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    // Clearly visible particle count scaled by viewport width
    const count = Math.max(28, Math.min(48, Math.round(width / 30)));

    const makeParticle = (randomY: boolean): Particle => {
      const z = 0.32 + Math.random() * 0.68; // 3D depth factor
      const baseR = isDark ? 2.8 + z * 4.8 : 4.2 + z * 6.0;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -18 - Math.random() * 60,
        z,
        radius: baseR,
        vy: isDark ? 0.65 + z * 1.35 : 0.75 + z * 1.25,
        vx: (Math.random() - 0.5) * 0.18,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.008 + Math.random() * 0.015,
        alpha: isDark ? 0.52 + z * 0.44 : 0.55 + z * 0.42,
        hueShift: Math.random(),
      };
    };

    const particles: Particle[] = Array.from({ length: count }, () => makeParticle(true));

    let rafId = 0;
    let lastTime = performance.now();
    let lastRender = lastTime;

    const drawSnowflake3D = (p: Particle) => {
      const r = p.radius;
      const grad = ctx.createRadialGradient(
        p.x - r * 0.28,
        p.y - r * 0.28,
        r * 0.1,
        p.x,
        p.y,
        r,
      );
      grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, p.alpha + 0.25)})`);
      grad.addColorStop(0.55, `rgba(219, 234, 254, ${p.alpha})`);
      grad.addColorStop(1, 'rgba(180, 197, 255, 0)');

      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = grad;
      ctx.fill();
    };

    const drawLavaDrop3D = (p: Particle) => {
      const r = p.radius;
      // Subtle stretched 3D droplet silhouette
      const stretchY = r * 1.32;
      ctx.save();
      ctx.translate(p.x, p.y);

      // Soft warm outer aura for near-depth drops
      if (p.z > 0.65) {
        const aura = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 2.1);
        aura.addColorStop(0, `rgba(251, 146, 60, ${p.alpha * 0.35})`);
        aura.addColorStop(1, 'rgba(251, 146, 60, 0)');
        ctx.beginPath();
        ctx.arc(0, 0, r * 2.1, 0, Math.PI * 2);
        ctx.fillStyle = aura;
        ctx.fill();
      }

      // 3D shaded glossy lava droplet body
      const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.1, 0, 0, stretchY);
      if (p.hueShift > 0.5) {
        bodyGrad.addColorStop(0, `rgba(254, 240, 138, ${Math.min(0.9, p.alpha + 0.25)})`);
        bodyGrad.addColorStop(0.42, `rgba(251, 146, 60, ${p.alpha})`);
        bodyGrad.addColorStop(1, `rgba(225, 29, 72, ${p.alpha * 0.85})`);
      } else {
        bodyGrad.addColorStop(0, `rgba(253, 224, 71, ${Math.min(0.9, p.alpha + 0.25)})`);
        bodyGrad.addColorStop(0.45, `rgba(249, 115, 22, ${p.alpha})`);
        bodyGrad.addColorStop(1, `rgba(188, 72, 0, ${p.alpha * 0.85})`);
      }

      ctx.beginPath();
      ctx.moveTo(0, -stretchY);
      ctx.bezierCurveTo(r * 0.95, -r * 0.3, r, r * 0.65, 0, r);
      ctx.bezierCurveTo(-r, r * 0.65, -r * 0.95, -r * 0.3, 0, -stretchY);
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();

      // Specular 3D clay highlight dot
      if (r > 3.2) {
        ctx.beginPath();
        ctx.arc(-r * 0.26, -r * 0.05, r * 0.2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha * 0.75})`;
        ctx.fill();
      }

      ctx.restore();
    };

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (now - lastRender < 32) return; // ~30 FPS cap keeps UI/downloads responsive
      lastRender = now;
      const dt = Math.min(48, now - lastTime) / 16.67;
      lastTime = now;

      if (!document.hidden) {
        ctx.clearRect(0, 0, width, height);

        for (let i = 0; i < particles.length; i += 1) {
          const p = particles[i];
          p.swayPhase += p.swaySpeed * dt;
          const sway = isDark
            ? Math.sin(p.swayPhase) * (0.28 + p.z * 0.35)
            : Math.sin(p.swayPhase) * (0.12 + p.z * 0.16);

          p.x += (p.vx + sway) * dt;
          p.y += p.vy * dt;

          if (p.y - p.radius * 2 > height) {
            particles[i] = makeParticle(false);
          } else if (p.x < -20) {
            p.x = width + 18;
          } else if (p.x > width + 20) {
            p.x = -18;
          }

          if (isDark) {
            drawSnowflake3D(p);
          } else {
            drawLavaDrop3D(p);
          }
        }
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('resize', resize);
      window.cancelAnimationFrame(rafId);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-0"
    />
  );
}
