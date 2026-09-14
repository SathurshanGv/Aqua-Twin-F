// Temperature-dependent oxygen saturation (mg/L at 1 atm, freshwater).
// Mirrors backend/doConversion.js. Used to convert Sathurshan V's mg/L DO
// back to the % Aquavolt's tank UI expects, and to build the mg/L
// `dissolvedOxygen` field when calling /scenario/predict.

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
