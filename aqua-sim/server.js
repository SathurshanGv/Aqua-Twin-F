// aqua-sim — virtual sensor service.
// Generates plausible in-range pond readings on a random walk so the
// Aquavolt gateway has a fallback when the real hardware faults
// (DS18B20 -127, out-of-range pH, etc). NOT a real sensor — values are
// tagged 'virtual_sensor' downstream and marked low_confidence.
const http = require('http');

const PORT = process.env.PORT || 3003;

// Random-walk state — plausible pond conditions, clamped to bands inside
// tropical-species comfort ranges (vannamei temp [28,32], pH [7.5,8.5])
// so fallback readings classify Healthy on the dashboard.
const state = {
  ph: 8.0 + (Math.random() - 0.5) * 0.2,
  temp: 29.5 + (Math.random() - 0.5) * 0.6,
};

const CLAMP = { ph: [7.6, 8.4], temp: [28.2, 30.8] };

// Sri Lanka local hour — diurnal cycles drive the trend so history graphs
// show realistic day/night waves rather than a flat line.
function localHour() {
  return (Date.now() / 3600000 + 5.5) % 24;
}

// Diurnal targets: water temp peaks ~14:00, pH peaks ~15:00 (daytime
// photosynthesis raises pH, night respiration lowers it).
function diurnalTarget() {
  const h = localHour();
  return {
    temp: 29.5 + 0.9 * Math.sin(((h - 14) / 24) * 2 * Math.PI),
    ph: 8.0 + 0.2 * Math.sin(((h - 15) / 24) * 2 * Math.PI),
  };
}

function step() {
  // Random walk pulled toward the moving diurnal target — short-term noise
  // keeps wiggles, the cycle gives the graphs real up/down structure.
  const target = diurnalTarget();
  state.temp += (Math.random() - 0.5) * 0.35 + (target.temp - state.temp) * 0.10;
  state.ph += (Math.random() - 0.5) * 0.06 + (target.ph - state.ph) * 0.10;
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
