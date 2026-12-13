import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, X } from 'lucide-react';
import { WALKTHROUGH_BY_PATH, type TourStep } from './walkthroughSteps';

const STORAGE_KEY = 'anna_setu_completed_tours';

interface WalkthroughContextValue {
  hasTourForCurrentPage: boolean;
  currentTourName: string | null;
  isActive: boolean;
  isCompleted: boolean;
  startTour: () => void;
  resetAllTours: () => void;
}

const WalkthroughContext = createContext<WalkthroughContextValue>({
  hasTourForCurrentPage: false,
  currentTourName: null,
  isActive: false,
  isCompleted: false,
  startTour: () => {},
  resetAllTours: () => {},
});

function loadCompletedTours(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const WalkthroughProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const location = useLocation();
  const tour = WALKTHROUGH_BY_PATH[location.pathname] ?? null;

  const [isActive, setIsActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [completedMessage, setCompletedMessage] = useState(false);
  const [completedPaths, setCompletedPaths] = useState<string[]>(loadCompletedTours);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

  const steps: TourStep[] = tour?.steps ?? [];
  const currentStep = steps[stepIndex] ?? null;

  // Close active walkthrough on route change
  useEffect(() => {
    setIsActive(false);
    setStepIndex(0);
    setCompletedMessage(false);
    setTargetRect(null);
  }, [location.pathname]);

  const measureTarget = useCallback(() => {
    if (!isActive || !currentStep) {
      setTargetRect(null);
      return;
    }
    const el = document.querySelector(currentStep.target) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const updateRect = () => {
        const rect = el.getBoundingClientRect();
        setTargetRect(rect);
      };
      updateRect();
      const timer = setTimeout(updateRect, 260);
      return () => clearTimeout(timer);
    }
    setTargetRect(null);
  }, [isActive, currentStep]);

  useEffect(() => {
    const cleanup = measureTarget();
    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    return () => {
      if (cleanup) cleanup();
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [measureTarget]);

  const markCompleted = useCallback(() => {
    if (!tour) return;
    setCompletedPaths((prev) => {
      const next = prev.includes(location.pathname) ? prev : [...prev, location.pathname];
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  }, [location.pathname, tour]);

  const closeTour = useCallback(() => {
    setIsActive(false);
    setCompletedMessage(false);
    setStepIndex(0);
    setTargetRect(null);
  }, []);

  const handleNext = useCallback(() => {
    if (stepIndex + 1 < steps.length) {
      setStepIndex((i) => i + 1);
    } else {
      markCompleted();
      setCompletedMessage(true);
    }
  }, [stepIndex, steps.length, markCompleted]);

  const handlePrev = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  // Keyboard navigation: Escape, ArrowRight, ArrowLeft
  useEffect(() => {
    if (!isActive) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeTour();
      if (e.key === 'ArrowRight' && !completedMessage) handleNext();
      if (e.key === 'ArrowLeft' && !completedMessage) handlePrev();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActive, completedMessage, closeTour, handleNext, handlePrev]);

  const startTour = useCallback(() => {
    if (!tour || steps.length === 0) return;
    setStepIndex(0);
    setCompletedMessage(false);
    setIsActive(true);
  }, [tour, steps.length]);

  const resetAllTours = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setCompletedPaths([]);
  }, []);

  // Compute safe tooltip position so it never covers the highlighted element
  const tooltipStyle = React.useMemo((): React.CSSProperties => {
    if (!targetRect) {
      return { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' };
    }
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const placeBelow = targetRect.bottom + 220 < vh || targetRect.top < 210;
    const top = placeBelow
      ? Math.min(vh - 210, targetRect.bottom + 14)
      : Math.max(16, targetRect.top - 200);
    const left = Math.min(Math.max(16, targetRect.left), Math.max(16, vw - 356));
    return { top: `${top}px`, left: `${left}px` };
  }, [targetRect]);

  return (
    <WalkthroughContext.Provider
      value={{
        hasTourForCurrentPage: Boolean(tour && steps.length > 0),
        currentTourName: tour?.name ?? null,
        isActive,
        isCompleted: completedPaths.includes(location.pathname),
        startTour,
        resetAllTours,
      }}
    >
      {children}

      {isActive && tour && (
        <div
          className="fixed inset-0 z-[70]"
          role="dialog"
          aria-modal="true"
          aria-label={`${tour.name} Walkthrough`}
        >
          {/* Dimmed backdrop */}
          <div
            className="fixed inset-0 bg-[#09192D]/55 transition-opacity"
            onClick={closeTour}
            aria-hidden="true"
          />

          {/* Spotlight ring around target */}
          {targetRect && !completedMessage && (
            <div
              className="pointer-events-none fixed z-[71] rounded-xl ring-2 ring-[#10B981] ring-offset-4 ring-offset-transparent transition-all duration-200"
              style={{
                top: `${Math.max(4, targetRect.top - 4)}px`,
                left: `${Math.max(4, targetRect.left - 4)}px`,
                width: `${targetRect.width + 8}px`,
                height: `${targetRect.height + 8}px`,
                boxShadow: '0 0 0 9999px rgba(9, 25, 45, 0.45)',
              }}
            />
          )}

          {/* Compact Tooltip Card */}
          <div
            className="fixed z-[72] w-[340px] max-w-[calc(100vw-32px)] rounded-2xl border border-[#DFE5EC] bg-white p-5 shadow-elevated dark:border-[#304158] dark:bg-[#1D2C43]"
            style={completedMessage ? { top: '50%', left: '50%', transform: 'translate(-50%, -50%)' } : tooltipStyle}
          >
            {completedMessage ? (
              <div className="text-center">
                <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#E5F5EE] text-[#087F5B] dark:bg-[#183D35] dark:text-[#42C99A]">
                  <CheckCircle2 className="h-6 w-6" />
                </div>
                <h3 className="mt-3 text-base font-bold text-[#17243A] dark:text-[#F1F5F9]">
                  {tour.name} Walkthrough Complete
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#526176] dark:text-[#C0CBD9]">
                  You can replay this guide anytime from the &ldquo;Take a Walkthrough&rdquo; button.
                </p>
                <div className="mt-4 flex justify-center gap-2">
                  <button type="button" onClick={startTour} className="btn-secondary px-3 py-1.5 text-xs">
                    Replay
                  </button>
                  <button type="button" onClick={closeTour} className="btn-emerald px-4 py-1.5 text-xs">
                    Done
                  </button>
                </div>
              </div>
            ) : currentStep ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#087F5B] dark:text-[#42C99A]">
                    <Compass className="h-3.5 w-3.5" />
                    {stepIndex + 1} of {steps.length} · {tour.name}
                  </span>
                  <button
                    type="button"
                    onClick={closeTour}
                    aria-label="Exit walkthrough"
                    className="rounded p-1 text-[#718096] hover:bg-[#F7F9FC] hover:text-[#17243A] dark:text-[#94A3B8] dark:hover:bg-[#17243A] dark:hover:text-[#F1F5F9]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="mt-2 text-sm font-bold text-[#17243A] dark:text-[#F1F5F9]">{currentStep.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#526176] dark:text-[#C0CBD9]">
                  {currentStep.description}
                </p>

                <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#E9EDF2] pt-3 dark:border-[#26364C]">
                  <button
                    type="button"
                    onClick={closeTour}
                    className="text-xs font-medium text-[#526176] hover:text-[#17243A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]"
                  >
                    Skip
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePrev}
                      disabled={stepIndex === 0}
                      className="btn-secondary px-2.5 py-1.5 text-xs"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" /> Prev
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      className="btn-emerald px-3 py-1.5 text-xs"
                    >
                      {stepIndex + 1 === steps.length ? 'Finish' : 'Next'}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </WalkthroughContext.Provider>
  );
};

export function useWalkthrough(): WalkthroughContextValue {
  return useContext(WalkthroughContext);
}
