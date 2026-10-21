// GET /api/health — liveness for the Vercel deployment.
module.exports = (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.status(200).json({ ok: true, service: 'aqua-sim', uptime: process.uptime() });
};
