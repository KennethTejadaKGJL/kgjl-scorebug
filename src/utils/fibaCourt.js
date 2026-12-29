// Official FIBA Full Court Dimensions (in centimeters, 1 SVG unit = 1 cm)
// Reference: FIBA Official Basketball Rules, Article 2 (28.0 m × 15.0 m playing court)

export const FIBA_COURT = {
  lengthCm: 2800,           // 28.0 m
  widthCm: 1500,            // 15.0 m
  centerX: 1400,            // 14.0 m
  centerY: 750,             // 7.5 m
  centerCircleRadius: 180,  // 1.80 m
  backboardX: 120,          // 1.20 m from endline
  backboardWidth: 180,      // 1.80 m wide (y = 660..840)
  basketX: 157.5,           // 1.575 m from inside edge of endline
  rimRadius: 22.5,          // 0.45 m inner diameter
  noChargeRadius: 125,      // 1.25 m restricted no-charge semi-circle
  paintLength: 580,         // 5.80 m from endline to free-throw line
  paintWidth: 490,          // 4.90 m wide (y = 505..995)
  ftCircleRadius: 180,      // 1.80 m free-throw semi-circle
  threePointRadius: 675,    // 6.75 m arc from basket center
  threeCornerInset: 90,     // 0.90 m from sideline to corner 3PT line
  // Exact horizontal distance from endline where 6.75m arc meets y=90 / y=1410:
  // 157.5 + sqrt(675^2 - (750 - 90)^2) = 157.5 + sqrt(20025) = 299.0097 cm
  threeCornerEndX: 157.5 + Math.sqrt(675 * 675 - 660 * 660),
  throwInLineX: 832.5,      // 8.325 m from endline
};

/**
 * Determine whether a shot coordinate (as percentages 0..100 of the 28m × 15m FIBA court)
 * is a 3-point attempt relative to the nearer basket.
 */
export function isFibaThreePoint(xPercent, yPercent) {
  const xCm = (xPercent / 100) * FIBA_COURT.lengthCm;
  const yCm = (yPercent / 100) * FIBA_COURT.widthCm;

  const isLeftHalf = xCm <= FIBA_COURT.centerX;
  const basketX = isLeftHalf ? FIBA_COURT.basketX : FIBA_COURT.lengthCm - FIBA_COURT.basketX;
  const dxFromEndline = isLeftHalf ? xCm : FIBA_COURT.lengthCm - xCm;

  // Corner 3PT zone: straight segments 0.90m from sidelines up to x = 2.99m
  if (dxFromEndline <= FIBA_COURT.threeCornerEndX) {
    return (
      yCm <= FIBA_COURT.threeCornerInset ||
      yCm >= FIBA_COURT.widthCm - FIBA_COURT.threeCornerInset
    );
  }

  // Arc 3PT zone: >= 6.75m from center of nearest basket
  const dx = xCm - basketX;
  const dy = yCm - FIBA_COURT.centerY;
  return Math.hypot(dx, dy) >= FIBA_COURT.threePointRadius;
}
