import React from 'react';

// Vector paths for the 3-Point Foam Glove celebration graphic (220x270 viewBox)
const GLOVE_OUTER_PATH =
  'M 23 190 ' +
  'C 13 173 12 150 21 130 ' +
  'C 30 111 47 100 65 102 ' +
  'C 72 103 77 107 80 110 ' +
  'C 74 84 68 55 68 32 ' +
  'C 68 18 76 13 85 15 ' +
  'C 93 17 97 27 100 41 ' +
  'C 103 61 107 82 112 97 ' +
  'C 116 72 119 43 121 21 ' +
  'C 122 10 131 6 139 9 ' +
  'C 147 12 150 23 149 37 ' +
  'C 148 62 145 88 143 110 ' +
  'C 155 89 172 65 188 47 ' +
  'C 195 39 204 39 208 46 ' +
  'C 212 52 209 62 202 73 ' +
  'C 188 95 176 120 169 146 ' +
  'C 165 161 165 182 162 202 ' +
  'C 158 225 147 242 130 251 ' +
  'C 111 260 84 257 61 243 ' +
  'C 42 231 30 210 23 190 Z';

// Counter-clockwise rounded oval cutout for the thumb-index "OK" ring hole (fill-rule="evenodd")
const GLOVE_OK_HOLE_PATH =
  'M 54 134 ' +
  'C 47 134 42 140 43 148 ' +
  'C 44 156 50 161 57 160 ' +
  'C 64 159 68 153 67 145 ' +
  'C 66 138 61 134 54 134 Z';

const GLOVE_COMPOUND_PATH = `${GLOVE_OUTER_PATH} ${GLOVE_OK_HOLE_PATH}`;

// Chunky geometric "+3" vector path (116x84 viewBox, fused into a single die-cut sticker when stroked)
const PLUS_THREE_PATH =
  'M 23 22 H 36 V 34 H 48 V 47 H 36 V 59 H 23 V 47 H 11 V 34 H 23 Z ' +
  'M 53 27 C 53 15 63 10 78 10 C 93 10 102 17 102 28 C 102 34 98 38 92 40 ' +
  'C 100 42 104 48 104 56 C 104 68 94 74 77 74 C 61 74 51 67 51 55 ' +
  'L 67 54 C 67 59 71 61 77 61 C 83 61 87 58 87 54 C 87 49 83 47 75 47 ' +
  'L 68 47 L 68 35 L 75 35 C 82 35 86 33 86 28 C 86 24 82 22 77 22 ' +
  'C 71 22 68 24 68 28 Z';

const GloveSvg = React.memo(function GloveSvg({ fill, stroke }) {
  return (
    <svg
      className="three-pt-glove-svg"
      viewBox="-14 -12 248 294"
      fill="none"
      aria-hidden="true"
    >
      {/* Outer die-cut foam sticker rim (expands exterior contour without shrinking OK-hole) */}
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={fill}
        strokeWidth="12"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Foam glove body with real transparent OK-ring cutout */}
      <path d={GLOVE_COMPOUND_PATH} fill={fill} fillRule="evenodd" />

      {/* Main drawn hand contour & OK-ring outline */}
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={stroke}
        strokeWidth="4.6"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path
        d={GLOVE_OK_HOLE_PATH}
        fill="none"
        stroke={stroke}
        strokeWidth="4.2"
        strokeLinejoin="round"
      />

      {/* Curled index finger overlap & thumb heel fold */}
      <path
        d="M 80 110 C 73 117 65 121 57 124 M 80 110 C 86 113 91 115 96 115"
        stroke={stroke}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M 55 161 C 52 173 48 184 42 195 M 43 147 L 35 145"
        stroke={stroke}
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      {/* Subtle knuckle pinch ticks around the OK ring */}
      <path
        d="M 45 135 L 40 130 M 56 132 L 58 125 M 65 139 L 71 135 M 44 157 L 38 160"
        stroke={stroke}
        strokeWidth="2.9"
        strokeLinecap="round"
      />

      {/* Raised 3-finger joint knuckle creases & palm webbing */}
      <path
        d="M 71 49 L 83 50 M 75 77 L 87 78"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M 122 43 L 134 44 M 119 71 L 131 72"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M 173 71 L 183 78 M 157 95 L 167 102"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M 112 97 L 113 107 M 143 110 C 144 121 146 129 150 137"
        stroke={stroke}
        strokeWidth="3.5"
        strokeLinecap="round"
      />

      {/* Bold center palm "+3" stamp */}
      <g transform="translate(56, 146) scale(0.97)">
        <path d={PLUS_THREE_PATH} fill={stroke} />
      </g>
    </svg>
  );
});

const PlusThreeStickerSvg = React.memo(function PlusThreeStickerSvg({ fill, outline }) {
  return (
    <svg
      className="three-pt-badge-svg"
      viewBox="0 0 116 84"
      fill="none"
      aria-hidden="true"
    >
      <path
        d={PLUS_THREE_PATH}
        fill={fill}
        stroke={outline}
        strokeWidth="15"
        strokeLinejoin="round"
        strokeLinecap="round"
        paintOrder="stroke fill"
      />
    </svg>
  );
});

export const ThreePointGloveBurst = React.memo(function ThreePointGloveBurst({
  side,
  animKey,
  palette,
}) {
  return (
    <div className={`three-pt-stage three-pt-stage-${side}`} aria-hidden="true">
      <div className="three-pt-burst" key={animKey}>
        <div className="three-pt-glove-actor">
          <GloveSvg fill={palette.gloveFill} stroke={palette.gloveStroke} />
        </div>
        <div className="three-pt-badge three-pt-badge-left">
          <PlusThreeStickerSvg fill={palette.badgeFill} outline={palette.badgeOutline} />
        </div>
        <div className="three-pt-badge three-pt-badge-right">
          <PlusThreeStickerSvg fill={palette.badgeFill} outline={palette.badgeOutline} />
        </div>
      </div>
    </div>
  );
});

export default ThreePointGloveBurst;
