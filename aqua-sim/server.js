// aqua-sim — virtual sensor service.
// Generates plausible in-range pond readings on a random walk so the
// Aquavolt gateway has a fallback when the real hardware faults
// (DS18B20 -127, out-of-range pH, etc). NOT a real sensor — values are
// tagged 'virtual_sensor' downstream and marked low_confidence.
const http = require('http');

const PORT = process.env.PORT || 3003;

// Random-walk state — plausible pond conditions.
const state = {
  ph: 7.6 + (Math.random() - 0.5) * 0.4,
  temp: 27 + (Math.random() - 0.5) * 1.5,
};

const CLAMP = { ph: [6.8, 8.7], temp: [24.0, 30.0] };

function step() {
  // Gentle drift + pull toward mid-range so the walk doesn't hug the rails.
  state.temp += (Math.random() - 0.5) * 0.3 + (27 - state.temp) * 0.05;
  state.ph += (Math.random() - 0.5) * 0.08 + (7.6 - state.ph) * 0.05;
  state.temp = Math.min(CLAMP.temp[1], Math.max(CLAMP.temp[0], state.temp));
  state.ph = Math.min(CLAMP.ph[1], Math.max(CLAMP.ph[0], state.ph));
  return {
    ph: Number(state.ph.toFixed(2)),
    temp: Number(state.temp.toFixed(2)),
    ts: Math.floor(Date.now() / 1000),
    simulated: true,
  };
}

const server = http.createServer((req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');

  if (req.url === '/health') {
    res.end(JSON.stringify({ ok: true, uptime: process.uptime() }));
    return;
  }
  if (req.url === '/api/reading') {
    const r = step();
    console.log(`[sim] serving { ph:${r.ph} temp:${r.temp}°C }`);
    res.end(JSON.stringify(r));
    return;
  }
  res.writeHead(404);
  res.end(JSON.stringify({ error: 'not found' }));
});

server.listen(PORT, () => console.log(`aqua-sim on :${PORT}`));
