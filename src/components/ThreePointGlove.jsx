import React, { useId } from 'react';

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

// 12 sub-pixel-dense Z slices (1.6px step -> 19.2px solid foam slab depth at 4K)
const GLOVE_EXTRUDE_SLICES = [
  { z: -19.2, tone: 'dark' },
  { z: -17.6, tone: 'dark' },
  { z: -16.0, tone: 'dark' },
  { z: -14.4, tone: 'dark' },
  { z: -12.8, tone: 'mid' },
  { z: -11.2, tone: 'mid' },
  { z: -9.6, tone: 'mid' },
  { z: -8.0, tone: 'mid' },
  { z: -6.4, tone: 'light' },
  { z: -4.8, tone: 'light' },
  { z: -3.2, tone: 'light' },
  { z: -1.6, tone: 'light' },
];

// 5 Z slices (1.6px step -> 8px solid die-cut foam depth for floating "+3" stickers)
const BADGE_EXTRUDE_SLICES = [
  { z: -8.0, tone: 'dark' },
  { z: -6.4, tone: 'dark' },
  { z: -4.8, tone: 'light' },
  { z: -3.2, tone: 'light' },
  { z: -1.6, tone: 'light' },
];

const GloveSilhouetteSvg = React.memo(function GloveSilhouetteSvg({ fill, className }) {
  return (
    <svg
      className={className}
      viewBox="-14 -12 248 294"
      fill="none"
      aria-hidden="true"
    >
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={fill}
        strokeWidth="12"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d={GLOVE_COMPOUND_PATH} fill={fill} fillRule="evenodd" />
    </svg>
  );
});

const GloveFrontSvg = React.memo(function GloveFrontSvg({ palette, uid }) {
  const faceGradId = `tp-face-${uid}`;
  const rimGradId = `tp-rim-${uid}`;
  const sheenGradId = `tp-sheen-${uid}`;
  const clipId = `tp-clip-${uid}`;

  const fill = palette.gloveFill;
  const stroke = palette.gloveStroke;
  const highlight = palette.gloveHighlight || fill;
  const shade = palette.gloveShade || fill;
  const rimHighlight = palette.gloveRimHighlight || 'rgba(255, 255, 255, 0.5)';
  const sheenColor = palette.gloveSheen || 'rgba(255, 255, 255, 0.48)';

  return (
    <svg
      className="three-pt-glove-svg"
      viewBox="-14 -12 248 294"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        {/* Soft studio top-left-to-bottom-right pillow lighting across the front foam face */}
        <linearGradient id={faceGradId} x1="12%" y1="8%" x2="88%" y2="94%">
          <stop offset="0%" stopColor={highlight} />
          <stop offset="48%" stopColor={fill} />
          <stop offset="100%" stopColor={shade} />
        </linearGradient>

        {/* Subtle front die-cut bevel highlight catching key light on upper-left edge */}
        <linearGradient id={rimGradId} x1="10%" y1="4%" x2="90%" y2="96%">
          <stop offset="0%" stopColor={rimHighlight} />
          <stop offset="45%" stopColor="rgba(255, 255, 255, 0)" />
          <stop offset="100%" stopColor="rgba(0, 0, 0, 0.14)" />
        </linearGradient>

        {/* Dynamic studio specular sweep clipped cleanly inside the glove silhouette */}
        <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="28%">
          <stop offset="0%" stopColor={sheenColor} stopOpacity="0" />
          <stop offset="38%" stopColor={sheenColor} stopOpacity="0.32" />
          <stop offset="52%" stopColor={sheenColor} stopOpacity="0.72" />
          <stop offset="68%" stopColor={sheenColor} stopOpacity="0.18" />
          <stop offset="100%" stopColor={sheenColor} stopOpacity="0" />
        </linearGradient>

        <clipPath id={clipId}>
          <path d={GLOVE_COMPOUND_PATH} clipRule="evenodd" />
        </clipPath>
      </defs>

      {/* Outer die-cut foam sticker rim (expands exterior contour without shrinking OK-hole) */}
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={`url(#${faceGradId})`}
        strokeWidth="12"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {/* Beveled outer foam lip highlight */}
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={`url(#${rimGradId})`}
        strokeWidth="11.2"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Shaded foam glove body with real transparent OK-ring cutout */}
      <path d={GLOVE_COMPOUND_PATH} fill={`url(#${faceGradId})`} fillRule="evenodd" />

      {/* Moving key-light specular reflection synced to the glove's 3D rotation */}
      <g clipPath={`url(#${clipId})`}>
        <rect
          className="three-pt-glove-sheen-bar"
          x="-110"
          y="-30"
          width="115"
          height="330"
          fill={`url(#${sheenGradId})`}
        />
      </g>

      {/* Subtle inner bevel highlight along upper-left contour for tactile foam volume */}
      <path
        d={GLOVE_OUTER_PATH}
        fill="none"
        stroke={rimHighlight}
        strokeWidth="1.8"
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity="0.55"
        transform="translate(-1.2, -1.2)"
      />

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

      {/* Bold center palm "+3" stamp with subtle pressed foam emboss */}
      <g transform="translate(57.2, 147.6) scale(0.97)" opacity="0.22">
        <path d={PLUS_THREE_PATH} fill="#000000" />
      </g>
      <g transform="translate(56, 146) scale(0.97)">
        <path d={PLUS_THREE_PATH} fill={stroke} />
      </g>
    </svg>
  );
});

