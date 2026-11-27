import http from 'node:http';
import { Socket } from 'node:net';
import appModule from '../../dist/app.js';

const app = appModule.default || appModule;

export default async (webReq) => {
  const incomingUrl = new URL(webReq.url);
  const bodyBuffer =
    webReq.method !== 'GET' && webReq.method !== 'HEAD'
      ? Buffer.from(await webReq.arrayBuffer())
      : Buffer.alloc(0);

  return new Promise((resolve, reject) => {
    try {
      const dummySocket = new Socket();
      const req = new http.IncomingMessage(dummySocket);
      req.method = webReq.method;
      req.url = `${incomingUrl.pathname}${incomingUrl.search}`;
      req.headers = {};
      webReq.headers.forEach((val, key) => {
        req.headers[key.toLowerCase()] = val;
      });
      if (bodyBuffer.length > 0 && !req.headers['content-length']) {
        req.headers['content-length'] = String(bodyBuffer.length);
      }

      const res = new http.ServerResponse(req);
      const chunks = [];

      res.write = function (chunk, encoding, cb) {
        if (chunk) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined));
        }
        if (typeof encoding === 'function') encoding();
        else if (typeof cb === 'function') cb();
        return true;
      };

      res.end = function (chunk, encoding, cb) {
        if (chunk && typeof chunk !== 'function') {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined));
        }
        const respHeaders = new Headers();
        const rawHeaders = res.getHeaders();
        for (const [k, v] of Object.entries(rawHeaders)) {
          if (v !== undefined) {
            if (Array.isArray(v)) v.forEach((item) => respHeaders.append(k, String(item)));
            else respHeaders.set(k, String(v));
          }
        }
        resolve(
          new Response(Buffer.concat(chunks), {
            status: res.statusCode || 200,
            headers: respHeaders,
          })
        );
        if (typeof chunk === 'function') chunk();
        else if (typeof encoding === 'function') encoding();
        else if (typeof cb === 'function') cb();
        return res;
      };

      app(req, res);

      if (bodyBuffer.length > 0) {
        req.push(bodyBuffer);
      }
      req.push(null);
    } catch (err) {
      reject(err);
    }
  });
};

export const config = {
  path: ['/api/*', '/health'],
};
