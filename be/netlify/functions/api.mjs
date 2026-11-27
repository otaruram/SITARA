import http from 'node:http';
import { Socket } from 'node:net';
import appModule from '../../dist/app.js';

const app = appModule.default || appModule;

function buildCorsHeaders(origin) {
  return {
    'Access-Control-Allow-Origin': origin || '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
    'Access-Control-Allow-Credentials': 'true',
  };
}

export default async (webReq) => {
  const origin = webReq.headers.get('origin') || '*';
  const corsHeaders = buildCorsHeaders(origin);

  // Tangani preflight OPTIONS secara instan (wajib body null untuk status 204!)
  if (webReq.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: corsHeaders,
    });
  }

  try {
    const incomingUrl = new URL(webReq.url);
    const bodyBuffer =
      webReq.method !== 'GET' && webReq.method !== 'HEAD'
        ? Buffer.from(await webReq.arrayBuffer())
        : Buffer.alloc(0);

    return await new Promise((resolve, reject) => {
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
            chunks.push(
              Buffer.isBuffer(chunk)
                ? chunk
                : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined)
            );
          }
          if (typeof encoding === 'function') encoding();
          else if (typeof cb === 'function') cb();
          return true;
        };

        res.end = function (chunk, encoding, cb) {
          if (chunk && typeof chunk !== 'function') {
            chunks.push(
              Buffer.isBuffer(chunk)
                ? chunk
                : Buffer.from(chunk, typeof encoding === 'string' ? encoding : undefined)
            );
          }

          const statusCode = res.statusCode || 200;
          const respHeaders = new Headers(corsHeaders);
          const rawHeaders = res.getHeaders();
          for (const [k, v] of Object.entries(rawHeaders)) {
            if (v !== undefined) {
              if (Array.isArray(v)) {
                respHeaders.delete(k);
                v.forEach((item) => respHeaders.append(k, String(item)));
              } else {
                respHeaders.set(k, String(v));
              }
            }
          }

          // Status 204 / 205 / 304 wajib menggunakan body null sesuai spesifikasi Fetch API
          const isNullBodyStatus = statusCode === 204 || statusCode === 205 || statusCode === 304;
          resolve(
            new Response(isNullBodyStatus ? null : Buffer.concat(chunks), {
              status: statusCode,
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
      } catch (innerErr) {
        reject(innerErr);
      }
    });
  } catch (err) {
    console.error('[Netlify Function Error]:', err);
    return new Response(
      JSON.stringify({ message: 'Serverless function error', detail: err?.message || String(err) }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          'Content-Type': 'application/json',
        },
      }
    );
  }
};

export const config = {
  path: ['/api/*', '/health'],
};