const Glove3DAssembly = React.memo(function Glove3DAssembly({ palette, uid }) {
  const edgeColors = {
    light: palette.gloveEdgeLight || palette.gloveFill,
    mid: palette.gloveEdgeMid || palette.gloveEdgeLight || palette.gloveFill,
    dark: palette.gloveEdgeDark || palette.gloveEdgeMid || palette.gloveFill,
  };

  return (
    <div className="three-pt-glove-3d">
      {/* Parallax 3D rear cast shadow leaf (keeps preserve-3d intact on parent!) */}
      <div className="three-pt-glove-layer three-pt-glove-shadow">
        <GloveSilhouetteSvg fill="rgba(5, 10, 18, 0.42)" className="three-pt-glove-svg" />
      </div>

      {/* Stacked Z-extrusion foam slab slices (back-to-front painter order) */}
      {GLOVE_EXTRUDE_SLICES.map((slice) => (
        <div
          key={slice.z}
          className="three-pt-glove-layer three-pt-glove-slice"
          style={{ transform: `translateZ(${slice.z}px)` }}
        >
          <GloveSilhouetteSvg
            fill={edgeColors[slice.tone]}
            className="three-pt-glove-svg"
          />
        </div>
      ))}

      {/* Crisp illustrated front face */}
      <div className="three-pt-glove-layer three-pt-glove-front">
        <GloveFrontSvg palette={palette} uid={uid} />
      </div>
    </div>
  );
});

const PlusThreeSilhouetteSvg = React.memo(function PlusThreeSilhouetteSvg({ fill }) {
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
        stroke={fill}
        strokeWidth="15"
        strokeLinejoin="round"
        strokeLinecap="round"
        paintOrder="stroke fill"
      />
    </svg>
  );
});

const PlusThreeFrontSvg = React.memo(function PlusThreeFrontSvg({ palette, uid }) {
  const fillGradId = `tp-bfill-${uid}`;
  const fill = palette.badgeFill;
  const fillHi = palette.badgeFillHighlight || fill;
  const fillSh = palette.badgeFillShade || fill;

  return (
    <svg
      className="three-pt-badge-svg"
      viewBox="0 0 116 84"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={fillGradId} x1="15%" y1="6%" x2="85%" y2="94%">
          <stop offset="0%" stopColor={fillHi} />
          <stop offset="50%" stopColor={fill} />
          <stop offset="100%" stopColor={fillSh} />
        </linearGradient>
      </defs>
      <path
        d={PLUS_THREE_PATH}
        fill={`url(#${fillGradId})`}
        stroke={palette.badgeOutline}
        strokeWidth="15"
        strokeLinejoin="round"
        strokeLinecap="round"
        paintOrder="stroke fill"
      />
    </svg>
  );
});

const PlusThreeBadge3D = React.memo(function PlusThreeBadge3D({
  className,
  palette,
  uid,
}) {
  const edgeLight = palette.badgeEdgeLight || palette.badgeOutline;
  const edgeDark = palette.badgeEdgeDark || edgeLight;

  return (
    <div className={`three-pt-badge ${className}`}>
      <div className="three-pt-badge-3d">
        <div className="three-pt-badge-layer three-pt-badge-shadow">
          <PlusThreeSilhouetteSvg fill="rgba(5, 10, 18, 0.42)" />
        </div>
        {BADGE_EXTRUDE_SLICES.map((slice) => (
          <div
            key={slice.z}
            className="three-pt-badge-layer three-pt-badge-slice"
            style={{ transform: `translateZ(${slice.z}px)` }}
          >
            <PlusThreeSilhouetteSvg
              fill={slice.tone === 'dark' ? edgeDark : edgeLight}
            />
          </div>
        ))}
        <div className="three-pt-badge-layer three-pt-badge-front">
          <PlusThreeFrontSvg palette={palette} uid={uid} />
        </div>
      </div>
    </div>
  );
});

export const ThreePointGloveBurst = React.memo(function ThreePointGloveBurst({
  side,
  animKey,
  palette,
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div className={`three-pt-stage three-pt-stage-${side}`} aria-hidden="true">
      <div className="three-pt-burst" key={animKey}>
        <div className="three-pt-glove-actor">
          <Glove3DAssembly palette={palette} uid={`${uid}-g`} />
        </div>
        <PlusThreeBadge3D
          className="three-pt-badge-left"
          palette={palette}
          uid={`${uid}-bl`}
        />
        <PlusThreeBadge3D
          className="three-pt-badge-right"
          palette={palette}
          uid={`${uid}-br`}
        />
      </div>
    </div>
  );
});

export default ThreePointGloveBurst;
