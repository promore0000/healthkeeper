/** 응답 압축. 새 패키지 없이 Node의 zlib만 쓴다. 화면 파일은 한 번만 압축해 두고 다시 쓴다(무료 서버의 CPU가 느리다) */
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';
const br = promisify(brotliCompress), gz = promisify(gzip); const TYPE = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };
const pack = (buf, enc, level) => (enc === 'br' ? br(buf, { params: { [constants.BROTLI_PARAM_QUALITY]: level, [constants.BROTLI_PARAM_SIZE_HINT]: buf.length } }) : gz(buf, { level: Math.min(9, level) }));
const pickEnc = req => { const e = req.acceptsEncodings('br', 'gzip', 'identity'); return e === 'br' || e === 'gzip' ? e : ''; };
/** 이름에 내용의 지문이 들어 있는 파일은 바뀌지 않으므로 1년, 화면의 첫 파일은 매번 새로 확인, 나머지는 하루 */
export const cacheFor = p => (/\.(html|webmanifest)$/.test(p) ? 'no-cache' : /[.-][0-9a-f]{32}\.\w+$/.test(p) ? 'public, max-age=31536000, immutable' : 'public, max-age=86400');
/** 압축해 둔 화면 파일을 준다. 글자 파일이 아니거나 압축을 받지 못하는 곳이면 express.static에 넘긴다 */
export function packedStatic(dir) {
  const root = path.resolve(dir), kept = new Map();
  return async (req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next(); const enc = pickEnc(req); if (!enc) return next();
    let p; try { p = decodeURIComponent(req.path); } catch { return next(); } if (p.includes('\0')) return next(); if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p), type = TYPE[path.extname(file).toLowerCase()]; if (!type || !file.startsWith(root + path.sep) || p.split('/').some(x => x.startsWith('.'))) return next();
    try {
      const s = await stat(file); if (!s.isFile() || s.size < 1024 || s.size > 8e6) return next(); const k = `${enc}|${file}`, ver = `${s.mtimeMs}-${s.size}`; let e = kept.get(k);
      if (e?.ver !== ver) { e = { ver, body: readFile(file).then(b => pack(b, enc, 9)) }; kept.set(k, e); e.body.catch(() => kept.delete(k)); }
      const body = await e.body; res.set({ 'content-type': type, 'content-encoding': enc, 'cache-control': cacheFor(file), etag: `W/"${Math.round(s.mtimeMs).toString(36)}-${s.size.toString(36)}"` }); res.vary('Accept-Encoding'); res.send(body);
    } catch (e) { if (res.headersSent) return res.end(); next(e?.code === 'ENOENT' || e?.code === 'ENOTDIR' ? undefined : e); }
  };
}
/** JSON 답이 크면 압축해서 보낸다. 짧은 답은 그대로 둔다 */
export function packedJson(req, res, next) {
  const plain = res.json.bind(res);
  res.json = v => {
    const text = JSON.stringify(v); const enc = text && text.length > 1400 && !res.get('content-encoding') ? pickEnc(req) : ''; if (!enc) return plain(v);
    pack(Buffer.from(text), enc, 4).then(b => { if (res.headersSent || res.destroyed) return; res.vary('Accept-Encoding'); res.set({ 'content-type': 'application/json; charset=utf-8', 'content-encoding': enc }).send(b); }).catch(() => { if (!res.headersSent) plain(v); }); return res;
  };
  next();
}
