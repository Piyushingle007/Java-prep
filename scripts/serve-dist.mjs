import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const distDir = resolve(process.argv[2] || 'dist/java-interview-studio/browser');
const port = Number(process.argv[3] || process.env['PORT'] || 4173);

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
  const raw = readFileSync(candidate);
  const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');

  if (acceptsGzip && COMPRESSIBLE_EXTS.has(ext) && raw.length > 512) {
    res.writeHead(200, {
      'Content-Type': mime,
      'Content-Encoding': 'gzip',
      Vary: 'Accept-Encoding',
      'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
    });
    res.end(gzipSync(raw));
    return;
  }

  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  res.end(raw);
});

server.listen(port, '127.0.0.1', () => {
  console.log(`Static SPA server listening at http://127.0.0.1:${port} (${distDir})`);
});

for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    server.close(() => process.exit(0));
  });
}
