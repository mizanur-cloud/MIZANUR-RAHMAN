import React, { useLayoutEffect, useRef, useState } from 'react';

interface SingleLineFitTextProps {
  text: string;
  minPx?: number;
  maxPx?: number;
  as?: 'h1' | 'span' | 'div';
  className?: string;
}

/**
 * Renders text strictly on a single line and dynamically scales the font size
 * down only when needed so every character (e.g. ", Rangpur") stays fully visible
 * with zero wrapping and zero ellipsis truncation.
 */
export const SingleLineFitText: React.FC<SingleLineFitTextProps> = ({
  text,
  minPx = 9.5,
  maxPx = 22,
  as = 'h1',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const measureRef = useRef<HTMLSpanElement | null>(null);
  const [fontSize, setFontSize] = useState<number>(maxPx);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;

    const recalc = () => {
      const available = container.clientWidth;
      if (available <= 0) return;

      // Measure natural width at maxPx first
      measure.style.fontSize = `${maxPx}px`;
      const naturalWidth = measure.getBoundingClientRect().width;

      if (naturalWidth <= available || naturalWidth <= 0) {
        setFontSize(maxPx);
        return;
      }

      // Proportional estimate with small safety cushion to avoid sub-pixel clipping
      const rawRatio = (available / naturalWidth) * 0.985;
      let fitted = Math.max(minPx, Math.min(maxPx, maxPx * rawRatio));

      // Verify exact fit (single decrement step if still slightly wider)
      measure.style.fontSize = `${fitted}px`;
      let safety = 0;
      while (measure.getBoundingClientRect().width > available && fitted > minPx && safety < 16) {
        fitted = Math.max(minPx, fitted - 0.35);
        measure.style.fontSize = `${fitted}px`;
        safety += 1;
      }

      setFontSize(Number(fitted.toFixed(2)));
    };

    recalc();

    // Re-measure once web fonts finish loading so glyph width is exact
    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) recalc();
      });
    }

    const observer =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recalc) : null;
    observer?.observe(container);
    window.addEventListener('resize', recalc);

    return () => {
      active = false;
      observer?.disconnect();
      window.removeEventListener('resize', recalc);
    };
  }, [text, minPx, maxPx]);

  const Tag = as;

  return (
    <div ref={containerRef} className="relative w-full min-w-0 overflow-hidden">
      {/* Off-flow span sharing exact typography for accurate width measurement */}
      <span
        ref={measureRef}
        aria-hidden="true"
        className={`invisible pointer-events-none fixed left-[-9999px] top-0 whitespace-nowrap ${className}`}
        style={{ fontSize: `${maxPx}px` }}
      >
        {text}
      </span>
      <Tag
        title={text}
        className={`block whitespace-nowrap leading-tight ${className}`}
        style={{ fontSize: `${fontSize}px` }}
      >
        {text}
      </Tag>
    </div>
  );
};
