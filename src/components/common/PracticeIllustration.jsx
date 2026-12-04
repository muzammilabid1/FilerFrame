export default function PracticeIllustration() {
  return (
    <svg
      className="practice-illustration"
      viewBox="0 0 260 190"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="3D illustration of organized tax documents and a calculator"
    >
      <defs>
        <linearGradient id="folder-back" x1="53" y1="46" x2="171" y2="151" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F7FE8" />
          <stop offset="1" stopColor="#244A9B" />
        </linearGradient>
        <linearGradient id="folder-front" x1="48" y1="91" x2="176" y2="174" gradientUnits="userSpaceOnUse">
          <stop stopColor="#3869CE" />
          <stop offset=".58" stopColor="#244B9C" />
          <stop offset="1" stopColor="#17356F" />
        </linearGradient>
        <linearGradient id="paper" x1="88" y1="25" x2="176" y2="137" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#EAF1FF" />
        </linearGradient>
        <linearGradient id="teal" x1="169" y1="36" x2="210" y2="82" gradientUnits="userSpaceOnUse">
          <stop stopColor="#54D9CE" />
          <stop offset="1" stopColor="#159C9A" />
        </linearGradient>
        <linearGradient id="calculator" x1="164" y1="106" x2="228" y2="174" gradientUnits="userSpaceOnUse">
          <stop stopColor="#344F86" />
          <stop offset="1" stopColor="#172D55" />
        </linearGradient>
        <filter id="scene-shadow" x="15" y="8" width="236" height="181" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <filter id="object-shadow" x="22" y="10" width="224" height="177" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
          <feGaussianBlur in="SourceAlpha" stdDeviation="3" />
          <feOffset dy="5" />
          <feComponentTransfer>
            <feFuncA type="linear" slope=".2" />
          </feComponentTransfer>
          <feMerge>
            <feMergeNode />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <ellipse cx="132" cy="165" rx="100" ry="12" fill="#263D70" fillOpacity=".13" filter="url(#scene-shadow)" />
      <circle cx="132" cy="88" r="76" fill="#E5F0FF" fillOpacity=".8" />
      <circle cx="132" cy="88" r="63" stroke="#8DB4E8" strokeOpacity=".32" strokeDasharray="3 7" />

      <g filter="url(#object-shadow)">
        <path d="M56 55C56 49.477 60.477 45 66 45H104L117 57H179C184.523 57 189 61.477 189 67V139C189 144.523 184.523 149 179 149H66C60.477 149 56 144.523 56 139V55Z" fill="url(#folder-back)" />
        <path d="M77 29C77 23.477 81.477 19 87 19H158C163.523 19 168 23.477 168 29V132H77V29Z" fill="url(#paper)" stroke="#D5E1F4" />
        <path d="M94 47H148M94 58H139" stroke="#A8B9D7" strokeWidth="4" strokeLinecap="round" />
        <path d="M95 105V87M108 105V77M121 105V68M134 105V57" stroke="#4E8DE5" strokeWidth="7" strokeLinecap="round" />
        <path d="M56 74C56 68.477 60.477 64 66 64H180C185.523 64 190 68.477 190 74V139C190 144.523 185.523 149 180 149H66C60.477 149 56 144.523 56 139V74Z" fill="url(#folder-front)" />
        <path d="M58 77C58 72.582 61.582 69 66 69H180" stroke="#85A9F3" strokeOpacity=".7" strokeWidth="2" strokeLinecap="round" />
        <path d="M83 104L95 91L107 104M95 91V124M78 124H112" stroke="#DCE8FF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M95 91L87 101M95 91L103 101" stroke="#DCE8FF" strokeWidth="2" strokeLinecap="round" />
      </g>

      <g filter="url(#object-shadow)">
        <rect x="158" y="106" width="70" height="66" rx="11" transform="rotate(-10 158 106)" fill="url(#calculator)" stroke="#6E8CC5" strokeWidth="1.5" />
        <rect x="169" y="113" width="44" height="13" rx="3" transform="rotate(-10 169 113)" fill="#C9E7F2" fillOpacity=".95" />
        <g transform="rotate(-10 190 145)" fill="#8DA9E3">
          <rect x="170" y="132" width="10" height="8" rx="2" />
          <rect x="185" y="132" width="10" height="8" rx="2" />
          <rect x="200" y="132" width="10" height="8" rx="2" />
          <rect x="170" y="145" width="10" height="8" rx="2" />
          <rect x="185" y="145" width="10" height="8" rx="2" />
          <rect x="200" y="145" width="10" height="8" rx="2" fill="#43C9BC" />
        </g>
      </g>

      <g filter="url(#object-shadow)">
        <circle cx="190" cy="48" r="23" fill="#D4F5F1" />
        <circle cx="190" cy="46" r="20" fill="url(#teal)" />
        <path d="M181 46L187 52L199 39" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      <circle cx="51" cy="38" r="4" fill="#67CFC5" />
      <circle cx="218" cy="88" r="3" fill="#F4BE67" />
      <path d="M37 124L42 118L47 124" stroke="#8CB3E9" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
