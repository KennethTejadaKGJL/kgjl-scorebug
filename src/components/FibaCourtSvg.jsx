import React from 'react';
import { FIBA_COURT } from '../utils/fibaCourt';

/**
 * Mathematically accurate official FIBA full basketball court (28.0 m × 15.0 m).
 * Coordinate system: 1 SVG unit = 1 cm (viewBox="0 0 2800 1500").
 */
const FibaCourtSvg = React.memo(function FibaCourtSvg({
  leftColor = '#1d4ed8',
  rightColor = '#b91c1c',
}) {
  const {
    lengthCm: L,
    widthCm: W,
    centerX: CX,
    centerY: CY,
    centerCircleRadius: CR,
    backboardX: BX,
    basketX: HX,
    rimRadius: RR,
    noChargeRadius: NCR,
    paintLength: PL,
    paintWidth: PW,
    ftCircleRadius: FTR,
    threePointRadius: TPR,
    threeCornerInset: TCI,
    threeCornerEndX: TCX,
    throwInLineX: TIX,
  } = FIBA_COURT;

  const paintTop = CY - PW / 2; // 505
  const paintBottom = CY + PW / 2; // 995
  const rightPaintX = L - PL; // 2220
  const rightBasketX = L - HX; // 2642.5
  const rightBackboardX = L - BX; // 2680
  const rightCornerX = L - TCX; // 2500.99
  const cornerBottomY = W - TCI; // 1410

  // FIBA lane rebound marks (distance from endline in cm): 1.75m, 2.60-3.00m neutral zone, 3.85m, 4.70m
  const laneTicks = [175, 385, 470];

  return (
    <svg
      className="sp-court-svg"
      viewBox={`0 0 ${L} ${W}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        {/* Subtle maple hardwood plank grain */}
        <pattern id="fibaWoodPlanks" width="280" height="60" patternUnits="userSpaceOnUse">
          <rect width="280" height="60" fill="#c99b63" />
          <rect y="0" width="280" height="20" fill="#c5965d" opacity="0.55" />
          <rect y="20" width="280" height="20" fill="#cf9f68" opacity="0.45" />
          <rect y="40" width="280" height="20" fill="#c19159" opacity="0.5" />
          <line x1="0" y1="20" x2="280" y2="20" stroke="#9e6f3b" strokeOpacity="0.22" strokeWidth="2" />
          <line x1="0" y1="40" x2="280" y2="40" stroke="#9e6f3b" strokeOpacity="0.22" strokeWidth="2" />
          <line x1="0" y1="60" x2="280" y2="60" stroke="#9e6f3b" strokeOpacity="0.22" strokeWidth="2" />
          <line x1="140" y1="0" x2="140" y2="20" stroke="#9e6f3b" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="70" y1="20" x2="70" y2="40" stroke="#9e6f3b" strokeOpacity="0.18" strokeWidth="2" />
          <line x1="210" y1="40" x2="210" y2="60" stroke="#9e6f3b" strokeOpacity="0.18" strokeWidth="2" />
        </pattern>
        <radialGradient id="fibaCourtSheen" cx="50%" cy="50%" r="65%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.14" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.14" />
        </radialGradient>
      </defs>

      {/* Hardwood Base */}
      <rect x="0" y="0" width={L} height={W} fill="url(#fibaWoodPlanks)" />
      <rect x="0" y="0" width={L} height={W} fill="url(#fibaCourtSheen)" />

      {/* Two-Tone FIBA Painted Keys & Center Circle */}
      <rect x="0" y={paintTop} width={PL} height={PW} fill={leftColor} fillOpacity="0.34" />
      <rect x={rightPaintX} y={paintTop} width={PL} height={PW} fill={rightColor} fillOpacity="0.34" />
      <circle cx={CX} cy={CY} r={CR} fill="#1e293b" fillOpacity="0.24" />

      {/* Court Lines Group (Official 5 cm crisp white lines) */}
      <g fill="none" stroke="#ffffff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
        {/* Outer Boundary (28m × 15m) */}
        <rect x="3" y="3" width={L - 6} height={W - 6} />

        {/* Half-Court Line & Center Circle (r = 1.80m) */}
        <line x1={CX} y1="0" x2={CX} y2={W} />
        <circle cx={CX} cy={CY} r={CR} />
        <circle cx={CX} cy={CY} r="14" fill="#ffffff" stroke="none" />

        {/* Left & Right Rectangular Keys / Restricted Areas (5.80m × 4.90m) */}
        <rect x="3" y={paintTop} width={PL - 3} height={PW} />
        <rect x={rightPaintX} y={paintTop} width={PL - 3} height={PW} />

        {/* Free-Throw Semi-Circles (r = 1.80m): solid outside paint, subtle dashed inside */}
        <path d={`M ${PL} ${CY - FTR} A ${FTR} ${FTR} 0 0 1 ${PL} ${CY + FTR}`} />
        <path
          d={`M ${PL} ${CY - FTR} A ${FTR} ${FTR} 0 0 0 ${PL} ${CY + FTR}`}
          strokeDasharray="24 22"
          strokeOpacity="0.45"
        />
        <path d={`M ${rightPaintX} ${CY - FTR} A ${FTR} ${FTR} 0 0 0 ${rightPaintX} ${CY + FTR}`} />
        <path
          d={`M ${rightPaintX} ${CY - FTR} A ${FTR} ${FTR} 0 0 1 ${rightPaintX} ${CY + FTR}`}
          strokeDasharray="24 22"
          strokeOpacity="0.45"
        />

        {/* FIBA 3-Point Arcs (r = 6.75m) & Straight Corner Lines (0.90m from sidelines) */}
        <path
          d={`M 3 ${TCI} L ${TCX.toFixed(2)} ${TCI} A ${TPR} ${TPR} 0 0 1 ${TCX.toFixed(2)} ${cornerBottomY} L 3 ${cornerBottomY}`}
        />
        <path
          d={`M ${L - 3} ${TCI} L ${rightCornerX.toFixed(2)} ${TCI} A ${TPR} ${TPR} 0 0 0 ${rightCornerX.toFixed(2)} ${cornerBottomY} L ${L - 3} ${cornerBottomY}`}
        />

        {/* No-Charge Semi-Circles (r = 1.25m from basket center + straight legs to backboard) */}
        <path
          d={`M ${BX} ${CY - NCR} L ${HX} ${CY - NCR} A ${NCR} ${NCR} 0 0 1 ${HX} ${CY + NCR} L ${BX} ${CY + NCR}`}
        />
        <path
          d={`M ${rightBackboardX} ${CY - NCR} L ${rightBasketX} ${CY - NCR} A ${NCR} ${NCR} 0 0 0 ${rightBasketX} ${CY + NCR} L ${rightBackboardX} ${CY + NCR}`}
        />

        {/* Lane Rebound Hash Marks (Left & Right Keys) */}
        {laneTicks.map((x) => (
          <React.Fragment key={x}>
            <line x1={x} y1={paintTop} x2={x} y2={paintTop - 12} />
            <line x1={x} y1={paintBottom} x2={x} y2={paintBottom + 12} />
            <line x1={L - x} y1={paintTop} x2={L - x} y2={paintTop - 12} />
            <line x1={L - x} y1={paintBottom} x2={L - x} y2={paintBottom + 12} />
          </React.Fragment>
        ))}

        {/* Neutral Zone 40cm Solid Blocks (2.60m – 3.00m from endline) */}
        <g fill="#ffffff" stroke="none">
          <rect x="260" y={paintTop - 13} width="40" height="13" />
          <rect x="260" y={paintBottom} width="40" height="13" />
          <rect x={L - 300} y={paintTop - 13} width="40" height="13" />
          <rect x={L - 300} y={paintBottom} width="40" height="13" />
        </g>

        {/* Throw-In Lines (8.325m from each endline on sidelines) */}
        <line x1={TIX} y1="0" x2={TIX} y2="18" />
        <line x1={TIX} y1={W} x2={TIX} y2={W - 18} />
        <line x1={L - TIX} y1="0" x2={L - TIX} y2="18" />
        <line x1={L - TIX} y1={W} x2={L - TIX} y2={W - 18} />
      </g>

      {/* Backboards (1.20m from endline, 1.80m wide) & Orange Rims (r = 0.225m at 1.575m) */}
      <g>
        <line x1={BX} y1={CY - 90} x2={BX} y2={CY + 90} stroke="#ffffff" strokeWidth="10" />
        <line x1={BX} y1={CY} x2={HX - RR} y2={CY} stroke="#f97316" strokeWidth="7" />
        <circle cx={HX} cy={CY} r={RR} fill="none" stroke="#f97316" strokeWidth="8" />

        <line
          x1={rightBackboardX}
          y1={CY - 90}
          x2={rightBackboardX}
          y2={CY + 90}
          stroke="#ffffff"
          strokeWidth="10"
        />
        <line x1={rightBackboardX} y1={CY} x2={rightBasketX + RR} y2={CY} stroke="#f97316" strokeWidth="7" />
        <circle cx={rightBasketX} cy={CY} r={RR} fill="none" stroke="#f97316" strokeWidth="8" />
      </g>
    </svg>
  );
});

export default FibaCourtSvg;
