// Vercel serverless function — GET /api/reading
// Returns a plausible in-range pond reading. Stateless (serverless) —
// value = time-of-day sinusoidal + noise, always inside the validator
// ranges (temp 24–30°C, pH 6.8–8.7). Downstream tag: virtual_sensor.
module.exports = (_req, res) => {
  const t = ((Date.now() / 1000) % 86400) / 86400 * 2 * Math.PI;

  const temp = Math.min(30, Math.max(24,
    27 + 1.4 * Math.sin(t - Math.PI / 2) + (Math.random() - 0.5) * 0.6
  ));
  const ph = Math.min(8.7, Math.max(6.8,
    7.7 + 0.4 * Math.sin(t - Math.PI / 2) + (Math.random() - 0.5) * 0.12
  ));

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    ph: Number(ph.toFixed(2)),
    temp: Number(temp.toFixed(2)),
    ts: Math.floor(Date.now() / 1000),
    simulated: true,
  });
};
