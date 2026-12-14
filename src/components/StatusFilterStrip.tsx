import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface StatusFilterTabItem<T extends string> {
  id: T;
  label: string;
  countLabel: string;
}

interface StatusFilterStripProps<T extends string> {
  items: StatusFilterTabItem<T>[];
  activeId: T;
  onSelect: (id: T) => void;
  prevAriaLabel?: string;
  nextAriaLabel?: string;
}

export function StatusFilterStrip<T extends string>({
  items,
  activeId,
  onSelect,
  prevAriaLabel = 'Scroll left',
  nextAriaLabel = 'Scroll right',
}: StatusFilterStripProps<T>) {
  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const { scrollLeft, clientWidth, scrollWidth } = el;
    setCanScrollLeft(scrollLeft > 2);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 2);
  }, []);

  useEffect(() => {
    updateScrollEdges();
    const el = scrollerRef.current;
    if (!el) return;

    const resizeObs =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateScrollEdges())
        : null;
    resizeObs?.observe(el);
    window.addEventListener('resize', updateScrollEdges);

    return () => {
      resizeObs?.disconnect();
      window.removeEventListener('resize', updateScrollEdges);
    };
  }, [items, updateScrollEdges]);

  const scrollByAmount = (delta: number) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <div className="mt-2.5 flex items-center gap-1">
      {canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByAmount(-160)}
          aria-label={prevAriaLabel}
          className="inline-flex h-[30px] w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      <div
        ref={scrollerRef}
        onScroll={updateScrollEdges}
        className="no-scrollbar flex min-w-0 flex-1 touch-pan-x items-center gap-1 overflow-x-auto scroll-smooth"
      >
        {items.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => onSelect(st.id)}
            className={`min-h-[30px] shrink-0 rounded-lg px-2.5 py-0.5 text-[11px] font-medium transition whitespace-nowrap ${
              activeId === st.id
                ? 'bg-[#064E3B] text-white dark:bg-emerald-700'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {st.label} ({st.countLabel})
          </button>
        ))}
      </div>

      {canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByAmount(160)}
          aria-label={nextAriaLabel}
          className="inline-flex h-[30px] w-7 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
