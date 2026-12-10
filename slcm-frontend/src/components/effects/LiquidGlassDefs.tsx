/**
 * Hidden SVG displacement filters powering genuine optical refraction on
 * Liquid Glass navigation bars and cursor-tracked optical lenses.
 */
export function LiquidGlassDefs() {
  return (
    <svg
      aria-hidden="true"
      width="0"
      height="0"
      className="pointer-events-none absolute h-0 w-0 overflow-hidden"
    >
      <defs>
        <filter
          id="slcm-liquid-glass-filter"
          x="-10%"
          y="-30%"
          width="120%"
          height="160%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.008 0.024"
            numOctaves={2}
            seed={11}
            result="waveNoise"
          />
          <feGaussianBlur in="waveNoise" stdDeviation="2.5" result="smoothWave" />
          <feDisplacementMap
            in="SourceGraphic"
            in2="smoothWave"
            scale={26}
            xChannelSelector="R"
            yChannelSelector="G"
          />
        </filter>

        <filter
          id="slcm-liquid-lens-filter"
          x="-15%"
          y="-15%"
          width="130%"
          height="130%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="turbulence"
            baseFrequency="0.015"
            numOctaves={1}
            seed={4}
            result="lensNoise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="lensNoise"
            scale={34}
            xChannelSelector="R"
            yChannelSelector="B"
          />
        </filter>
      </defs>
    </svg>
  );
}
