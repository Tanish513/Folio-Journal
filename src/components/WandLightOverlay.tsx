import React, { useEffect, useRef, useState } from 'react';
import { EyeOff, Feather, KeyRound, Moon, Shield, Sun } from 'lucide-react';
import type { HogwartsHouse, WizardingLightMode } from '../types/journal';
import {
  generateSpellParticles,
  getHogwartsSpell,
  getHouseWandProfile,
  getSpellStageOverlayDurationMs,
  type HogwartsMarginNote,
  type HogwartsSpellId,
  type SpellParticle,
} from '../utils/hogwartsSpells';

export interface SpellCastEvent {
  seq: number;
  spellId: HogwartsSpellId;
  originX?: number;
  originY?: number;
  bannerTitle?: string;
  announcement?: string;
  unlockedNote?: HogwartsMarginNote | null;
}

interface WandLightOverlayProps {
  isHogwarts: boolean;
  house: HogwartsHouse;
  wandLightOn: boolean;
  wizardingLight: WizardingLightMode;
  tipColor: string;
  lastSpellCast: SpellCastEvent | null;
}

interface ShockwaveRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

const SPELL_STAGE_ICONS: Record<HogwartsSpellId, React.ReactNode> = {
  lumos: <Sun className="w-4 h-4 shrink-0" aria-hidden="true" />,
  nox: <Moon className="w-4 h-4 shrink-0" aria-hidden="true" />,
  leviosa: <Feather className="w-4 h-4 shrink-0" aria-hidden="true" />,
  patronum: <Shield className="w-4 h-4 shrink-0" aria-hidden="true" />,
  alohomora: <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />,
  mischief: <EyeOff className="w-4 h-4 shrink-0" aria-hidden="true" />,
};

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.beginPath();
  const inner = radius * 0.28;
  for (let i = 0; i < 8; i += 1) {
    const r = i % 2 === 0 ? radius : inner;
    const angle = (i * Math.PI) / 4;
    const px = Math.cos(angle) * r;
    const py = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawFeather(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);
  // Soft warm outer shimmer behind each feather
  ctx.save();
  ctx.globalAlpha *= 0.35;
  ctx.fillStyle = '#F7CE5B';
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 1.15, size * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.quadraticCurveTo(-size * 0.15, -size * 0.48, size, -size * 0.08);
  ctx.quadraticCurveTo(-size * 0.05, size * 0.42, -size, 0);
  ctx.closePath();
  ctx.fill();

  // Quill spine
  ctx.strokeStyle = 'rgba(130, 86, 26, 0.72)';
  ctx.lineWidth = Math.max(1.2, size * 0.095);
  ctx.beginPath();
  ctx.moveTo(-size * 1.18, size * 0.04);
  ctx.lineTo(size * 0.9, -size * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawFootprint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  rotation: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation + Math.PI / 2);
  // Sole
  ctx.beginPath();
  ctx.ellipse(0, -size * 0.25, size * 0.35, size * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();
  // Heel
  ctx.beginPath();
  ctx.ellipse(0, size * 0.46, size * 0.26, size * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Translucent incandescent House Patronus silhouette rendered during Expecto Patronum.
 */
const PatronusGuardianSvg: React.FC<{ house: HogwartsHouse }> = ({ house }) => {
  if (house === 'ravenclaw') {
    // Silver Owl with spread wings
    return (
      <svg viewBox="0 0 220 140" className="hogwarts-patronus-svg" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M110 38c-9 0-16 8-16 19 0 14 7 31 16 44 9-13 16-30 16-44 0-11-7-19-16-19Z" fill="currentColor" fillOpacity="0.16" />
          <path d="M94 54C70 36 42 30 16 42c18 14 38 22 58 24-18 6-34 14-48 26 24-2 46-10 66-22" fill="currentColor" fillOpacity="0.14" />
          <path d="M126 54c24-18 52-24 78-12-18 14-38 22-58 24 18 6 34 14 48 26-24-2-46-10-66-22" fill="currentColor" fillOpacity="0.14" />
          <circle cx="104" cy="48" r="2.2" fill="currentColor" />
          <circle cx="116" cy="48" r="2.2" fill="currentColor" />
          <path d="M107 54l3 4 3-4" />
          <path d="M102 98l-6 18M110 101v20M118 98l6 18" opacity="0.85" />
        </g>
      </svg>
    );
  }

  if (house === 'slytherin') {
    // Silver Lynx leaping gracefully
    return (
      <svg viewBox="0 0 220 140" className="hogwarts-patronus-svg" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M42 96c16-24 44-34 74-30 16 2 30-4 40-16l6-14 6 12 10-8-2 15c7 4 11 10 10 17-1 8-8 12-16 12-12 0-20 4-26 12l16 18M140 82l-8 28M76 80l-16 32M62 84c-14 6-26 14-34 24"
            fill="currentColor"
            fillOpacity="0.14"
          />
          <circle cx="168" cy="58" r="2.2" fill="currentColor" />
          <path d="M36 92c-10-8-14-18-8-28" opacity="0.85" />
        </g>
      </svg>
    );
  }

  if (house === 'hufflepuff') {
    // Silver Badger charging forward with radiant stripes
    return (
      <svg viewBox="0 0 220 140" className="hogwarts-patronus-svg" aria-hidden="true">
        <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path
            d="M36 94c10-28 40-44 76-40 22 2 40 8 56 20 8 6 14 12 14 18 0 6-6 10-16 10h-22l-6 16M126 98l-4 18M76 96l-6 20M52 94l-12 16"
            fill="currentColor"
            fillOpacity="0.15"
          />
          <path d="M124 62c16 4 30 10 42 18M128 72c14 4 26 8 36 14" opacity="0.85" />
          <circle cx="158" cy="78" r="2.2" fill="currentColor" />
        </g>
      </svg>
    );
  }

  // Default / Gryffindor: Silver Stag with branching antlers
  return (
    <svg viewBox="0 0 220 150" className="hogwarts-patronus-svg" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        {/* Graceful antlers */}
        <path d="M138 48c-2-16-10-28-22-34M128 32c-10-2-18-8-22-16M134 26c4-8 10-14 18-16" />
        <path d="M148 48c6-16 16-28 30-34M160 32c10-2 18-6 24-14M154 24c-2-8-6-14-12-18" />
        {/* Head, neck & leaping body */}
        <path
          d="M140 48c8-2 18 2 24 8l14 4-4 8-14 4c-6 8-10 18-12 28 2 12 8 24 18 34M138 82c-22 2-46 0-68-8-14 8-26 20-34 36M96 86l-10 38M126 96l-6 34M70 76c-10-2-18-8-22-16"
          fill="currentColor"
          fillOpacity="0.15"
        />
        <circle cx="156" cy="56" r="2.2" fill="currentColor" />
      </g>
    </svg>
  );
};

/**
 * Renders three synchronized Hogwarts Archive magical layers:
 * 1. Cursor-following Wand Light (halo + luminous wand-tip star point) in both Lumos & Nox modes.
 * 2. On-demand Canvas 2D spell particle engine (stars, feathers, Patronus mist, Marauder footprints)
 *    that idles completely at 0% CPU once particles finish fading.
 * 3. Timed Theatrical Spell Stage Overlay (Patronus guardian silhouette, Lumos sunbeam bloom,
 *    Nox starfield veil, Alohomora unlocking ring + newly unlocked note, Mischief footprint ribbon,
 *    and top-center illuminated Incantation Banner).
 */
export const WandLightOverlay: React.FC<WandLightOverlayProps> = ({
  isHogwarts,
  house,
  wandLightOn,
  wizardingLight,
  tipColor,
  lastSpellCast,
}) => {
  const haloRef = useRef<HTMLDivElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<SpellParticle[]>([]);
  const ringsRef = useRef<ShockwaveRing[]>([]);
  const rafLoopRef = useRef<number>(0);
  const lastFrameRef = useRef<number>(0);
  const pointerPosRef = useRef<{ x: number; y: number; active: boolean }>({
    x: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 640,
    y: 260,
    active: false,
  });
  const lastTrailSpawnRef = useRef<number>(0);
  const stageTimerRef = useRef<number | null>(null);
  const [activeStage, setActiveStage] = useState<SpellCastEvent | null>(null);

  const ensureAnimationLoop = () => {
    if (rafLoopRef.current) return;
    lastFrameRef.current = performance.now();

    const step = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) {
        rafLoopRef.current = 0;
        return;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = window.innerWidth;
      const height = window.innerHeight;
      if (canvas.width !== Math.round(width * dpr) || canvas.height !== Math.round(height * dpr)) {
        canvas.width = Math.round(width * dpr);
        canvas.height = Math.round(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafLoopRef.current = 0;
        return;
      }

      const dt = Math.min(48, Math.max(8, now - lastFrameRef.current));
      const dtSec = dt / 1000;
      lastFrameRef.current = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Update & draw expanding spell rings
      const nextRings: ShockwaveRing[] = [];
      for (const ring of ringsRef.current) {
        ring.radius += (ring.maxRadius - ring.radius) * Math.min(1, dtSec * 3.8) + dtSec * 65;
        ring.alpha -= dtSec * 0.92;
        if (ring.alpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, ring.alpha * 0.72);
          ctx.strokeStyle = ring.color;
          ctx.lineWidth = ring.lineWidth;
          ctx.beginPath();
          ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
          nextRings.push(ring);
        }
      }
      ringsRef.current = nextRings;

      // Update & draw particles
      const alive: SpellParticle[] = [];
      for (const p of particlesRef.current) {
        p.lifeMs += dt;
        if (p.lifeMs >= p.maxLifeMs) continue;

        const progress = p.lifeMs / p.maxLifeMs;
        p.vy += p.gravity * dtSec;
        const swayVelocity =
          p.swayAmp > 0 ? Math.cos(p.lifeMs * 0.001 * p.swayFreq + p.phase) * p.swayAmp : 0;

        p.x += (p.vx + swayVelocity) * dtSec;
        p.y += p.vy * dtSec;
        p.vx *= Math.pow(0.986, dt / 16);
        p.rotation += p.vr * dtSec;

        const fadeIn = Math.min(1, progress * 7);
        const fadeOut = 1 - Math.pow(progress, 1.55);
        p.alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));

        ctx.save();
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = p.color;

        if (p.shape === 'star') {
          ctx.globalAlpha = p.alpha * 0.34;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha;
          drawFourPointStar(ctx, p.x, p.y, p.size, p.rotation);
        } else if (p.shape === 'feather') {
          drawFeather(ctx, p.x, p.y, p.size, p.rotation * 0.22);
        } else if (p.shape === 'footprint') {
          ctx.fillStyle = wizardingLight === 'nox' ? '#F3CD7D' : '#3E1F0D';
          drawFootprint(ctx, p.x, p.y, p.size, Math.atan2(p.vy, p.vx));
        } else if (p.shape === 'wisp') {
          ctx.globalAlpha = p.alpha * 0.1;
          ctx.fillStyle = '#B8E0FF';
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha * 0.22;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.05, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha * 0.78;
          ctx.fillStyle = p.color;
          drawFourPointStar(ctx, p.x, p.y, p.size * 0.65, p.rotation);
        } else {
          ctx.globalAlpha = p.alpha * 0.36;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 1.35, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = p.alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
        alive.push(p);
      }

      particlesRef.current = alive;

      if (alive.length > 0 || nextRings.length > 0) {
        rafLoopRef.current = window.requestAnimationFrame(step);
      } else {
        ctx.clearRect(0, 0, width, height);
        rafLoopRef.current = 0;
      }
    };

    rafLoopRef.current = window.requestAnimationFrame(step);
  };

  // Pointer-following Wand Light halo + crisp glowing wand-tip star + subtle stardust trail
  useEffect(() => {
    if (!isHogwarts || !wandLightOn) return;
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches;
    if (coarsePointer) return;

    const haloEl = haloRef.current;
    const tipEl = tipRef.current;
    if (!haloEl || !tipEl) return;

    let rafId = 0;
    let targetX = pointerPosRef.current.x;
    let targetY = pointerPosRef.current.y;
    let visible = false;

    const commit = () => {
      rafId = 0;
      haloEl.style.transform = `translate3d(${targetX - 230}px, ${targetY - 230}px, 0)`;
      tipEl.style.transform = `translate3d(${targetX - 13}px, ${targetY - 13}px, 0)`;
      if (!visible) {
        visible = true;
        haloEl.style.opacity = '1';
        tipEl.style.opacity = '1';
      }
    };

    // Show immediately at last known pointer position if pointer has already moved
    if (pointerPosRef.current.active) {
      rafId = window.requestAnimationFrame(commit);
    }

    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      targetX = e.clientX;
      targetY = e.clientY;
      pointerPosRef.current = { x: targetX, y: targetY, active: true };
      if (!rafId) {
        rafId = window.requestAnimationFrame(commit);
      }

      // Skip passive cursor trail motes if OS prefers-reduced-motion is enabled
      if (reducedMotion) return;

      const now = performance.now();
      if (now - lastTrailSpawnRef.current > 62 && particlesRef.current.length < 110) {
        lastTrailSpawnRef.current = now;
        particlesRef.current.push({
          id: Math.round(now * 100),
          x: targetX + (Math.random() - 0.5) * 6,
          y: targetY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 20,
          vy: -16 - Math.random() * 22,
          size: 2.6 + Math.random() * 2.8,
          rotation: Math.random() * Math.PI,
          vr: 1.5,
          alpha: 0.78,
          lifeMs: 0,
          maxLifeMs: 560,
          gravity: -6,
          swayAmp: 0,
          swayFreq: 0,
          phase: 0,
          color: wizardingLight === 'nox' ? '#FCE29B' : tipColor,
          shape: 'star',
        });
        ensureAnimationLoop();
      }
    };

    const onLeave = () => {
      visible = false;
      haloEl.style.opacity = '0';
      tipEl.style.opacity = '0';
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [isHogwarts, wandLightOn, wizardingLight, tipColor]);

  // Spawn dramatic full-viewport spell bursts + timed theatrical stage overlay on every explicit cast
  useEffect(() => {
    if (!isHogwarts || !lastSpellCast) return;
    if (typeof window === 'undefined') return;

    const spell = getHogwartsSpell(lastSpellCast.spellId);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const originX =
      lastSpellCast.originX ??
      (pointerPosRef.current.active ? pointerPosRef.current.x : vw * 0.5);
    const originY =
      lastSpellCast.originY ??
      (pointerPosRef.current.active ? pointerPosRef.current.y : vh * 0.48);

    // Explicitly user-triggered spells ALWAYS display full canvas particles & shockwave rings
    const burst = generateSpellParticles(lastSpellCast.spellId, originX, originY, Date.now(), {
      width: vw,
      height: vh,
    });
    particlesRef.current = [...particlesRef.current.slice(-60), ...burst];

    ringsRef.current.push(
      {
        x: originX,
        y: originY,
        radius: 12,
        maxRadius: lastSpellCast.spellId === 'patronum' ? 420 : 250,
        alpha: 0.95,
        color: spell.accentHex,
        lineWidth: 2.6,
      },
      {
        x: vw * 0.5,
        y: vh * 0.44,
        radius: 22,
        maxRadius: Math.min(vw, vh) * 0.62,
        alpha: 0.85,
        color: spell.secondaryHex,
        lineWidth: 2.0,
      }
    );

    ensureAnimationLoop();

    // Activate timed theatrical Spell Stage Overlay & illuminated banner
    setActiveStage(lastSpellCast);
    if (stageTimerRef.current !== null) {
      window.clearTimeout(stageTimerRef.current);
    }
    const durationMs = getSpellStageOverlayDurationMs(lastSpellCast.spellId);
    stageTimerRef.current = window.setTimeout(() => {
      setActiveStage(null);
      stageTimerRef.current = null;
    }, durationMs);
  }, [isHogwarts, lastSpellCast]);

  // Cleanup on unmount or theme switch
  useEffect(() => {
    if (!isHogwarts) {
      setActiveStage(null);
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
        stageTimerRef.current = null;
      }
      if (rafLoopRef.current) {
        window.cancelAnimationFrame(rafLoopRef.current);
        rafLoopRef.current = 0;
        particlesRef.current = [];
        ringsRef.current = [];
      }
    }
    return () => {
      if (stageTimerRef.current !== null) {
        window.clearTimeout(stageTimerRef.current);
        stageTimerRef.current = null;
      }
      if (rafLoopRef.current) {
        window.cancelAnimationFrame(rafLoopRef.current);
        rafLoopRef.current = 0;
      }
    };
  }, [isHogwarts]);

  if (!isHogwarts) return null;

  const stageSpell = activeStage ? getHogwartsSpell(activeStage.spellId) : null;
  const wandProfile = getHouseWandProfile(house);

  return (
    <>
      {wandLightOn && (
        <>
          <div
            ref={haloRef}
            aria-hidden="true"
            data-testid="wand-light-halo"
            data-mode={wizardingLight}
            className={`hogwarts-wand-light ${
              wizardingLight === 'lumos' ? 'hogwarts-wand-light--lumos' : 'hogwarts-wand-light--nox'
            }`}
          />
          <div
            ref={tipRef}
            aria-hidden="true"
            data-testid="wand-light-tip"
            className="hogwarts-wand-tip"
            style={{ ['--wand-tip-color' as string]: tipColor }}
          />
        </>
      )}

      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="hogwarts-spell-canvas"
        className="hogwarts-spell-canvas"
      />

      {activeStage && stageSpell && (
        <div
          key={activeStage.seq}
          data-testid="hogwarts-spell-stage"
          data-spell={activeStage.spellId}
          className={`hogwarts-spell-stage hogwarts-spell-stage--${activeStage.spellId}`}
          aria-hidden="false"
        >
          {/* Full-viewport atmospheric effect tailored to each spell */}
          {activeStage.spellId === 'lumos' && (
            <div className="hogwarts-stage-lumos" aria-hidden="true" />
          )}

          {activeStage.spellId === 'nox' && (
            <div className="hogwarts-stage-nox" aria-hidden="true" />
          )}

          {activeStage.spellId === 'leviosa' && (
            <div className="hogwarts-stage-leviosa" aria-hidden="true" />
          )}

          {activeStage.spellId === 'patronum' && (
            <div className="hogwarts-stage-patronum" aria-hidden="true">
              <div className="hogwarts-patronus-mist" />
              <div className="hogwarts-patronus-crest">
                <PatronusGuardianSvg house={house} />
                <span className="hogwarts-patronus-caption">{wandProfile.patronus}</span>
              </div>
            </div>
          )}

          {activeStage.spellId === 'alohomora' && (
            <div className="hogwarts-stage-alohomora" aria-hidden="true">
              <div className="hogwarts-alohomora-ring" />
            </div>
          )}

          {activeStage.spellId === 'mischief' && (
            <div className="hogwarts-stage-mischief" aria-hidden="true" />
          )}

          {/* Illuminated Top-Center Incantation Banner */}
          <div
            role="status"
            aria-live="polite"
            data-testid="hogwarts-spell-banner"
            className="hogwarts-spell-banner"
            style={{ ['--spell-accent' as string]: stageSpell.accentHex }}
          >
            <div className="flex items-center gap-2.5">
              <span className="hogwarts-spell-banner__icon">
                {SPELL_STAGE_ICONS[activeStage.spellId]}
              </span>
              <div className="min-w-0">
                <p className="hogwarts-spell-banner__title m-0">
                  {activeStage.bannerTitle ?? `${stageSpell.incantation}!`}
                </p>
                <p className="hogwarts-spell-banner__body m-0">
                  {activeStage.announcement ?? stageSpell.whisper}
                </p>
              </div>
            </div>

            {activeStage.spellId === 'alohomora' && activeStage.unlockedNote && (
              <div className="hogwarts-spell-banner__note">
                <p className="m-0 italic text-xs leading-relaxed">
                  {activeStage.unlockedNote.inscription}
                </p>
                <p className="m-0 mt-1 text-[10px] uppercase tracking-wider opacity-75">
                  {activeStage.unlockedNote.attribution}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
