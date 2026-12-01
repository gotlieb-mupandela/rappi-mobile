const http = require('node:http');
const https = require('node:https');
const { getDefaultConfig } = require('expo/metro-config');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// The store API does not send CORS headers, so the browser cannot call it directly.
const upstream = (process.env.EXPO_PUBLIC_API_URL ?? '').replace(/\/$/, '');
const previousEnhance = config.server.enhanceMiddleware;

config.server.enhanceMiddleware = (middleware, server) => {
  const nextMiddleware = previousEnhance ? previousEnhance(middleware, server) : middleware;
  return (req, res, next) => {
    if (!upstream || !req.url?.startsWith('/api/')) {
      return nextMiddleware(req, res, next);
    }
    proxyStoreApi(req, res, upstream).catch(() => {
      if (res.headersSent) {
        res.destroy();
        return;
      }
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ error: "Can't load the shop" }));
    });
  };
};

function proxyStoreApi(req, res, upstream) {
  return new Promise((resolve, reject) => {
    const target = new URL(req.url, upstream);
    const transport = target.protocol === 'https:' ? https : http;
    const headers = { ...req.headers, host: target.host };
    const proxyReq = transport.request(target, { method: req.method, headers }, (proxyRes) => {
      res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
      proxyRes.pipe(res);
      proxyRes.on('end', resolve);
      proxyRes.on('error', reject);
    });
    proxyReq.on('error', reject);
    req.on('aborted', () => proxyReq.destroy());
    req.pipe(proxyReq);
  });
}

module.exports = config;
