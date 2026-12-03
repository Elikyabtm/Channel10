/** Logo CHANNEL 10 entièrement en SVG (mire de barres de couleur dans le « 10 »). */
export function Logo({ small = false }: { small?: boolean }) {
  return (
    <svg className={`logo${small ? ' small' : ''}`} viewBox="0 0 400 250" role="img" aria-label="CHANNEL 10">
      <defs>
        <pattern id="bars" width="140" height="250" patternUnits="userSpaceOnUse" patternTransform="skewX(-6)">
          {['#ffffff', '#ffe14d', '#39e6ff', '#3dff7a', '#ff4dd8', '#ff4d4d', '#5b6bff'].map((c, i) => (
            <rect key={c} x={i * 20} y="0" width="20" height="250" fill={c} />
          ))}
        </pattern>
        <linearGradient id="shine" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".55" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g transform="rotate(-5 200 125)">
        <text x="200" y="78" textAnchor="middle" fontFamily="Fredoka, Arial Black, sans-serif" fontWeight="700" fontSize="74"
          fill="#ffffff" stroke="#2b1152" strokeWidth="14" paintOrder="stroke" strokeLinejoin="round" letterSpacing="1">CHANNEL</text>
        <g className="flicker">
          <text x="206" y="228" textAnchor="middle" fontFamily="Fredoka, Arial Black, sans-serif" fontWeight="700" fontSize="176" fill="#ff2fb0" opacity=".55">10</text>
          <text x="194" y="224" textAnchor="middle" fontFamily="Fredoka, Arial Black, sans-serif" fontWeight="700" fontSize="176" fill="#2fe4ff" opacity=".55">10</text>
          <text x="200" y="226" textAnchor="middle" fontFamily="Fredoka, Arial Black, sans-serif" fontWeight="700" fontSize="176"
            fill="url(#bars)" stroke="#2b1152" strokeWidth="16" paintOrder="stroke" strokeLinejoin="round">10</text>
          <text x="200" y="226" textAnchor="middle" fontFamily="Fredoka, Arial Black, sans-serif" fontWeight="700" fontSize="176"
            fill="url(#shine)" stroke="#fff" strokeWidth="3">10</text>
        </g>
      </g>
    </svg>
  );
}
