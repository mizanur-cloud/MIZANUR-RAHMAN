import React from 'react';
import { SCHOOL_LOGO_URL } from '../services/logoAsset';

interface AmbientCrestBackgroundProps {
  contained?: boolean;
}

/**
 * Full-viewport / contained ambient institutional theme backdrop built around
 * the Icon Dreams School & College crest emblem.
 *
 * Uses blend modes + radial edge masking so the crest's white background melts
 * cleanly in both Warm Ivory Light Mode and Obsidian-Emerald Night Mode.
 */
export const AmbientCrestBackground: React.FC<AmbientCrestBackgroundProps> = ({
  contained = false,
}) => {
  const positionClass = contained ? 'absolute inset-0' : 'fixed inset-0';

  return (
    <div
      aria-hidden="true"
      className={`no-print ${positionClass} z-0 pointer-events-none select-none overflow-hidden`}
    >
      {/* Base Surface Canvas: Warm Academic Ivory (Light) -> Velvety Obsidian Midnight (Dark) */}
      <div className="absolute inset-0 bg-[linear-gradient(155deg,#f8f6f0_0%,#f1ede3_52%,#eae4d6_100%)] dark:bg-[linear-gradient(155deg,#050911_0%,#09121e_48%,#050a12_100%)] transition-colors duration-300" />

      {/* Atmospheric Emerald & Champagne Gold Radial Blooms */}
      <div className="absolute -top-36 -left-32 w-[560px] h-[560px] rounded-full bg-[radial-gradient(circle,rgba(20,83,67,0.11)_0%,rgba(20,83,67,0.03)_48%,transparent_72%)] dark:bg-[radial-gradient(circle,rgba(16,185,129,0.16)_0%,rgba(16,185,129,0.04)_48%,transparent_72%)]" />
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/3 w-[760px] h-[760px] rounded-full bg-[radial-gradient(circle,rgba(212,160,52,0.075)_0%,transparent_66%)] dark:bg-[radial-gradient(circle,rgba(229,185,92,0.08)_0%,rgba(16,185,129,0.04)_42%,transparent_70%)]" />
      <div className="absolute -bottom-44 -right-32 w-[620px] h-[620px] rounded-full bg-[radial-gradient(circle,rgba(200,146,38,0.10)_0%,rgba(20,83,67,0.03)_50%,transparent_74%)] dark:bg-[radial-gradient(circle,rgba(212,160,52,0.12)_0%,rgba(13,148,136,0.05)_48%,transparent_74%)]" />

      {/* Subtle Architectural Micro-Dot Matrix */}
      <div
        className="absolute inset-0 opacity-60 dark:opacity-45"
        style={{
          backgroundImage:
            'radial-gradient(rgba(20, 83, 67, 0.085) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      />

      {/* Centered Primary Icon Crest Watermark */}
      <div className="absolute inset-0 flex items-center justify-center p-6">
        <div
          className="relative flex items-center justify-center"
          style={{
            width: contained ? 'min(82%, 340px)' : 'min(72vw, 660px)',
            aspectRatio: '1 / 1',
            WebkitMaskImage:
              'radial-gradient(circle at center, rgba(0,0,0,1) 36%, rgba(0,0,0,0.6) 58%, transparent 74%)',
            maskImage:
              'radial-gradient(circle at center, rgba(0,0,0,1) 36%, rgba(0,0,0,0.6) 58%, transparent 74%)',
          }}
        >
          <img
            src={SCHOOL_LOGO_URL}
            alt=""
            decoding="async"
            className="w-full h-full object-contain opacity-[0.09] mix-blend-multiply dark:opacity-[0.125] dark:mix-blend-screen dark:[filter:invert(1)_hue-rotate(180deg)_saturate(1.28)_contrast(1.06)] transition-opacity duration-300"
          />
        </div>
      </div>

      {/* Subtle Secondary Corner Crest Echo (Desktop Wide Viewports Only) */}
      {!contained && (
        <div
          className="hidden xl:block absolute -bottom-24 -right-24 w-[380px] aspect-square"
          style={{
            WebkitMaskImage:
              'radial-gradient(circle at center, rgba(0,0,0,0.8) 28%, transparent 70%)',
            maskImage:
              'radial-gradient(circle at center, rgba(0,0,0,0.8) 28%, transparent 70%)',
          }}
        >
          <img
            src={SCHOOL_LOGO_URL}
            alt=""
            decoding="async"
            className="w-full h-full object-contain opacity-[0.045] mix-blend-multiply dark:opacity-[0.06] dark:mix-blend-screen dark:[filter:invert(1)_hue-rotate(180deg)_saturate(1.2)]"
          />
        </div>
      )}

      {/* Fine Top Institutional Hairline Accent */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-[#145343]/25 to-transparent dark:via-emerald-400/25" />
    </div>
  );
};
