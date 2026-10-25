// Vercel serverless function — GET /api/reading
// Returns a plausible in-range pond reading. Stateless (serverless) —
// value = time-of-day sinusoidal + noise, always inside the validator
// ranges (temp 24–30°C, pH 6.8–8.7). Downstream tag: virtual_sensor.
module.exports = (_req, res) => {
  const t = ((Date.now() / 1000) % 86400) / 86400 * 2 * Math.PI;

  const temp = Math.min(30.8, Math.max(28.2,
    29.5 + 0.7 * Math.sin(t - Math.PI / 2) + (Math.random() - 0.5) * 0.4
  ));
  const ph = Math.min(8.4, Math.max(7.6,
    8.0 + 0.2 * Math.sin(t - Math.PI / 2) + (Math.random() - 0.5) * 0.08
  ));

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({
    ph: Number(ph.toFixed(2)),
    temp: Number(temp.toFixed(2)),
    ts: Math.floor(Date.now() / 1000),
    simulated: true,
  });
};
