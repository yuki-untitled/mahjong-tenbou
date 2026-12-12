// アプリ（ビルド済み）の静的ファイルの配信。
// 仕様: docs/spec/room-server.md
import { createReadStream, existsSync, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';

const contentTypes: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8'
};

/** `distDir` の中のファイルを返す。見つからない画面のパスは、アプリ本体（index.html）を返す。 */
export const createStaticHandler = (
  distDir: string
): ((req: IncomingMessage, res: ServerResponse) => void) => {
  const distRoot = resolve(distDir);

  const serveFile = (
    req: IncomingMessage,
    res: ServerResponse,
    file: string
  ): void => {
    const type = contentTypes[extname(file)] ?? 'application/octet-stream';
    const noCache = file.endsWith('index.html') || file.endsWith('sw.js');
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': statSync(file).size,
      'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff'
    });
    if (req.method === 'HEAD') res.end();
    else createReadStream(file).pipe(res);
  };

  return (req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405).end();
      return;
    }
    let pathname: string;
    try {
      pathname = decodeURIComponent(
        new URL(req.url ?? '/', 'http://localhost').pathname
      );
    } catch {
      res.writeHead(400).end();
      return;
    }
    if (pathname === '/healthz') {
      res.writeHead(200, { 'Content-Type': 'text/plain' }).end('ok');
      return;
    }
    const target = normalize(join(distRoot, pathname));
    const inside = target === distRoot || target.startsWith(distRoot + sep);
    if (inside && existsSync(target) && statSync(target).isFile()) {
      serveFile(req, res, target);
      return;
    }
    // 拡張子のない道（アプリの画面）は、アプリ本体を返す。
    const index = join(distRoot, 'index.html');
    if (extname(pathname) === '' && existsSync(index)) {
      serveFile(req, res, index);
      return;
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
  };
};
