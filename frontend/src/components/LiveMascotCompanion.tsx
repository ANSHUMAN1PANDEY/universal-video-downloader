import React, { memo, useEffect, useRef, useState } from 'react';
import type { ViewId } from '../types/uvd';

const TIPS = [
  'Paste any YouTube, Instagram, or playlist URL!',
  'Drag me anywhere on the screen or toggle Roam!',
  'Need MP3 or M4A? Switch to Audio mode!',
  'Try Batch Downloader to queue multiple links at once!',
];

export const LiveMascotCompanion = memo(function LiveMascotCompanion({
  activeView,
  activeTitle,
  activeProgress,
  activeSpeed,
  latestCompletedId,
  latestCompletedTitle,
  latestFailedId,
}: {
  activeView: ViewId;
  activeTitle: string | null;
  activeProgress: number | null;
  activeSpeed: string | null;
  latestCompletedId: string | null;
  latestCompletedTitle: string | null;
  latestFailedId: string | null;
}) {
  const [minimized, setMinimized] = useState(false);
  const [roamMode, setRoamMode] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [excited, setExcited] = useState(false);
  const [speech, setSpeech] = useState<string | null>(null);
  const [hovered, setHovered] = useState(false);

  // Screen position (bottom-right default, updated smoothly in px from top-left)
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const h = typeof window !== 'undefined' ? window.innerHeight : 800;
    return { x: Math.max(20, w - 160), y: Math.max(120, h - 180) };
  });

  const [isWalking, setIsWalking] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tiltCardRef = useRef<HTMLDivElement | null>(null);
  const hairRef = useRef<SVGGElement | null>(null);
  const bodyRef = useRef<SVGGElement | null>(null);
  const headRef = useRef<SVGGElement | null>(null);
  const eyesRef = useRef<SVGGElement | null>(null);
  const pupilsRef = useRef<SVGGElement | null>(null);
  const hornsRef = useRef<SVGGElement | null>(null);
  const walkingRef = useRef(false);

  const cursorRef = useRef({ x: pos.x + 60, y: pos.y + 60 });
  const posRef = useRef(pos);
  const draggingRef = useRef<{ active: boolean; offsetX: number; offsetY: number; moved: boolean }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
    moved: false,
  });
  const tipIndexRef = useRef(0);
  const speechTimerRef = useRef<number | null>(null);

  posRef.current = pos;

  const hasActiveJob = activeProgress !== null && activeTitle !== null;

  const showBubble = (text: string, durationMs = 3400) => {
    setSpeech(text);
    if (speechTimerRef.current) window.clearTimeout(speechTimerRef.current);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeech(null);
    }, durationMs);
  };

  // Keep mascot within viewport on window resize
  useEffect(() => {
    const onResize = () => {
      setPos((prev) => ({
        x: Math.min(Math.max(12, prev.x), Math.max(12, window.innerWidth - 144)),
        y: Math.min(Math.max(72, prev.y), Math.max(72, window.innerHeight - 172)),
      }));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Natural blinking loop
  useEffect(() => {
    let blinkTimeout: number;
    let openTimeout: number;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 3200;
      blinkTimeout = window.setTimeout(() => {
        setBlinking(true);
        openTimeout = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 130);
      }, delay);
    };
    scheduleBlink();
    return () => {
      window.clearTimeout(blinkTimeout);
      window.clearTimeout(openTimeout);
    };
  }, []);

  // React to download completion or failure
  const prevCompletedIdRef = useRef<string | null>(latestCompletedId);
  const prevFailedIdRef = useRef<string | null>(latestFailedId);
  useEffect(() => {
    if (latestCompletedId && latestCompletedId !== prevCompletedIdRef.current) {
      prevCompletedIdRef.current = latestCompletedId;
      setExcited(true);
      showBubble(`Saved "${(latestCompletedTitle || 'Media').slice(0, 24)}"!`, 4000);
      window.setTimeout(() => setExcited(false), 1400);
    }
  }, [latestCompletedId, latestCompletedTitle]);

  useEffect(() => {
    if (latestFailedId && latestFailedId !== prevFailedIdRef.current) {
      prevFailedIdRef.current = latestFailedId;
      showBubble('Download hit an error — check Retry!', 3800);
    }
  }, [latestFailedId]);

  // Global cursor tracking + smooth 3D parallax + optional Roam movement via direct DOM transforms (0 React re-renders/frame)
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      cursorRef.current = { x: e.clientX, y: e.clientY };

      if (draggingRef.current.active) {
        draggingRef.current.moved = true;
        const nextX = Math.min(
          Math.max(8, e.clientX - draggingRef.current.offsetX),
          window.innerWidth - 136,
        );
        const nextY = Math.min(
          Math.max(68, e.clientY - draggingRef.current.offsetY),
          window.innerHeight - 168,
        );
        posRef.current = { x: nextX, y: nextY };
        if (rootRef.current) {
          rootRef.current.style.left = `${nextX}px`;
          rootRef.current.style.top = `${nextY}px`;
        }
      }
    };

    const onPointerUp = () => {
      if (draggingRef.current.active) {
        draggingRef.current.active = false;
        setPos(posRef.current);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    let rafId = 0;
    let smoothRx = 0;
    let smoothRy = 0;
    let smoothEyeX = 0;
    let smoothEyeY = 0;
    let lastTick = performance.now();

    const tick = (now: number) => {
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden || minimized) return;
      if (now - lastTick < 32) return; // ~30 FPS cap
      lastTick = now;

      const cur = cursorRef.current;
      const p = posRef.current;
      const centerX = p.x + 64;
      const centerY = p.y + 68;

      const dx = cur.x - centerX;
      const dy = cur.y - centerY;
      const dist = Math.hypot(dx, dy);

      const normX = Math.max(-1, Math.min(1, dx / 320));
      const normY = Math.max(-1, Math.min(1, dy / 260));

      const targetRy = normX * 22;
      const targetRx = -normY * 16;
      const targetEyeX = normX * 5.2;
      const targetEyeY = normY * 3.8;

      const dRx = targetRx - smoothRx;
      const dRy = targetRy - smoothRy;
      const dEx = targetEyeX - smoothEyeX;
      const dEy = targetEyeY - smoothEyeY;

      const needsRoam = roamMode && !draggingRef.current.active && dist > 125;
      if (Math.abs(dRx) > 0.04 || Math.abs(dRy) > 0.04 || Math.abs(dEx) > 0.02 || Math.abs(dEy) > 0.02) {
        smoothRy += dRy * 0.22;
        smoothRx += dRx * 0.22;
        smoothEyeX += dEx * 0.3;
        smoothEyeY += dEy * 0.3;

        if (tiltCardRef.current) {
          tiltCardRef.current.style.transform = `rotateX(${smoothRx.toFixed(2)}deg) rotateY(${smoothRy.toFixed(2)}deg)`;
        }
        hairRef.current?.setAttribute('transform', `translate(${(-smoothRy * 0.14).toFixed(2)}, ${(-smoothRx * 0.12).toFixed(2)})`);
        bodyRef.current?.setAttribute('transform', `translate(${(smoothRy * 0.08).toFixed(2)}, ${(smoothRx * 0.06).toFixed(2)})`);
        headRef.current?.setAttribute('transform', `translate(${(smoothRy * 0.14).toFixed(2)}, ${(smoothRx * 0.14).toFixed(2)})`);
        eyesRef.current?.setAttribute('transform', `translate(${(smoothRy * 0.2).toFixed(2)}, ${(smoothRx * 0.18).toFixed(2)})`);
        pupilsRef.current?.setAttribute('transform', `translate(${smoothEyeX.toFixed(2)}, ${smoothEyeY.toFixed(2)})`);
        hornsRef.current?.setAttribute('transform', `translate(${(smoothRy * 0.28).toFixed(2)}, ${(smoothRx * 0.24).toFixed(2)})`);
      }

      if (needsRoam) {
        const step = Math.min(6.0, (dist - 115) * 0.07);
        const nx = Math.min(Math.max(12, p.x + (dx / dist) * step), window.innerWidth - 144);
        const ny = Math.min(Math.max(72, p.y + (dy / dist) * step), window.innerHeight - 172);
        posRef.current = { x: nx, y: ny };
        if (rootRef.current) {
          rootRef.current.style.left = `${nx.toFixed(1)}px`;
          rootRef.current.style.top = `${ny.toFixed(1)}px`;
        }
        if (!walkingRef.current) {
          walkingRef.current = true;
          setIsWalking(true);
        }
      } else if (walkingRef.current) {
        walkingRef.current = false;
        setIsWalking(false);
        setPos(posRef.current);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.cancelAnimationFrame(rafId);
    };
  }, [roamMode, minimized]);

  if (minimized) {
    return (
      <button
        type="button"
        onClick={() => {
          setMinimized(false);
          showBubble('I am back! Drag me anywhere!', 2800);
        }}
        title="Summon UVD 3D Companion"
        className="fixed bottom-5 left-5 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-lg hover:border-light-primary dark:hover:border-dark-primary transition-all"
      >
        <span className="w-2.5 h-2.5 rounded-full bg-chart-emerald animate-pulse" aria-hidden="true" />
        <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
          Show UVD Buddy
        </span>
      </button>
    );
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    draggingRef.current = {
      active: true,
      offsetX: e.clientX - pos.x,
      offsetY: e.clientY - pos.y,
      moved: false,
    };
  };

  const handleCharacterClick = () => {
    if (draggingRef.current.moved) return;
    setExcited(true);
    window.setTimeout(() => setExcited(false), 750);
    if (hasActiveJob && activeTitle && activeProgress !== null) {
      showBubble(
        `Downloading "${activeTitle.slice(0, 22)}..." (${activeProgress}%)`,
        3200,
      );
    } else if (activeView === 'platforms') {
      showBubble('Click any platform card to load it right away!');
    } else {
      const tip = TIPS[tipIndexRef.current % TIPS.length];
      tipIndexRef.current += 1;
      showBubble(tip);
    }
  };

  return (
    <div
      ref={rootRef}
      style={{ left: `${pos.x}px`, top: `${pos.y}px`, perspective: '900px' }}
      onPointerDown={handlePointerDown}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      className="fixed z-40 select-none touch-none cursor-grab active:cursor-grabbing"
      aria-label="Interactive 3D UVD Mascot Companion"
    >
      {/* Floating Speech / Status Bubble + Controls anchored above character */}
      <div
        className={`absolute bottom-full mb-1 flex flex-col gap-1 w-max max-w-[210px] ${
          typeof window !== 'undefined' && pos.x > window.innerWidth / 2
            ? 'right-0 items-end'
            : 'left-0 items-start'
        }`}
      >
        {(speech || hasActiveJob) && (
          <div className="px-3 py-1.5 rounded-xl bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 backdrop-blur-md border border-light-outline-variant dark:border-dark-outline-variant shadow-lg text-center pointer-events-none">
            <p className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface leading-snug">
              {speech || `${activeProgress ?? 0}% · ${activeSpeed || '0 B/s'}`}
            </p>
          </div>
        )}

        <div
          className={`flex items-center justify-center gap-1 transition-opacity duration-150 ${
            hovered ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              setRoamMode((r) => {
                const next = !r;
                showBubble(next ? 'Roam ON — I will follow your cursor!' : 'Roam OFF — Drag me anywhere!');
                return next;
              });
            }}
            className={`px-2 py-0.5 rounded-full font-label text-[11px] border shadow-sm transition-colors ${
              roamMode
                ? 'bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary border-light-primary'
                : 'bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 text-light-on-surface dark:text-dark-on-surface border-light-outline-variant dark:border-dark-outline-variant'
            }`}
          >
            {roamMode ? 'Roam: ON' : 'Roam'}
          </button>
          <button
            type="button"
            onClick={() => setMinimized(true)}
            aria-label="Hide buddy"
            className="w-5 h-5 rounded-full bg-light-surface-container-lowest/95 dark:bg-dark-surface-container-lowest/95 text-light-on-surface-variant dark:text-dark-on-surface-variant border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center shadow-sm hover:text-light-error"
          >
            <span className="material-symbols-outlined text-[13px]" aria-hidden="true">
              close
            </span>
          </button>
        </div>
      </div>

      {/* 3D Layered Interactive Tribal Warrior Chibi Mascot */}
      <div
        ref={tiltCardRef}
        onClick={handleCharacterClick}
        className={`relative w-32 h-36 flex flex-col items-center justify-center transition-transform duration-150 ${
          excited ? '-translate-y-3 scale-105' : ''
        }`}
        style={{
          transformStyle: 'preserve-3d',
        }}
      >
        <div className={isWalking ? 'animate-mascot-walk' : 'animate-mascot-breathe'}>
          <svg
            viewBox="0 0 180 205"
            className="w-32 h-36 drop-shadow-[0_14px_16px_rgba(0,0,0,0.28)]"
          >
            <defs>
              <radialGradient id="uvdSkinGrad" cx="45%" cy="38%" r="60%">
                <stop offset="0%" stopColor="#FFD2B4" />
                <stop offset="68%" stopColor="#EEAC84" />
                <stop offset="100%" stopColor="#C87E56" />
              </radialGradient>
              <radialGradient id="uvdCheekGlow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FF7A66" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#FF7A66" stopOpacity="0" />
              </radialGradient>
              <linearGradient id="uvdHairGrad" x1="20%" y1="0%" x2="80%" y2="100%">
                <stop offset="0%" stopColor="#434A59" />
                <stop offset="50%" stopColor="#262B36" />
                <stop offset="100%" stopColor="#14171F" />
              </linearGradient>
              <linearGradient id="uvdHornLeft" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#FFF7E5" />
                <stop offset="55%" stopColor="#EAD4AD" />
                <stop offset="100%" stopColor="#B89668" />
              </linearGradient>
              <linearGradient id="uvdHornRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#FFF7E5" />
                <stop offset="55%" stopColor="#EAD4AD" />
                <stop offset="100%" stopColor="#B89668" />
              </linearGradient>
              <linearGradient id="uvdBandGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#E14B3B" />
                <stop offset="100%" stopColor="#9E2218" />
              </linearGradient>
              <linearGradient id="uvdFeatherGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F5DFBE" />
                <stop offset="100%" stopColor="#C89D6C" />
              </linearGradient>
            </defs>

            {/* Back Hair Spikes (depth layer) */}
            <g ref={hairRef}>
              <path
                d="M44 68 C32 45, 42 22, 58 29 C57 12, 75 6, 86 22 C93 4, 112 7, 113 25 C129 14, 145 27, 134 49 C148 47, 152 64, 138 74 Z"
                fill="url(#uvdHairGrad)"
              />
              {/* Hair sheen */}
              <path
                d="M65 26 C72 16, 84 19, 86 27 M95 20 C105 14, 113 20, 112 28"
                stroke="#646E84"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
                opacity="0.55"
              />
            </g>

            {/* Body, Arms & Tribal Outfit */}
            <g ref={bodyRef}>
              {/* Legs */}
              <rect x="70" y="164" width="14" height="24" rx="6" fill="url(#uvdSkinGrad)" />
              <rect x="96" y="164" width="14" height="24" rx="6" fill="url(#uvdSkinGrad)" />
              {/* Leg wraps */}
              <rect x="69" y="175" width="16" height="10" rx="3" fill="#4BA3D9" />
              <rect x="95" y="175" width="16" height="10" rx="3" fill="#4BA3D9" />
              <path d="M68 186 h18 v5 h-18 z M94 186 h18 v5 h-18 z" fill="#D94E34" />

              {/* Left & Right Arms */}
              <g transform={excited ? 'rotate(-20 60 132)' : undefined}>
                <path d="M62 128 C48 134, 46 152, 54 161" stroke="url(#uvdSkinGrad)" strokeWidth="13" strokeLinecap="round" fill="none" />
                <rect x="44" y="145" width="14" height="9" rx="3" fill="#D94E34" transform="rotate(-12 51 149)" />
                <circle cx="55" cy="161" r="6.5" fill="url(#uvdSkinGrad)" />
              </g>
              <g transform={excited ? 'rotate(20 120 132)' : undefined}>
                <path d="M118 128 C132 134, 134 152, 126 161" stroke="url(#uvdSkinGrad)" strokeWidth="13" strokeLinecap="round" fill="none" />
                <rect x="122" y="145" width="14" height="9" rx="3" fill="#EF7B45" transform="rotate(12 129 149)" />
                <circle cx="125" cy="161" r="6.5" fill="url(#uvdSkinGrad)" />
              </g>

              {/* Torso */}
              <path d="M66 121 C66 116, 114 116, 114 121 L112 154 L68 154 Z" fill="url(#uvdSkinGrad)" />

              {/* Beaded Necklace */}
              <path d="M69 122 Q90 138 111 122" stroke="#4D2C1D" strokeWidth="2.4" fill="none" />
              <circle cx="77" cy="127" r="3.2" fill="#E14B3B" />
              <circle cx="84" cy="131" r="3.4" fill="#37B5D8" />
              <circle cx="90" cy="133" r="3.8" fill="#F59E0B" />
              <circle cx="96" cy="131" r="3.4" fill="#37B5D8" />
              <circle cx="103" cy="127" r="3.2" fill="#E14B3B" />

              {/* Tribal Skirt & Belt */}
              <path d="M65 147 L115 147 L120 171 L106 166 L98 172 L90 165 L82 172 L73 166 L60 171 Z" fill="#23262F" />
              <rect x="64" y="144" width="52" height="9" rx="4" fill="#C97343" />
              <ellipse cx="90" cy="151" rx="8" ry="7" fill="#D9A87E" stroke="#8C5832" strokeWidth="1.5" />
            </g>

            {/* Ears */}
            <ellipse cx="47" cy="87" rx="8" ry="11" fill="#DF9A73" />
            <ellipse cx="133" cy="87" rx="8" ry="11" fill="#DF9A73" />

            {/* Feathered Braids (sway smoothly) */}
            <g className="animate-feather-sway">
              <path d="M46 92 C41 112, 37 128, 34 142" stroke="#262B36" strokeWidth="3.5" strokeLinecap="round" fill="none" />
              <path d="M35 137 C27 148, 28 160, 35 166 C41 159, 41 147, 35 137 Z" fill="url(#uvdFeatherGrad)" />
              <circle cx="38" cy="129" r="3.5" fill="#E14B3B" />
            </g>
            <g className="animate-feather-sway" style={{ animationDelay: '0.7s' }}>
              <path d="M134 92 C139 112, 143 128, 146 142" stroke="#262B36" strokeWidth="3.5" strokeLinecap="round" fill="none" />
              <path d="M145 137 C153 148, 152 160, 145 166 C139 159, 139 147, 145 137 Z" fill="url(#uvdFeatherGrad)" />
              <circle cx="142" cy="129" r="3.5" fill="#E14B3B" />
            </g>

            {/* Head Base */}
            <g ref={headRef}>
              <rect x="48" y="47" width="84" height="76" rx="38" fill="url(#uvdSkinGrad)" />
              {/* Rosy 3D cheeks */}
              <ellipse cx="62" cy="97" rx="11" ry="7" fill="url(#uvdCheekGlow)" />
              <ellipse cx="118" cy="97" rx="11" ry="7" fill="url(#uvdCheekGlow)" />

              {/* Forehead Blue & Orange Tribal Markings */}
              <path d="M56 64 H70 V75 H56 Z" fill="#3299CC" opacity="0.88" />
              <path d="M72 64 H83 V74 H72 Z" fill="#EB6C34" opacity="0.85" />
              <path d="M84 64 L90 79 L96 64 Z" fill="#3299CC" opacity="0.92" />
              <path d="M97 64 H108 V74 H97 Z" fill="#EB6C34" opacity="0.85" />
              <path d="M110 64 H124 V75 H110 Z" fill="#3299CC" opacity="0.88" />

              {/* Nose & Smile */}
              <ellipse cx="90" cy="95" rx="4.5" ry="3.2" fill="#DC8962" />
              <path
                d={excited ? 'M79 103 Q90 113 101 103' : 'M80 104 Q90 110 100 104'}
                stroke="#8E472D"
                strokeWidth="2.6"
                strokeLinecap="round"
                fill="none"
              />
            </g>

            {/* Eyes & Eyebrows (track cursor + blink!) */}
            <g ref={eyesRef}>
              {/* Eyebrows */}
              <path d="M59 73 Q69 68 79 73" stroke="#1C202B" strokeWidth="4" strokeLinecap="round" fill="none" />
              <path d="M101 73 Q111 68 121 73" stroke="#1C202B" strokeWidth="4" strokeLinecap="round" fill="none" />

              {/* Eye Whites (Sclera) */}
              <ellipse cx="70" cy="86" rx="11.5" ry={blinking ? 1.5 : 12.5} fill="#FFFFFF" />
              <ellipse cx="110" cy="86" rx="11.5" ry={blinking ? 1.5 : 12.5} fill="#FFFFFF" />

              {!blinking ? (
                <>
                  {/* Tracking Irises & Pupils */}
                  <g ref={pupilsRef}>
                    <circle cx="70" cy="86" r="8.2" fill="#2A1912" />
                    <circle cx="70" cy="86" r="5" fill="#120B08" />
                    <circle cx="73" cy="82.5" r="2.8" fill="#FFFFFF" />
                    <circle cx="67" cy="89.5" r="1.2" fill="#FFFFFF" opacity="0.8" />

                    <circle cx="110" cy="86" r="8.2" fill="#2A1912" />
                    <circle cx="110" cy="86" r="5" fill="#120B08" />
                    <circle cx="113" cy="82.5" r="2.8" fill="#FFFFFF" />
                    <circle cx="107" cy="89.5" r="1.2" fill="#FFFFFF" opacity="0.8" />
                  </g>
                </>
              ) : (
                <>
                  <path d="M59 86 Q70 90 81 86" stroke="#262B36" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                  <path d="M99 86 Q110 90 121 86" stroke="#262B36" strokeWidth="2.8" strokeLinecap="round" fill="none" />
                </>
              )}
            </g>

            {/* Foreground Horns, Red Headband & Skull Emblem (highest 3D parallax layer) */}
            <g ref={hornsRef}>
              {/* Curved Ivory Horns */}
              <path
                d="M46 61 C22 50, 14 23, 30 9 C26 27, 36 42, 54 49 Z"
                fill="url(#uvdHornLeft)"
                stroke="#B39267"
                strokeWidth="1.2"
              />
              <path
                d="M134 61 C158 50, 166 23, 150 9 C154 27, 144 42, 126 49 Z"
                fill="url(#uvdHornRight)"
                stroke="#B39267"
                strokeWidth="1.2"
              />

              {/* Red Headband */}
              <path
                d="M44 58 Q90 44 136 58 L134 70 Q90 56 46 70 Z"
                fill="url(#uvdBandGrad)"
              />

              {/* Center Skull Emblem */}
              <path
                d="M79 47 C79 39, 101 39, 101 47 L99 61 L94 64 L90 61 L86 64 L81 61 Z"
                fill="#F7F1E3"
                stroke="#C5B59B"
                strokeWidth="1.2"
              />
              <circle cx="86" cy="52" r="2.2" fill="#23262F" />
              <circle cx="94" cy="52" r="2.2" fill="#23262F" />
              <path d="M89 56 L90 58 L91 56 Z" fill="#23262F" />
            </g>
          </svg>
        </div>
      </div>
    </div>
  );
});
