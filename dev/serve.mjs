// dev/serve.mjs: a static server that answers like GitHub Pages, for testing addresses locally.
// A path that names no file gets 404.html with status 404 (which sends the app ?route=). Usage: node dev/serve.mjs [port]
import { createServer } from 'http';
import { readFile, stat } from 'fs/promises';
import { dirname, join, extname, normalize } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2]) || 5182;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.md': 'text/plain; charset=utf-8' };

async function file(p) { try { const s = await stat(p); if (s.isDirectory()) return file(join(p, 'index.html')); return p; } catch { return null; } }

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const rel = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  if (url.pathname !== '/' && !url.pathname.endsWith('/') && (await stat(join(root, rel)).then((s) => s.isDirectory(), () => false)) && !(await file(join(root, rel + '.html')))) {
    res.writeHead(301, { Location: url.pathname + '/' + url.search }); res.end(); return;
  }
  const hit = (await file(join(root, rel))) || (rel.endsWith('/') ? null : await file(join(root, rel + '.html')));
  const path = hit || join(root, '404.html'), status = hit ? 200 : 404;
  try {
    const body = await readFile(path);
    res.writeHead(status, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, '127.0.0.1', () => console.log(`serving ${root} like GitHub Pages on http://127.0.0.1:${port}/`));
