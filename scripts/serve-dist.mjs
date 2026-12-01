import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const distDir = resolve(process.argv[2] || 'dist/java-interview-studio/browser');
const port = Number(process.argv[3] || process.env['PORT'] || 4173);
const hostArg = process.argv[4] || process.env['HOST'] || '127.0.0.1';
const listenHost = hostArg === 'all' ? undefined : hostArg;

const COMPRESSIBLE_EXTS = new Set(['.html', '.js', '.mjs', '.css', '.json', '.svg']);

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.ico': 'image/x-icon',
};

const indexPath = join(distDir, 'index.html');
if (!existsSync(indexPath)) {
  console.error(`Build directory missing index.html: ${distDir}`);
  process.exit(1);
}

const assetCache = new Map();

function loadCachedAsset(candidate, ext) {
  let cached = assetCache.get(candidate);
  if (!cached) {
    const raw = readFileSync(candidate);
    const gzip =
      COMPRESSIBLE_EXTS.has(ext) && raw.length > 512 ? gzipSync(raw, { level: 6 }) : null;
    cached = { raw, gzip };
    assetCache.set(candidate, cached);
  }
  return cached;
}

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  const safePath = normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
  let candidate = join(distDir, safePath === '/' ? 'index.html' : safePath);

  if (!existsSync(candidate) || statSync(candidate).isDirectory()) {
    const ext = extname(safePath);
    if (ext && ext !== '.html') {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not found');
      return;
    }
    candidate = indexPath;
  }

  const ext = extname(candidate).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';
  const { raw, gzip } = loadCachedAsset(candidate, ext);
  const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');

  if (acceptsGzip && gzip) {
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    res.end(gzip);
    return;
  }

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  res.end(raw);
});

const onListen = () => {
  console.log(`Static SPA server listening at http://${listenHost ?? 'localhost'}:${port} (${distDir})`);
};

if (listenHost) {
  server.listen(port, listenHost, onListen);
} else {
  server.listen(port, onListen);
}

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
