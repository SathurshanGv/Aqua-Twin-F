// aqua-twin-web — static Expo web export + private-network proxy.
// Browsers only ever hit THIS service; API + socket + gateway calls are
// forwarded over Railway's private network so the canvas shows real edges:
//   /api/v1/*      → aqua-twin-be   (REST)
//   /socket.io/*   → aqua-twin-be   (websocket upgrade)
//   /gateway/*     → aquavolt-backend (validation stats)
const http = require('http');
const httpProxy = require('http-proxy');
const serveHandler = require('serve-handler');

const BE = `http://${process.env.BACKEND_SERVICE || 'aqua-twin-be.railway.internal'}:8080`;
const GW = `http://${process.env.GATEWAY_SERVICE || 'aquavolt-backend.railway.internal'}:8080`;
const PORT = process.env.PORT || 3000;

const proxy = httpProxy.createProxyServer({ changeOrigin: true, ws: true });

proxy.on('error', (err, _req, res) => {
  console.error('[proxy]', err.message);
  if (res && res.writeHead) {
    res.writeHead(502);
    res.end('upstream unavailable');
  }
});

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/gateway/')) {
    req.url = req.url.replace('/gateway', '');
    console.log(`[web → aquavolt] ${req.method} ${req.url}`);
    return proxy.web(req, res, { target: GW });
  }
  if (req.url.startsWith('/api/') || req.url.startsWith('/socket.io/')) {
    console.log(`[web → aqua-twin-be] ${req.method} ${req.url}`);
    return proxy.web(req, res, { target: BE });
  }
  serveHandler(req, res, { public: 'public', rewrites: [{ source: '**', destination: '/index.html' }] });
});

// Socket.IO websocket upgrades → aqua-twin-be
server.on('upgrade', (req, socket, head) => {
  proxy.ws(req, socket, head, { target: BE });
});

server.listen(PORT, () => console.log(`aqua-twin-web on :${PORT} → ${BE} / ${GW}`));
