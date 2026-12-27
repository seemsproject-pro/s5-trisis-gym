import { PassThrough } from 'node:stream';
import http from 'node:http';

/**
 * Helper pengujian integrasi in-process untuk Express 5.
 * Menjalankan seluruh rantai middleware (CORS, security headers, express.json,
 * rate limiter, JWT/cookie auth, RBAC, route, dan error handler) tanpa membuka
 * socket TCP, sehingga dapat berjalan stabil di lingkungan sandbox / CI.
 */
export function invokeApp(app, { method = 'GET', url = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const reqSocket = new PassThrough();
    reqSocket.remoteAddress = '127.0.0.1';
    reqSocket.encrypted = false;

    const req = new http.IncomingMessage(reqSocket);
    req.method = method.toUpperCase();
    req.url = url;

    const normalizedHeaders = {};
    for (const [k, v] of Object.entries(headers)) {
      if (v !== undefined) normalizedHeaders[k.toLowerCase()] = v;
    }

    let rawBody = '';
    if (body !== undefined) {
      rawBody = typeof body === 'string' ? body : JSON.stringify(body);
      if (!normalizedHeaders['content-type']) {
        normalizedHeaders['content-type'] = 'application/json';
      }
      normalizedHeaders['content-length'] = String(Buffer.byteLength(rawBody));
    }
    req.headers = normalizedHeaders;

    const resSocket = new PassThrough();
    const chunks = [];
    resSocket.on('data', (chunk) => chunks.push(Buffer.from(chunk)));

    const res = new http.ServerResponse(req);
    res.assignSocket(resSocket);

    const origEnd = res.end.bind(res);
    res.end = (...args) => {
      const result = origEnd(...args);
      resSocket.end();
      return result;
    };

    res.on('finish', () => {
      const fullRaw = Buffer.concat(chunks).toString('utf8');
      const sepIdx = fullRaw.indexOf('\r\n\r\n');
      const bodyStr = sepIdx !== -1 ? fullRaw.slice(sepIdx + 4) : '';

      // Decode chunked transfer encoding jika Express mengirim chunked response
      let decodedBody = bodyStr;
      if (String(res.getHeader('transfer-encoding') || '').toLowerCase() === 'chunked') {
        decodedBody = decodeChunked(bodyStr);
      }

      let json = null;
      try {
        json = decodedBody ? JSON.parse(decodedBody) : null;
      } catch {
        json = null;
      }

      const setCookieRaw = res.getHeader('set-cookie');
      const setCookieList = Array.isArray(setCookieRaw)
        ? setCookieRaw
        : setCookieRaw
        ? [String(setCookieRaw)]
        : [];

      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        setCookie: setCookieList.join('; '),
        text: decodedBody,
        json
      });
    });

    res.on('error', reject);

    app(req, res);

    if (rawBody) {
      req.push(Buffer.from(rawBody, 'utf8'));
    }
    req.push(null);
  });
}

function decodeChunked(str) {
  let out = '';
  let idx = 0;
  while (idx < str.length) {
    const lineEnd = str.indexOf('\r\n', idx);
    if (lineEnd === -1) break;
    const sizeHex = str.slice(idx, lineEnd).trim();
    const size = parseInt(sizeHex, 16);
    if (!Number.isFinite(size) || size === 0) break;
    const dataStart = lineEnd + 2;
    out += str.slice(dataStart, dataStart + size);
    idx = dataStart + size + 2;
  }
  return out;
}

export function extractSessionCookie(res) {
  const raw = String(res.setCookie || '');
  const regex = /(trisis_(?:admin_|member_)?session)=([^;,\s]+)/g;
  const pairs = [];
  let m;
  while ((m = regex.exec(raw)) !== null) {
    if (m[2]) {
      pairs.push(`${m[1]}=${m[2]}`);
    }
  }
  return pairs.join('; ');
}
