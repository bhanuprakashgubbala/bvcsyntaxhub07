'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Bookmark,
  ArrowUpRight,
  Pause,
  Play,
} from 'lucide-react';

/**
 * Expanding-Card Full-Bleed Cinematic Carousel
 * Replicates the exact transition mechanic from the user's reference video:
 * - Thin luminous lime progress bar at top edge (#D4EE37)
 * - Full-bleed atmospheric background matching the active slide
 * - Clicking any upcoming portrait card EXPANDS that card's exact rect into the
 *   full-viewport background smoothly via GPU transform/geometry interpolation
 * - Rolling giant bottom-left slide counter (01, 02, 03...)
 * - Staggered hero eyebrow, bold headline, concise description, green circular
 *   action button & white-outlined rounded-full pill CTA button
 */
export default function AtlasShowcaseCarousel({
  slides = [],
  autoPlayMs = 7000,
  paused = false,
  onPrimaryAction,
  onActiveChange,
  topNavSlot = null,
  heroExtraSlot = null,
  heightClass = 'min-h-screen',
  primaryLabelDefault = 'Open Module',
  cardClickNavigates = false,
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [progressKey, setProgressKey] = useState(0);

  // Expanding clone state
  const [expandingClone, setExpandingClone] = useState(null);
  const [expandTargetReached, setExpandTargetReached] = useState(false);

  const stageRef = useRef(null);
  const cardRefs = useRef({});
  const lockRef = useRef(false);

  const total = slides.length;
  const currentSlide = slides[activeIndex] || slides[0];

  useEffect(() => {
    if (onActiveChange && currentSlide) {
      onActiveChange(currentSlide, activeIndex);
    }
  }, [activeIndex, currentSlide, onActiveChange]);

  const triggerTransition = useCallback(
    (targetIdx, sourceCardEl = null) => {
      if (lockRef.current || targetIdx === activeIndex || total <= 1) return;
      const normalized = ((targetIdx % total) + total) % total;
      const nextSlide = slides[normalized];
      lockRef.current = true;
      setIsTransitioning(true);

      const stageRect = stageRef.current?.getBoundingClientRect();

      if (sourceCardEl && stageRect) {
        const rect = sourceCardEl.getBoundingClientRect();
        // Start clone exactly over the clicked card
        setExpandingClone({
          image: nextSlide.image,
          gradient: nextSlide.gradient,
          top: rect.top - stageRect.top,
          left: rect.left - stageRect.left,
          width: rect.width,
          height: rect.height,
          borderRadius: 16,
        });
        setExpandTargetReached(false);

        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            setExpandTargetReached(true);
          });
        });

        setTimeout(() => {
          setActiveIndex(normalized);
          setProgressKey((k) => k + 1);
          setExpandingClone(null);
          setExpandTargetReached(false);
          setIsTransitioning(false);
          lockRef.current = false;
        }, 760);
      } else {
        setActiveIndex(normalized);
        setProgressKey((k) => k + 1);
        setTimeout(() => {
          setIsTransitioning(false);
          lockRef.current = false;
        }, 420);
      }
    },
    [activeIndex, slides, total]
  );

  const handleNext = useCallback(() => {
    const nextIdx = (activeIndex + 1) % total;
    const firstCardEl = cardRefs.current[nextIdx] || null;
    triggerTransition(nextIdx, firstCardEl);
  }, [activeIndex, total, triggerTransition]);

  const handlePrev = useCallback(() => {
    const prevIdx = (activeIndex - 1 + total) % total;
    triggerTransition(prevIdx, null);
  }, [activeIndex, total, triggerTransition]);

  // Auto-cycle timer
  useEffect(() => {
    if (paused || !isAutoPlaying || total <= 1) return;
    const timer = setTimeout(() => {
      handleNext();
    }, autoPlayMs);
    return () => clearTimeout(timer);
  }, [activeIndex, paused, isAutoPlaying, autoPlayMs, total, handleNext, progressKey]);

  // Keyboard arrows
  useEffect(() => {
    const onKey = (e) => {
      if (paused) return;
      if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'ArrowLeft') handlePrev();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, handleNext, handlePrev]);

  if (!currentSlide) return null;

  // Build ordered queue of upcoming cards (excluding active)
  const upcoming = [];
  for (let offset = 1; offset < total; offset++) {
    const idx = (activeIndex + offset) % total;
    upcoming.push({ slide: slides[idx], idx, offset });
  }
  const visibleCards = upcoming.slice(0, 4);

  const formattedNum = String(activeIndex + 1).padStart(2, '0');
  const totalFormatted = String(total).padStart(2, '0');

  return (
    <section
      ref={stageRef}
      className={`relative w-full ${heightClass} overflow-hidden bg-[#0B1014] text-white flex flex-col justify-between select-none`}
    >
      {/* 1. TOP LUMINOUS LIME PROGRESS BAR (exact reference video signature!) */}
      <div className="absolute top-0 left-0 right-0 h-[3.5px] bg-white/10 z-40">
        {!paused && isAutoPlaying && (
          <div
            key={progressKey}
            className="atlas-progress-bar h-full w-full bg-gradient-to-r from-[#D4EE37] via-[#B8E62E] to-[#22A055] shadow-[0_0_12px_rgba(212,238,55,0.65)]"
            style={{ animationDuration: `${autoPlayMs}ms` }}
          />
        )}
      </div>

      {/* 2. FULL-BLEED ACTIVE BACKGROUND */}
      <div
        key={`bg-${activeIndex}`}
        className="absolute inset-0 z-0 atlas-bg-settle"
      >
        <img
          src={currentSlide.image}
          alt={currentSlide.title}
          className="w-full h-full object-cover object-center"
        />
        {/* Subtle per-slide atmospheric tint */}
        {currentSlide.gradient && (
          <div
            className="absolute inset-0 opacity-30 mix-blend-multiply"
            style={{ background: currentSlide.gradient }}
          />
        )}
        {/* Editorial vignette ensuring razor-sharp white headline readability */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(90deg, rgba(6,10,13,0.78) 0%, rgba(6,10,13,0.48) 46%, rgba(6,10,13,0.22) 100%)',
          }}
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,10,13,0.55) 0%, rgba(6,10,13,0.08) 32%, rgba(6,10,13,0.25) 68%, rgba(6,10,13,0.88) 100%)',
          }}
        />
      </div>

      {/* 3. EXPANDING CARD CLONE (THE SIGNATURE VIDEO TRANSITION!) */}
      {expandingClone && (
        <div
          aria-hidden="true"
          className="absolute z-20 overflow-hidden pointer-events-none shadow-2xl"
          style={{
            top: expandTargetReached ? 0 : expandingClone.top,
            left: expandTargetReached ? 0 : expandingClone.left,
            width: expandTargetReached ? '100%' : expandingClone.width,
            height: expandTargetReached ? '100%' : expandingClone.height,
            borderRadius: expandTargetReached ? 0 : expandingClone.borderRadius,
            transition: 'all 720ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <img
            src={expandingClone.image}
            alt=""
            className="w-full h-full object-cover object-center"
          />
          <div
            className="absolute inset-0"
            style={{
              background: expandTargetReached
                ? 'linear-gradient(90deg, rgba(6,10,13,0.78) 0%, rgba(6,10,13,0.48) 46%, rgba(6,10,13,0.22) 100%)'
                : 'linear-gradient(180deg, transparent 40%, rgba(6,10,13,0.75) 100%)',
              transition: 'background 720ms ease',
            }}
          />
        </div>
      )}

      {/* 4. TRANSPARENT TOP NAVIGATION SLOT */}
      <div className="relative z-30">{topNavSlot}</div>

      {/* 5. MAIN HERO CONTENT + HORIZONTAL EXPANDING CARD DECK */}
      <div className="relative z-30 flex-1 flex flex-col justify-end max-w-[1440px] w-full mx-auto px-5 sm:px-10 lg:px-12 pb-8 sm:pb-12 pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-6 items-end">
          {/* LEFT: Hero Copy + Action Buttons */}
          <div
            key={`hero-${activeIndex}`}
            className={`lg:col-span-5 xl:col-span-5 space-y-4 transition-opacity duration-300 ${
              isTransitioning && expandingClone ? 'opacity-25' : 'opacity-100'
            }`}
          >
            {/* Eyebrow */}
            <div className="atlas-hero-eyebrow flex items-center gap-2.5">
              <span className="h-[2px] w-6 bg-[#D4EE37] rounded-full" />
              <span className="text-xs font-mono font-semibold uppercase tracking-[0.18em] text-white/90">
                {currentSlide.category}
              </span>
            </div>

            {/* Bold Headline */}
            <h1 className="atlas-hero-title text-4xl sm:text-5xl xl:text-[58px] font-bold text-white leading-[1.05] tracking-[-0.03em] drop-shadow-[0_6px_24px_rgba(0,0,0,0.45)]">
              {currentSlide.title}
            </h1>

            {/* Description */}
            <p className="atlas-hero-desc text-sm sm:text-[15px] text-white/82 max-w-md leading-relaxed drop-shadow">
              {currentSlide.description}
            </p>

            {/* Optional Extra Meta (stats/badges) */}
            {currentSlide.meta && (
              <div className="atlas-hero-desc flex flex-wrap items-center gap-2 pt-0.5">
                {currentSlide.meta.map((m) => (
                  <span
                    key={m}
                    className="px-2.5 py-1 rounded-full text-[10px] font-mono font-semibold uppercase tracking-wider bg-white/12 border border-white/20 backdrop-blur-md text-white/90"
                  >
                    {m}
                  </span>
                ))}
              </div>
            )}

            {/* Video Action Row: Green Circle + White-Outlined Pill Button */}
            <div className="atlas-hero-cta flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => onPrimaryAction && onPrimaryAction(currentSlide)}
                className="atlas-emerald-circle w-11 h-11 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
                title={currentSlide.ctaLabel || primaryLabelDefault}
                aria-label={currentSlide.ctaLabel || primaryLabelDefault}
              >
                {currentSlide.icon ? (
                  <currentSlide.icon className="w-4 h-4" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
              </button>

              <button
                type="button"
                onClick={() => onPrimaryAction && onPrimaryAction(currentSlide)}
                className="atlas-pill-outline px-6 py-2.5 rounded-full text-xs sm:text-sm font-semibold tracking-wide flex items-center gap-2 cursor-pointer"
              >
                <span>{currentSlide.ctaLabel || primaryLabelDefault}</span>
                <ArrowUpRight className="w-4 h-4" />
              </button>

              {heroExtraSlot}
            </div>
          </div>

          {/* RIGHT: Expanding Portrait Card Deck */}
          <div className="lg:col-span-7 xl:col-span-7 flex flex-col gap-4 overflow-hidden">
            <div className="flex items-stretch gap-4 sm:gap-5 overflow-x-auto pb-2 pr-2 [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
              {visibleCards.map(({ slide, idx, offset }) => {
                const CardIcon = slide.icon;
                return (
                  <button
                    key={`${slide.id}-${activeIndex}`}
                    type="button"
                    ref={(el) => {
                      if (el) cardRefs.current[idx] = el;
                    }}
                    onClick={(e) => {
                      if (cardClickNavigates && onPrimaryAction) {
                        onPrimaryAction(slide);
                      } else {
                        triggerTransition(idx, e.currentTarget);
                      }
                    }}
                    style={{ animationDelay: `${offset * 60}ms` }}
                    className="atlas-card-enter group relative shrink-0 w-[160px] sm:w-[190px] xl:w-[205px] h-[225px] sm:h-[268px] xl:h-[290px] rounded-2xl overflow-hidden border border-white/25 text-left shadow-[0_24px_48px_-16px_rgba(0,0,0,0.75)] transition-transform duration-300 hover:-translate-y-2 hover:border-[#D4EE37]/80 cursor-pointer"
                  >
                    <img
                      src={slide.image}
                      alt={slide.title}
                      className="w-full h-full object-cover object-center transition-transform duration-700 group-hover:scale-110"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(6,10,13,0.06) 0%, rgba(6,10,13,0.32) 55%, rgba(6,10,13,0.92) 100%)',
                      }}
                    />

                    {/* Top mini icon badge */}
                    {CardIcon && (
                      <div className="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/40 border border-white/25 backdrop-blur-md flex items-center justify-center text-white group-hover:bg-[#22A055] group-hover:border-[#D4EE37]/50 transition-colors">
                        <CardIcon className="w-3.5 h-3.5" />
                      </div>
                    )}

                    {/* Top-right slide index */}
                    <span className="absolute top-3.5 right-3.5 text-[10px] font-mono font-bold text-white/80">
                      {String(idx + 1).padStart(2, '0')}
                    </span>

                    {/* Bottom Card Label */}
                    <div className="absolute bottom-0 left-0 right-0 p-4 space-y-1">
                      <p className="text-[9px] font-mono uppercase tracking-[0.14em] text-[#D4EE37]">
                        {slide.shortCategory || slide.category}
                      </p>
                      <h3 className="text-lg font-bold text-white leading-tight">
                        {slide.title}
                      </h3>
                      <p className="text-[11px] text-white/75 line-clamp-2 leading-snug">
                        {slide.shortDesc || slide.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 6. BOTTOM BAR: GIANT COUNTER (01) + PREV/NEXT ARROWS + PAUSE */}
        <div className="flex items-end justify-between gap-4 mt-8 pt-2">
          <div className="flex items-baseline gap-3 overflow-hidden">
            <span
              key={`num-${activeIndex}`}
              className="atlas-counter-roll text-5xl sm:text-6xl font-extrabold tracking-tighter text-white leading-none"
            >
              {formattedNum}
            </span>
            <span className="text-xs font-mono text-white/55 tracking-widest">
              / {totalFormatted}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsAutoPlaying((p) => !p)}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/20 border border-white/25 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
              title={isAutoPlaying ? 'Pause Auto Slide' : 'Resume Auto Slide'}
              aria-label="Toggle autoplay"
            >
              {isAutoPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={handlePrev}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white hover:text-[#0B1014] border border-white/30 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
              aria-label="Previous slide"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white hover:text-[#0B1014] border border-white/30 backdrop-blur-md flex items-center justify-center text-white transition-all cursor-pointer"
              aria-label="Next slide"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
