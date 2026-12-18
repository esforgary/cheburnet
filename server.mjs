import http from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicFiles = new Set(['index.html', 'ds.css', 'ds.js', 'ut.html', 'ut.js', 'games.html', 'ruscraft.html', 'ruscraft.css', 'ruscraft.js', 'freemoney.html', 'freemoney.css', 'freemoney.js', 'freemoney-state.js', 'market.html', 'market.css', 'market.js', 'market-products.js', 'gpt.html', 'gpt.css', 'neuro-chat.js', 'error488.html', 'error488.css', 'error488.js', 'anus.html', 'anus.css', 'anus.js', 'holly.html', 'holly.css', 'holly.js', 'tt.css', 'tt.js', 'pc.html', 'pc.css', 'pc.js', 'pms.html', 'pms.css', 'pms.js']);
const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.zip': 'application/zip',
};
publicFiles.add('site-loading.css');
publicFiles.add('site-loading.js');

const server = http.createServer(async (request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }

  let file;
  try {
    file = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname).slice(1) || 'index.html';
  } catch {
    response.writeHead(400).end();
    return;
  }

  try {
    let data;
    let contentType;
    if (file === 'ut-videos.js') {
      // Обновляем список при каждом открытии UT, включая новые файлы в папке.
      const entries = await readdir(path.join(root, 'assets', 'UT-videos'), { withFileTypes: true });
      const videos = entries.filter((entry) => entry.isFile() && /\.(png|jpe?g|webp|avif)$/i.test(entry.name))
        .map((entry) => entry.name).sort((a, b) => a.localeCompare(b, 'ru'));
      data = Buffer.from(`window.UT_VIDEOS = ${JSON.stringify(videos)};\n`);
      contentType = contentTypes['.js'];
    } else {
      const segments = file.split('/');
      const isAsset = segments[0] === 'assets' && segments.length > 1;
      if ((!publicFiles.has(file) && !isAsset) || file.includes('\\') || file.includes('\0') || segments.some((segment) => segment.startsWith('.'))) {
        response.writeHead(404).end();
        return;
      }
      contentType = contentTypes[path.extname(file).toLowerCase()];
      if (!contentType) {
        response.writeHead(404).end();
        return;
      }
      data = await readFile(path.join(root, ...segments));
    }
    response.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': data.length,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    });
    response.end(request.method === 'HEAD' ? undefined : data);
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' || error.code === 'EISDIR' ? 404 : 500).end();
  }
});

server.listen(5500, '127.0.0.1', () => console.log('Preview: http://127.0.0.1:5500/'));
