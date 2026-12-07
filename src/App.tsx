import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { EPISODES, type EpisodeData } from './data/episodes';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutgoingZoom,
  easePortalCircle,
  getPlateMetrics,
} from './engine/easing';
import { WebGLSlideRenderer } from './engine/webglSlide';
import { AmbientSoundscape } from './engine/ambientAudio';
import { IdentityDossierModal } from './components/IdentityDossierModal';
import { AllEpisodesDrawer } from './components/AllEpisodesDrawer';
import { InfoModal, type InfoModalSection } from './components/InfoModal';

interface PortalState {
  running: boolean;
  startMs: number;
  fromIndex: number;
  toIndex: number;
  startCursorX: number;
  startCursorY: number;
  discX: number;
  discY: number;
  discRadiusPx: number;
  maxRadiusPx: number;
  nextColor: string;
}

const PORTAL_DURATION = 1.41;

export default function App() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dossierEpisode, setDossierEpisode] = useState<EpisodeData | null>(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [directoryMode, setDirectoryMode] = useState<'grid' | 'compare'>('grid');
  const [infoModal, setInfoModal] = useState<InfoModalSection>(null);
  const [soundOn, setSoundOn] = useState(false);

  // Refs to avoid stale closures inside requestAnimationFrame & event listeners
  const activeIndexRef = useRef(0);
  const modalOpenRef = useRef(false);
  modalOpenRef.current = Boolean(dossierEpisode || directoryOpen || infoModal);

  const slideRefs = useRef<Array<HTMLElement | null>>([]);
  const innerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const canvasRefs = useRef<Array<HTMLCanvasElement | null>>([]);
  const txRefs = useRef<Array<HTMLDivElement | null>>([]);
  const capRefs = useRef<Array<HTMLDivElement | null>>([]);
  const playRefs = useRef<Array<HTMLDivElement | null>>([]);
  const renderersRef = useRef<Array<WebGLSlideRenderer | null>>([]);

  const cursorRef = useRef<HTMLDivElement | null>(null);
  const cursorFillRef = useRef<HTMLDivElement | null>(null);
  const soundRef = useRef<AmbientSoundscape | null>(null);

  const viewportRef = useRef({
    w: typeof window !== 'undefined' ? window.innerWidth : 1600,
    h: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  const pointerRef = useRef({
    targetX: 0.5,
    targetY: 0.5,
    x: 0.5,
    y: 0.5,
    mouseX: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 800,
    mouseY: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 450,
    curX: typeof window !== 'undefined' ? window.innerWidth * 0.5 : 800,
    curY: typeof window !== 'undefined' ? window.innerHeight * 0.5 : 450,
    hasMoved: false,
  });

  const portalRef = useRef<PortalState>({
    running: false,
    startMs: 0,
    fromIndex: 0,
    toIndex: 0,
    startCursorX: 0,
    startCursorY: 0,
    discX: 0,
    discY: 0,
    discRadiusPx: 100,
    maxRadiusPx: 1200,
    nextColor: EPISODES[0].color,
  });

  // Keep play button positions locked to exact disc center of each slide
  const syncDiscPositions = useCallback(() => {
    const { w, h } = viewportRef.current;
    EPISODES.forEach((ep, i) => {
      const m = getPlateMetrics(w, h, ep);
      const playEl = playRefs.current[i];
      if (playEl) {
        playEl.style.left = `${m.discX}px`;
        playEl.style.top = `${m.discY}px`;
      }
      const renderer = renderersRef.current[i];
      if (renderer) {
        renderer.resize(w, h);
      }
    });
  }, []);

  // Trigger the exact 1.41s portal transition through the current episode's disc
  const triggerPortalTo = useCallback((targetIndex: number) => {
    const total = EPISODES.length;
    const toIdx = ((targetIndex % total) + total) % total;
    const fromIdx = activeIndexRef.current;
    if (portalRef.current.running || toIdx === fromIdx) return;

    const { w, h } = viewportRef.current;
    const fromEp = EPISODES[fromIdx];
    const toEp = EPISODES[toIdx];
    const m = getPlateMetrics(w, h, fromEp);

    const corners: Array<[number, number]> = [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h],
    ];
    let maxDist = 0;
    for (const [cx, cy] of corners) {
      const d = Math.hypot(cx - m.discX, cy - m.discY);
      if (d > maxDist) maxDist = d;
    }

    const p = pointerRef.current;
    const startCurX = p.hasMoved ? p.curX : w * 0.5;
    const startCurY = p.hasMoved ? p.curY : h * 0.88;

    portalRef.current = {
      running: true,
      startMs: performance.now(),
      fromIndex: fromIdx,
      toIndex: toIdx,
      startCursorX: startCurX,
      startCursorY: startCurY,
      discX: m.discX,
      discY: m.discY,
      discRadiusPx: m.discRadiusPx,
      maxRadiusPx: maxDist * 1.02,
      nextColor: toEp.color,
    };

    // Prepare incoming slide immediately on top, hidden by 0px clip-path until 0.36s
    const fromSlide = slideRefs.current[fromIdx];
    const toSlide = slideRefs.current[toIdx];
    const toInner = innerRefs.current[toIdx];
    const fromInner = innerRefs.current[fromIdx];

    if (fromSlide) {
      fromSlide.style.zIndex = '2';
      fromSlide.style.visibility = 'visible';
      fromSlide.style.clipPath = '';
    }
    if (fromInner) {
      fromInner.style.transformOrigin = `${m.discX}px ${m.discY}px`;
    }
    if (toSlide) {
      toSlide.style.zIndex = '5';
      toSlide.style.visibility = 'visible';
      toSlide.style.clipPath = `circle(0px at ${m.discX}px ${m.discY}px)`;
    }
    if (toInner) {
      toInner.style.transformOrigin = `${m.discX}px ${m.discY}px`;
      toInner.style.transform = 'scale(0.42)';
    }
    const toPlay = playRefs.current[toIdx];
    if (toPlay) {
      toPlay.style.opacity = '0';
    }

    // Rewind & play incoming episode clip immediately so animal moves inside opening circle
    const incomingRenderer = renderersRef.current[toIdx];
    if (incomingRenderer) {
      incomingRenderer.playFromStart();
    }

    // Morph ambient soundscape to incoming biome if active
    if (soundRef.current) {
      soundRef.current.setEpisodeTone(toEp.soundFreq, toEp.soundCutoff);
    }
  }, []);

  const stepEpisode = useCallback(
    (delta: number) => {
      triggerPortalTo(activeIndexRef.current + delta);
    },
    [triggerPortalTo]
  );

  const handleReplayClip = useCallback((idx: number) => {
    const renderer = renderersRef.current[idx];
    if (renderer) {
      renderer.playFromStart();
    }
  }, []);

  const handleToggleSound = useCallback(() => {
    if (!soundRef.current) {
      soundRef.current = new AmbientSoundscape();
    }
    const ep = EPISODES[activeIndexRef.current];
    const playing = soundRef.current.toggle(ep.soundFreq, ep.soundCutoff);
    setSoundOn(playing);
  }, []);

  // Initialize WebGL renderers, event listeners, and master rAF loop
  useEffect(() => {
    const renderers: Array<WebGLSlideRenderer | null> = EPISODES.map((ep, idx) => {
      const canvas = canvasRefs.current[idx];
      if (!canvas) return null;
      return new WebGLSlideRenderer(canvas, ep, idx === 0);
    });
    renderersRef.current = renderers;

    // Initial slide visibility
    EPISODES.forEach((_, idx) => {
      const slide = slideRefs.current[idx];
      if (slide) {
        slide.style.visibility = idx === 0 ? 'visible' : 'hidden';
        slide.style.zIndex = idx === 0 ? '2' : '1';
      }
    });

    const handleResize = () => {
      viewportRef.current = { w: window.innerWidth, h: window.innerHeight };
      syncDiscPositions();
    };
    handleResize();
    window.addEventListener('resize', handleResize);

    // Pointer tracking
    const handlePointerMove = (e: PointerEvent) => {
      const { w, h } = viewportRef.current;
      pointerRef.current.mouseX = e.clientX;
      pointerRef.current.mouseY = e.clientY;
      pointerRef.current.targetX = clamp(e.clientX / Math.max(1, w), 0, 1);
      pointerRef.current.targetY = clamp(e.clientY / Math.max(1, h), 0, 1);
      if (!pointerRef.current.hasMoved) {
        pointerRef.current.curX = e.clientX;
        pointerRef.current.curY = e.clientY;
        pointerRef.current.hasMoved = true;
      }
    };
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    // Wheel accumulator (|deltaY| > 40, reset after 400ms idle)
    let wheelAccum = 0;
    let wheelTimer: number | null = null;
    const handleWheel = (e: WheelEvent) => {
      if (modalOpenRef.current || portalRef.current.running) return;
      wheelAccum += e.deltaY;
      if (wheelTimer !== null) window.clearTimeout(wheelTimer);
      wheelTimer = window.setTimeout(() => {
        wheelAccum = 0;
      }, 400);

      if (Math.abs(wheelAccum) > 40) {
        const dir = wheelAccum > 0 ? 1 : -1;
        wheelAccum = 0;
        stepEpisode(dir);
      }
    };
    window.addEventListener('wheel', handleWheel, { passive: true });

    // Touch swipe (> 40px vertical)
    let touchStartY = 0;
    let touchActive = false;
    const handleTouchStart = (e: TouchEvent) => {
      if (modalOpenRef.current || e.touches.length !== 1) return;
      touchStartY = e.touches[0].clientY;
      touchActive = true;
    };
    const handleTouchEnd = (e: TouchEvent) => {
      if (!touchActive || modalOpenRef.current || portalRef.current.running) return;
      touchActive = false;
      const endY = e.changedTouches[0]?.clientY ?? touchStartY;
      const dy = touchStartY - endY;
      if (Math.abs(dy) > 40) {
        stepEpisode(dy > 0 ? 1 : -1);
      }
    };
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });

    // Keyboard navigation
    const handleKeyDown = (e: KeyboardEvent) => {
      if (modalOpenRef.current) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === ' ') {
        e.preventDefault();
        stepEpisode(1);
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
        e.preventDefault();
        stepEpisode(-1);
      } else if (e.key === 'Enter') {
        setDossierEpisode(EPISODES[activeIndexRef.current]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Master animation loop (idle motion + WebGL render + 1.41s portal transition)
    let rafId = 0;
    let lastMs = performance.now();
    const startEpoch = lastMs;

    const tick = (nowMs: number) => {
      rafId = window.requestAnimationFrame(tick);
      const dt = clamp((nowMs - lastMs) / 1000, 0.001, 0.05);
      lastMs = nowMs;
      const t = (nowMs - startEpoch) / 1000;
      const { w } = viewportRef.current;

      // Damped pointer parallax (1 - 0.04^dt)
      const p = pointerRef.current;
      const easeFactor = 1 - Math.pow(0.04, dt);
      p.x += (p.targetX - p.x) * easeFactor;
      p.y += (p.targetY - p.y) * easeFactor;

      const dx = p.x - 0.5;
      const dy = p.y - 0.5;

      // Idle sine drift + pointer parallax
      const driftX = Math.sin(t * 0.32) * 12;
      const txIdleX = driftX - 26 * dx;
      const txIdleY = -12 * dy;
      const capIdleX = -driftX * 0.5 - 16 * dx;
      const capIdleY = -8 * dy;
      const animalOffX = -0.006 * dx;
      const animalOffY = -0.003 * dy;

      const cursorEl = cursorRef.current;
      const cursorFillEl = cursorFillRef.current;
      const portal = portalRef.current;

      if (portal.running) {
        const elapsed = (nowMs - portal.startMs) / 1000;

        // 1. Capsule phase: 0 to 0.36s, hide at 0.38s
        if (cursorEl && cursorFillEl) {
          if (elapsed <= 0.38) {
            const capProg = clamp(elapsed / 0.36, 0, 1);
            const easedPos = easeInOutCubic(capProg);
            const cx = portal.startCursorX + (portal.discX - portal.startCursorX) * easedPos;
            const cy = portal.startCursorY + (portal.discY - portal.startCursorY) * easedPos;
            const curH = 22 + 20 * Math.sin(Math.PI * capProg);

            cursorEl.style.opacity = '1';
            cursorEl.style.height = `${curH.toFixed(1)}px`;
            cursorEl.style.marginTop = `${(-curH * 0.5).toFixed(1)}px`;
            cursorEl.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;

            const fillAlpha = clamp((elapsed - 0.12) / 0.15, 0, 1);
            cursorFillEl.style.backgroundColor = portal.nextColor;
            cursorFillEl.style.opacity = fillAlpha.toFixed(3);
          } else {
            cursorEl.style.opacity = '0';
          }
        }

        // 2. Circle clip-path: 0.36 to 1.41s (u over 1.05s)
        const u = clamp((elapsed - 0.36) / 1.05, 0, 1);
        const toSlide = slideRefs.current[portal.toIndex];
        if (toSlide) {
          if (elapsed < 0.36) {
            toSlide.style.clipPath = `circle(0px at ${portal.discX}px ${portal.discY}px)`;
          } else {
            const rStart = 0.16 * portal.discRadiusPx;
            const r = rStart + (portal.maxRadiusPx - rStart) * easePortalCircle(u);
            toSlide.style.clipPath = `circle(${r.toFixed(1)}px at ${portal.discX}px ${portal.discY}px)`;
          }
        }

        // 3. Outgoing world: 0.30 to 1.41s scale 1 -> 2.6, type parallax, play fade 0.2 -> 0.32s
        const outP = clamp((elapsed - 0.3) / (PORTAL_DURATION - 0.3), 0, 1);
        const outEased = easeOutgoingZoom(outP);
        const outScale = 1 + 1.6 * outEased;
        const fromInner = innerRefs.current[portal.fromIndex];
        if (fromInner) {
          fromInner.style.transform = `scale(${outScale.toFixed(4)})`;
        }
        const fromTx = txRefs.current[portal.fromIndex];
        if (fromTx) {
          // RTL: title sits on right, flies outward to the right (+9% w)
          fromTx.style.transform = `translate3d(${(txIdleX + outEased * 0.09 * w).toFixed(1)}px, ${txIdleY.toFixed(1)}px, 0)`;
        }
        const fromCap = capRefs.current[portal.fromIndex];
        if (fromCap) {
          // RTL: caption sits on left, flies outward to the left (-7% w)
          fromCap.style.transform = `translate3d(${(capIdleX - outEased * 0.07 * w).toFixed(1)}px, ${capIdleY.toFixed(1)}px, 0)`;
        }
        const fromPlay = playRefs.current[portal.fromIndex];
        if (fromPlay) {
          fromPlay.style.opacity = (1 - clamp((elapsed - 0.2) / 0.12, 0, 1)).toFixed(3);
        }

        // 4. Incoming world: scale 0.42 -> 1 over first 60% of u, type glide over 85% of u, play 0.55..0.85
        const inScaleP = clamp(u / 0.6, 0, 1);
        const inScale = 0.42 + 0.58 * easeOutCubic(inScaleP);
        const toInner = innerRefs.current[portal.toIndex];
        if (toInner) {
          toInner.style.transform = `scale(${inScale.toFixed(4)})`;
        }
        const inTypeP = easeOutCubic(clamp(u / 0.85, 0, 1));
        const toTx = txRefs.current[portal.toIndex];
        if (toTx) {
          // Glides in from -6% toward its resting right position
          toTx.style.transform = `translate3d(${(txIdleX - (1 - inTypeP) * 0.06 * w).toFixed(1)}px, ${txIdleY.toFixed(1)}px, 0)`;
        }
        const toCap = capRefs.current[portal.toIndex];
        if (toCap) {
          // Glides in from +4% toward its resting left position
          toCap.style.transform = `translate3d(${(capIdleX + (1 - inTypeP) * 0.04 * w).toFixed(1)}px, ${capIdleY.toFixed(1)}px, 0)`;
        }
        const toPlay = playRefs.current[portal.toIndex];
        if (toPlay) {
          toPlay.style.opacity = clamp((u - 0.55) / 0.3, 0, 1).toFixed(3);
        }

        // Render both active WebGL slides during transition
        renderersRef.current[portal.fromIndex]?.render(t, animalOffX, animalOffY);
        renderersRef.current[portal.toIndex]?.render(t, animalOffX, animalOffY);

        // 5. End of portal at 1.41s
        if (elapsed >= PORTAL_DURATION) {
          portal.running = false;
          const prevIdx = portal.fromIndex;
          const nextIdx = portal.toIndex;

          const prevSlide = slideRefs.current[prevIdx];
          const prevInner = innerRefs.current[prevIdx];
          const prevPlay = playRefs.current[prevIdx];
          if (prevSlide) {
            prevSlide.style.visibility = 'hidden';
            prevSlide.style.zIndex = '1';
            prevSlide.style.clipPath = '';
          }
          if (prevInner) {
            prevInner.style.transform = '';
          }
          if (prevPlay) {
            prevPlay.style.opacity = '1';
          }
          renderersRef.current[prevIdx]?.pause();

          const nextSlide = slideRefs.current[nextIdx];
          const nextInner = innerRefs.current[nextIdx];
          const nextPlay = playRefs.current[nextIdx];
          if (nextSlide) {
            nextSlide.style.visibility = 'visible';
            nextSlide.style.zIndex = '2';
            nextSlide.style.clipPath = '';
          }
          if (nextInner) {
            nextInner.style.transform = '';
          }
          if (nextPlay) {
            nextPlay.style.opacity = '1';
          }

          // Restore plain cursor ring at current pointer
          p.curX = p.mouseX;
          p.curY = p.mouseY;
          if (cursorEl && cursorFillEl) {
            cursorEl.style.height = '22px';
            cursorEl.style.marginTop = '-11px';
            cursorEl.style.opacity = p.hasMoved ? '1' : '0';
            cursorEl.style.transform = `translate3d(${p.curX.toFixed(1)}px, ${p.curY.toFixed(1)}px, 0)`;
            cursorFillEl.style.opacity = '0';
            cursorFillEl.style.backgroundColor = 'transparent';
          }

          activeIndexRef.current = nextIdx;
          setActiveIndex(nextIdx);
        }
      } else {
        // Standard idle cursor follow (25% easing per frame)
        p.curX += (p.mouseX - p.curX) * 0.25;
        p.curY += (p.mouseY - p.curY) * 0.25;
        if (cursorEl) {
          cursorEl.style.opacity = p.hasMoved ? '1' : '0';
          cursorEl.style.transform = `translate3d(${p.curX.toFixed(1)}px, ${p.curY.toFixed(1)}px, 0)`;
        }

        const idx = activeIndexRef.current;
        const txEl = txRefs.current[idx];
        const capEl = capRefs.current[idx];
        if (txEl) {
          txEl.style.transform = `translate3d(${txIdleX.toFixed(1)}px, ${txIdleY.toFixed(1)}px, 0)`;
        }
        if (capEl) {
          capEl.style.transform = `translate3d(${capIdleX.toFixed(1)}px, ${capIdleY.toFixed(1)}px, 0)`;
        }
        renderersRef.current[idx]?.render(t, animalOffX, animalOffY);
      }
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('wheel', handleWheel);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('keydown', handleKeyDown);
      if (wheelTimer !== null) window.clearTimeout(wheelTimer);
      renderers.forEach((r) => r?.destroy());
      soundRef.current?.destroy();
    };
  }, [stepEpisode, syncDiscPositions]);

  const activeEpisode = EPISODES[activeIndex];

  return (
    <div id="app" className="wildline-root fixed inset-0 bg-[#121213] overflow-hidden select-none">
      {/* Custom 22x22 Cursor Ring with Inner Fill Capsule */}
      <div ref={cursorRef} className="wl-cursor" style={{ opacity: 0 }} aria-hidden="true">
        <div ref={cursorFillRef} className="wl-cursor-fill" />
      </div>

      {/* All 9 Episode Slides */}
      {EPISODES.map((ep, idx) => (
        <section
          key={ep.id}
          ref={(el) => {
            slideRefs.current[idx] = el;
          }}
          className="slide"
          aria-hidden={idx !== activeIndex}
        >
          <div
            ref={(el) => {
              innerRefs.current[idx] = el;
            }}
            className="in"
          >
            {/* Full-screen WebGL Canvas */}
            <canvas
              ref={(el) => {
                canvasRefs.current[idx] = el;
              }}
            />

            {/* Subtle Edge Contrast Scrim for Crisp Arabic Typography */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'linear-gradient(to left, rgba(14,14,16,0.58) 0%, rgba(14,14,16,0.18) 28%, transparent 52%, rgba(14,14,16,0.34) 100%)',
              }}
            />

            {/* Title & Compact Animal Identity Block (Right side for RTL) */}
            <div
              ref={(el) => {
                txRefs.current[idx] = el;
              }}
              className="wl-tx"
            >
              {/* Quiet Unboxed Species Kicker */}
              <div className="font-body flex flex-wrap items-center gap-2 text-xs text-white/75 mb-2.5">
                <span style={{ color: ep.color }} className="font-medium">
                  {ep.animalName}
                </span>
                <span aria-hidden="true" className="text-white/35">
                  ·
                </span>
                <span dir="ltr" className="italic text-white/60 text-[11px]">
                  {ep.scientificName}
                </span>
              </div>

              {/* Three-Line Sculptural Ruq'ah Calligraphy Title */}
              <h1 className="wl-title">
                <span className="block">{ep.titleLines[0]}</span>
                <span className="block">{ep.titleLines[1]}</span>
                <span className="block">{ep.titleLines[2]}</span>
              </h1>

              {/* Documentary Body Prose */}
              <p className="wl-body">{ep.body}</p>

              {/* Compact Unboxed Identity Strip (Lifespan, Weight, Habitat) */}
              <div className="mt-5 pt-3.5 border-t border-white/15 font-body">
                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[11.5px]">
                  <div>
                    <span className="text-white/45 block">العمر في البرية</span>
                    <span className="text-white/90 tabular-nums">{ep.identity.lifespanWild}</span>
                  </div>
                  <div>
                    <span className="text-white/45 block">الوزن</span>
                    <span className="text-white/90 tabular-nums">
                      {ep.identity.weight.split('(')[0].trim()}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-white/45">الفصيلة: </span>
                    <span className="text-white/85">{ep.identity.family.split('(')[0].trim()}</span>
                    <span className="text-white/35 mx-1.5" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-white/85">
                      {ep.identity.statusLabel.split('(')[0].trim()}
                    </span>
                  </div>
                </div>

                {/* Primary Slide Action: Open Full Identity Dossier */}
                <div className="mt-4 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => setDossierEpisode(ep)}
                    className="inline-flex items-center gap-2 text-xs font-medium text-white border-b pb-1 transition-opacity hover:opacity-80 whitespace-nowrap"
                    style={{ borderColor: ep.color }}
                  >
                    <BookOpen className="w-3.5 h-3.5" style={{ color: ep.color }} />
                    <span>بطاقة الهوية والمواصفات الكاملة</span>
                  </button>

                  {ep.videoUrl && (
                    <button
                      type="button"
                      onClick={() => handleReplayClip(idx)}
                      className="inline-flex items-center gap-1.5 text-[11px] text-white/60 hover:text-white transition-colors whitespace-nowrap"
                      title="إعادة حركة الحيوان"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>إعادة الحركة</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Caption & Vertical Episode Counter (Left side for RTL) */}
            <div
              ref={(el) => {
                capRefs.current[idx] = el;
              }}
              className="wl-cap"
            >
              <div className="wl-cap-text">
                <span className="block">{ep.captionLines[0]}</span>
                <span className="block">{ep.captionLines[1]}</span>
              </div>
              <div className="wl-counter tabular-nums">
                <span className="text-white">{ep.arabicNum}</span>
                <span className="wl-counter-rule" aria-hidden="true" />
                <span className="text-white/50">٩</span>
              </div>
            </div>

            {/* Play / Explore Button Centered on Exact Disc Center */}
            <div
              ref={(el) => {
                playRefs.current[idx] = el;
              }}
              className="wl-play-wrap"
            >
              <button
                type="button"
                onClick={() => setDossierEpisode(ep)}
                aria-label={`استكشاف هوية ومواصفات ${ep.animalName}`}
                title={`بطاقة هوية ${ep.animalName}`}
                className="wl-play-btn"
              >
                <svg viewBox="0 0 24 24" className="wl-play-tri" aria-hidden="true">
                  <polygon points="6,4 20,12 6,20" />
                </svg>
              </button>
            </div>
          </div>
        </section>
      ))}

      {/* FIXED CHROME (z-index 20, persistent across all 9 episodes) */}
      <header className="fixed top-0 inset-x-0 z-20 pointer-events-none">
        {/* Top-Right: Hamburger Menu -> All Animals Encyclopedia */}
        <button
          type="button"
          onClick={() => {
            setDirectoryMode('grid');
            setDirectoryOpen(true);
          }}
          aria-label="فتح قائمة الموسوعة"
          className="pointer-events-auto fixed top-[5.8%] right-[6.2%] flex items-center gap-3 group py-1"
        >
          <span className="flex flex-col items-start gap-[4px] w-[24px]">
            <span className="block h-[1.5px] w-full bg-white transition-all group-hover:w-full" />
            <span className="block h-[1.5px] w-[80%] bg-white transition-all group-hover:w-full" />
            <span className="block h-[1.5px] w-[60%] bg-white transition-all group-hover:w-full" />
          </span>
          <span className="wl-hide-portrait font-body text-xs text-white/75 group-hover:text-white transition-colors whitespace-nowrap">
            الموسوعة
          </span>
        </button>

        {/* Top-Center: Signature Hollow Rounded Square Logo + Arabic Brand Mark */}
        <button
          type="button"
          onClick={() => triggerPortalTo(0)}
          aria-label="العودة إلى الحلقة الأولى — خط البرية"
          className="pointer-events-auto fixed top-[5.4%] left-1/2 -translate-x-1/2 flex items-center gap-3 group"
        >
          <span className="wl-logo-box transition-transform duration-300 group-hover:scale-105" />
          <span className="font-ruqaa text-xl md:text-2xl text-white leading-none whitespace-nowrap">
            خط البرية
          </span>
        </button>

        {/* Top-Left: Outlined ALL ANIMALS Button + Compare + 4-Bar Ambient Sound */}
        <div className="pointer-events-auto fixed top-[5.2%] left-[6.2%] flex items-center gap-4 md:gap-6 font-body">
          <button
            type="button"
            onClick={() => {
              setDirectoryMode('grid');
              setDirectoryOpen(true);
            }}
            className="border border-white/35 px-3.5 py-2 text-[11px] md:text-xs font-medium text-white hover:bg-white hover:text-[#121213] transition-colors whitespace-nowrap shrink-0"
          >
            جميع الحيوانات (٩)
          </button>

          <button
            type="button"
            onClick={() => {
              setDirectoryMode('compare');
              setDirectoryOpen(true);
            }}
            className="wl-hide-portrait text-xs font-medium text-white/75 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            مقارنة الأعمار
          </button>

          <button
            type="button"
            onClick={handleToggleSound}
            aria-label={soundOn ? 'كتم صوت الطبيعة' : 'تشغيل صوت الطبيعة المحيطي'}
            title={soundOn ? 'كتم الصوت المحيطي' : 'تشغيل الصوت المحيطي'}
            className={`flex items-end gap-[3px] h-4 px-1 py-0.5 ${soundOn ? 'wl-sound-on' : ''}`}
          >
            <span className="wl-sound-bar" style={{ height: soundOn ? '10px' : '5px', opacity: soundOn ? 1 : 0.55 }} />
            <span className="wl-sound-bar" style={{ height: soundOn ? '16px' : '9px', opacity: soundOn ? 1 : 0.55 }} />
            <span className="wl-sound-bar" style={{ height: soundOn ? '12px' : '13px', opacity: soundOn ? 1 : 0.55 }} />
            <span className="wl-sound-bar" style={{ height: soundOn ? '15px' : '7px', opacity: soundOn ? 1 : 0.55 }} />
          </button>
        </div>
      </header>

      {/* Bottom Fixed Chrome */}
      <footer className="fixed bottom-0 inset-x-0 z-20 pointer-events-none font-body">
        {/* Bottom-Right: Interactive 9-Animal Portal Rail + Prev/Next */}
        <div className="pointer-events-auto fixed bottom-[5.4%] right-[6.2%] flex items-center gap-3">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="التنقل بين الحيوانات التسعة">
            {EPISODES.map((ep, idx) => {
              const isCurrent = idx === activeIndex;
              return (
                <button
                  key={ep.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`الانتقال إلى ${ep.animalName}`}
                  title={`${ep.arabicNum}. ${ep.animalName}`}
                  onClick={() => triggerPortalTo(idx)}
                  className="group relative py-2 px-1 flex items-center justify-center"
                >
                  <span
                    className="block rounded-full transition-all duration-300"
                    style={{
                      width: isCurrent ? '22px' : '6px',
                      height: '6px',
                      backgroundColor: isCurrent ? ep.color : 'rgba(255,255,255,0.34)',
                    }}
                  />
                </button>
              );
            })}
          </div>

          <span className="wl-hide-portrait text-[11px] text-white/55 mr-1 whitespace-nowrap">
            {activeEpisode.animalName}
          </span>
        </div>

        {/* Bottom-Center: Animated Mouse Portal Trigger + Arrows */}
        <div className="pointer-events-auto fixed bottom-[4.6%] left-1/2 -translate-x-1/2 flex items-center gap-4">
          <button
            type="button"
            onClick={() => stepEpisode(-1)}
            aria-label="الحيوان السابق"
            className="w-8 h-8 flex items-center justify-center text-white/55 hover:text-white transition-colors"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => stepEpisode(1)}
            aria-label="الانتقال إلى الحيوان التالي عبر البوابة"
            title="اضغط أو مرّر للانتقال إلى الحيوان التالي"
            className="wl-mouse"
          >
            <span className="wl-mouse-wheel" />
          </button>

          <button
            type="button"
            onClick={() => stepEpisode(1)}
            aria-label="الحيوان التالي"
            className="w-8 h-8 flex items-center justify-center text-white/55 hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        </div>

        {/* Bottom-Left: Editorial Links */}
        <div className="wl-hide-portrait pointer-events-auto fixed bottom-[5.6%] left-[6.2%] flex items-center gap-2.5 text-[11px] text-white/45">
          <button
            type="button"
            onClick={() => setInfoModal('about')}
            className="hover:text-white transition-colors whitespace-nowrap"
          >
            عن السلسلة
          </button>
          <span aria-hidden="true">|</span>
          <button
            type="button"
            onClick={() => setInfoModal('conservation')}
            className="hover:text-white transition-colors whitespace-nowrap"
          >
            حماية البرية
          </button>
          <span aria-hidden="true">|</span>
          <button
            type="button"
            onClick={() => setInfoModal('controls')}
            className="hover:text-white transition-colors whitespace-nowrap"
          >
            دليل التنقل
          </button>
        </div>
      </footer>

      {/* Comprehensive Animal Identity Dossier Modal */}
      <IdentityDossierModal
        episode={dossierEpisode}
        activeSlideIndex={activeIndex}
        onClose={() => setDossierEpisode(null)}
        onSelectEpisode={(idx) => setDossierEpisode(EPISODES[idx])}
        onJumpToSlideViaPortal={(idx) => triggerPortalTo(idx)}
        onReplayClip={handleReplayClip}
      />

      {/* Full-Screen All Animals Encyclopedia & Comparison Matrix */}
      <AllEpisodesDrawer
        open={directoryOpen}
        initialMode={directoryMode}
        activeIndex={activeIndex}
        onClose={() => setDirectoryOpen(false)}
        onJumpToEpisode={(idx) => triggerPortalTo(idx)}
        onOpenDossier={(ep) => {
          setDirectoryOpen(false);
          setDossierEpisode(ep);
        }}
      />

      {/* Editorial Footer Info Modal */}
      <InfoModal section={infoModal} onClose={() => setInfoModal(null)} />
    </div>
  );
}
