// Temperature-dependent oxygen saturation (mg/L at 1 atm, freshwater).
// Formula: standard freshwater saturation approximation.
// Used to convert Aquavolt's DO percentage (0-100) to the mg/L that
// Sathurshan V's scenario_predictor.py expects, and back for display.

function saturationMgL(tempC) {
  // Empirical fit: ~14.76 - 0.41*T + 0.0085*T^2  (valid 0-40°C)
  const t = Number(tempC);
  return 14.76 - 0.41 * t + 0.0085 * t * t;
}

function doPercentToMgL(doPercent, tempC) {
  return (Number(doPercent) / 100) * saturationMgL(tempC);
}

function doMgLToPercent(doMgL, tempC) {
  return (Number(doMgL) / saturationMgL(tempC)) * 100;
}

module.exports = { saturationMgL, doPercentToMgL, doMgLToPercent };
