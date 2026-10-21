// Temperature-dependent oxygen saturation (mg/L at 1 atm, freshwater).
// Mirrors Aquavolt backend/doConversion.js. Used to convert the stored mg/L DO
// back to the % that Aquavolt species thresholds + the tank UI expect.

export function saturationMgL(tempC: number): number {
  const t = Number(tempC);
  return 14.76 - 0.41 * t + 0.0085 * t * t;
}

export function doPercentToMgL(doPercent: number, tempC: number): number {
  return (Number(doPercent) / 100) * saturationMgL(tempC);
}

export function doMgLToPercent(doMgL: number, tempC: number): number {
  return (Number(doMgL) / saturationMgL(tempC)) * 100;
}
