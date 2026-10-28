// Vercel serverless function — GET /api/reading
// Returns a plausible in-range pond reading. Stateless (serverless) —
// value = time-of-day sinusoidal + noise, always inside the validator
// ranges (temp 24–30°C, pH 6.8–8.7). Downstream tag: virtual_sensor.
module.exports = (_req, res) => {
  // Diurnal cycle in Sri Lanka local time: temp peaks ~14:00, pH ~15:00 —
  // gives the history graphs realistic day/night waves, not a flat line.
  const h = ((Date.now() / 1000) / 3600 + 5.5) % 24;

  const temp = Math.min(30.8, Math.max(28.2,
    29.5 + 0.9 * Math.sin(((h - 14) / 24) * 2 * Math.PI) + (Math.random() - 0.5) * 0.35
  ));
  const ph = Math.min(8.4, Math.max(7.6,
    8.0 + 0.2 * Math.sin(((h - 15) / 24) * 2 * Math.PI) + (Math.random() - 0.5) * 0.06
  ));

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    ph: Number(ph.toFixed(2)),
    temp: Number(temp.toFixed(2)),
    ts: Math.floor(Date.now() / 1000),
    simulated: true,
  });
};
