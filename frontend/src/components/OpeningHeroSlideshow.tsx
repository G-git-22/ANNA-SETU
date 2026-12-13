import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';

interface SlideData {
  id: string;
  eyebrow: string;
  headline: string;
  supportingText: string;
  imageSrc: string;
  imageAlt: string;
  primaryCtaLabel: string;
  primaryAction: 'scroll' | 'link';
  primaryTo?: string;
  secondaryCtaLabel?: string;
  secondaryTo?: string;
}

const SLIDES: SlideData[] = [
  {
    id: 'human-problem',
    eyebrow: '01 / The Human Reality',
    headline: 'WHAT IF THE FOOD WE HAVE COULD REACH EVERYONE WHO NEEDS IT?',
    supportingText:
      'When resources are limited, every decision matters. Behind every allocation is a family waiting for support, a community facing uncertainty and a life that deserves dignity.',
    imageSrc: '/images/hero-slide-1.jpg',
    imageAlt:
      'Families and elderly community members waiting patiently in an orderly outdoor humanitarian food-relief queue while relief workers prepare grain ration sacks.',
    primaryCtaLabel: 'Discover the Mission',
    primaryAction: 'scroll',
  },
  {
    id: 'mathematical-solution',
    eyebrow: '02 / The Mathematical Solution',
    headline: 'WHAT IF MATHEMATICS COULD MAKE HUMANITARIAN AID FAIRER?',
    supportingText:
      'ANNA-SETU combines mathematical intelligence, optimisation and AI-assisted insights to help humanitarian organisations distribute limited resources more efficiently, transparently and fairly.',
    imageSrc: '/images/hero-slide-2.jpg',
    imageAlt:
      'Humanitarian relief coordinators and volunteers loading stacked food ration kits onto a relief transport truck at a coordinated logistics hub.',
    primaryCtaLabel: 'Explore ANNA-SETU',
    primaryAction: 'scroll',
    secondaryCtaLabel: 'Enter Command Centre',
    secondaryTo: '/command-centre',
  },
];

const AUTO_ADVANCE_MS = 7000;

export const OpeningHeroSlideshow: React.FC<{ onDiscoverMission?: () => void }> = ({
  onDiscoverMission,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [isInteracting, setIsInteracting] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const isPaused = userPaused || isInteracting || prefersReducedMotion;

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % SLIDES.length);
    }, AUTO_ADVANCE_MS);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  const goToSlide = (index: number) => {
    setActiveIndex((index + SLIDES.length) % SLIDES.length);
  };

  const handleScrollDown = () => {
    if (onDiscoverMission) {
      onDiscoverMission();
      return;
    }
    const target = document.getElementById('anna-setu-platform');
    if (target) {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    }
  };

  const current = SLIDES[activeIndex];

  return (
    <section
      aria-roledescription="carousel"
      aria-label="ANNA-SETU Humanitarian Mission Introduction"
      onMouseEnter={() => setIsInteracting(true)}
      onMouseLeave={() => setIsInteracting(false)}
      onFocusCapture={() => setIsInteracting(true)}
      onBlurCapture={() => setIsInteracting(false)}
      className="relative w-full overflow-hidden bg-[#0A1322] text-white"
    >
      <div className="relative min-h-[540px] sm:min-h-[600px] lg:min-h-[660px] flex items-center">
        {/* Background Slides */}
        {SLIDES.map((slide, idx) => {
          const active = idx === activeIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!active}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                active ? 'opacity-100 z-0' : 'opacity-0 -z-10 pointer-events-none'
              }`}
            >
              <img
                src={slide.imageSrc}
                alt={slide.imageAlt}
                loading={idx === 0 ? 'eager' : 'lazy'}
                decoding="async"
                className={`h-full w-full object-cover object-center transition-transform duration-[7000ms] ease-out ${
                  active && !prefersReducedMotion ? 'scale-[1.03]' : 'scale-100'
                }`}
              />
              {/* Editorial dark overlay for crisp text legibility */}
              <div className="absolute inset-0 bg-gradient-to-r from-[#070F1C]/92 via-[#0A1526]/72 to-[#0A1526]/30" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070F1C]/80 via-transparent to-[#070F1C]/35" />
            </div>
          );
        })}

        {/* Foreground Editorial Content */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-300 backdrop-blur-sm">
              {current.eyebrow}
            </p>

            <h1 className="mt-5 text-3xl font-bold leading-[1.1] tracking-tight text-white sm:text-4xl lg:text-5xl">
              {current.headline}
            </h1>

            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-200 sm:text-lg">
              {current.supportingText}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={handleScrollDown}
                className="inline-flex items-center gap-2 rounded-xl bg-[#10A878] px-6 py-3.5 text-sm font-semibold text-white shadow-lg transition hover:bg-[#0D8F66] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                {current.primaryCtaLabel}
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </button>

              {current.secondaryCtaLabel && current.secondaryTo && (
                <Link
                  to={current.secondaryTo}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  {current.secondaryCtaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Slide Controls & Indicators */}
        <div className="absolute inset-x-0 bottom-5 z-10 mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          {/* Slide Indicators */}
          <div className="flex items-center gap-2.5" role="tablist" aria-label="Select slide">
            {SLIDES.map((slide, idx) => {
              const selected = idx === activeIndex;
              return (
                <button
                  key={slide.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-label={`Slide ${idx + 1}: ${slide.eyebrow}`}
                  onClick={() => {
                    setUserPaused(true);
                    goToSlide(idx);
                  }}
                  className={`h-2 rounded-full transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    selected ? 'w-10 bg-[#10A878]' : 'w-4 bg-white/40 hover:bg-white/70'
                  }`}
                />
              );
            })}
            <span className="ml-2 text-xs font-medium tracking-wider text-slate-300">
              0{activeIndex + 1} / 0{SLIDES.length}
            </span>
          </div>

          {/* Manual Previous / Next & Autoplay Toggle */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setUserPaused((p) => !p)}
              aria-label={userPaused ? 'Resume slideshow' : 'Pause slideshow'}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {userPaused ? (
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setUserPaused(true);
                goToSlide(activeIndex - 1);
              }}
              aria-label="Previous slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => {
                setUserPaused(true);
                goToSlide(activeIndex + 1);
              }}
              aria-label="Next slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white backdrop-blur-sm transition hover:bg-black/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
