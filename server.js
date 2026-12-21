const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const BASE_DIR = path.resolve(__dirname);

const MIME_TYPES = {
  '.html': 'text/html; charset=UTF-8',
  '.css': 'text/css; charset=UTF-8',
  '.js': 'application/javascript; charset=UTF-8',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

const PUBLIC_FILES = new Set(['/index.html']);
const PUBLIC_PREFIXES = ['/css/', '/js/'];
const PUBLIC_EXTENSIONS = new Set(['.css', '.js']);
const ALLOWED_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]']);

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=()',
  'Content-Security-Policy': "default-src 'self' 'unsafe-inline' https://fonts.googleapis.com https://fonts.gstatic.com data: blob:; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https: blob:; font-src 'self' https://fonts.gstatic.com data:; connect-src 'self' https:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none';"
};

function isAllowedHost(hostHeader) {
  if (!hostHeader) return false;
  try {
    const url = new URL(`http://${hostHeader}`);
    const port = url.port || '80';
    return ALLOWED_HOSTNAMES.has(url.hostname) && port === String(PORT);
  } catch (err) {
    return false;
  }
}

function sendText(res, statusCode, message) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(statusCode, {
    ...SECURITY_HEADERS,
    'Content-Type': 'text/plain; charset=UTF-8'
  });
  res.end(message);
}

const server = http.createServer((req, res) => {
  if (!isAllowedHost(req.headers.host)) {
    sendText(res, 403, '403 Forbidden');
    return;
  }

  const rawUrl = (req.url || '/').split('?')[0];
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(rawUrl);
  } catch (err) {
    sendText(res, 400, '400 Bad Request');
    return;
  }

  if (decodedPath.includes('\0')) {
    sendText(res, 400, '400 Bad Request');
    return;
  }

  if (decodedPath.includes('\\')) {
    sendText(res, 403, '403 Forbidden');
    return;
  }

  const segments = decodedPath.split('/').filter(Boolean);
  if (segments.some(segment => segment === '.' || segment === '..' || segment.startsWith('.'))) {
    sendText(res, 403, '403 Forbidden');
    return;
  }

  const normalizedPath = '/' + segments.join('/');
  const publicPath = normalizedPath === '/' ? '/index.html' : normalizedPath;
  const isPublicFile = PUBLIC_FILES.has(publicPath) ||
    (PUBLIC_PREFIXES.some(prefix => publicPath.startsWith(prefix)) &&
      PUBLIC_EXTENSIONS.has(path.extname(publicPath).toLowerCase()));

  if (!isPublicFile) {
    sendText(res, 404, '404 Not Found');
    return;
  }

  const filePath = path.resolve(BASE_DIR, publicPath.replace(/^\/+/, ''));
  if (filePath !== BASE_DIR && !filePath.startsWith(BASE_DIR + path.sep)) {
    sendText(res, 403, '403 Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      sendText(res, 404, '404 Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    const mime = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, {
      ...SECURITY_HEADERS,
      'Content-Type': mime
    });
    const stream = fs.createReadStream(filePath);
    stream.on('error', () => {
      sendText(res, 500, '500 Internal Server Error');
    });
    stream.pipe(res);
  });
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Maharah server is running at http://localhost:${PORT}/`);
});
