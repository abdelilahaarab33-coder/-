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

function sendText(res, statusCode, message) {
  if (res.headersSent) {
    res.destroy();
    return;
  }
  res.writeHead(statusCode, {
    'Content-Type': 'text/plain; charset=UTF-8',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(message);
}

const server = http.createServer((req, res) => {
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

  if (decodedPath === '/') decodedPath = '/index.html';

  const normalizedRel = decodedPath.replace(/^[/\\]+/, '');
  const filePath = path.resolve(BASE_DIR, normalizedRel);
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
      'Content-Type': mime,
      'X-Content-Type-Options': 'nosniff'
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
