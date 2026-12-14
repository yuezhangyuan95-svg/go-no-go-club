#!/usr/bin/env node
'use strict';
/*
 * deald 0.3.0 — GO/NO-GO Club offline demo CLI.
 * Zero dependencies. Node 18+.
 *
 * Commands:
 *   deald verify <dir|zip|url>
 *   deald pull <slug> [--from <zip|dir|url>] [--out <dir>] [--version N] [--force]
 *   deald check <dir> --verdict <verdict.json> [--json]
 *   deald submit <dir> --verdict <verdict.json> [--json]
 *   deald list
 *   deald whoami
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const VERSION = '0.3.0';
const CLI_ROOT = path.resolve(__dirname, '..', '..');
const DEALS_DIR = path.join(os.homedir(), 'deals');
// Remote registry (GitHub raw). Override with DEALD_REGISTRY or pass --from <url>.
const DEFAULT_REGISTRY = process.env.DEALD_REGISTRY || 'https://raw.githubusercontent.com/yuezhangyuan95-svg/go-no-go-club/main/registry.json';
const ALLOWED_TYPES = new Set(['historical', 'synthetic', 'licensed']);

// Demo public key for key_id "club-demo-2026" (the private key never ships with the CLI).
const PUBLIC_KEYS = {
  'club-demo-2026': '-----BEGIN PUBLIC KEY-----\n' +
    'MCowBQYDK2VwAyEAiADkjLsePvb1WNzbox6h4erOH80qsfbHnQply9CmQTc=\n' +
    '-----END PUBLIC KEY-----\n',
};

/* ------------------------------------------------------------------ utils */
const sha256 = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const shortHash = (h) => (h ? h.slice(0, 8) + '…' + h.slice(-4) : 'n/a');
const tilde = (p) => {
  const home = os.homedir();
  const rel = path.relative(home, p);
  return rel && !rel.startsWith('..') && !path.isAbsolute(rel) ? '~/' + rel.split(path.sep).join('/') : p;
};
const toPosix = (p) => p.split(path.sep).join('/');

function canonicalize(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalize).join(',') + ']';
  if (value && typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonicalize(value[k])).join(',') + '}';
  }
  return JSON.stringify(value);
}

class CliError extends Error {}

/* ------------------------------------------------------------- remote io */
const isUrl = (s) => /^https?:\/\//i.test(String(s || ''));

async function fetchBuffer(url) {
  let res;
  try {
    res = await fetch(url, { redirect: 'follow', headers: { 'user-agent': 'deald/' + VERSION } });
  } catch (e) {
    throw new CliError(`Could not reach ${url}: ${e && e.message || e}\n  If this network needs a proxy, set HTTPS_PROXY (Node 24+: also NODE_USE_ENV_PROXY=1).`);
  }
  if (!res.ok) throw new CliError(`Download failed (HTTP ${res.status}) for ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

async function resolveRegistry(slug, version) {
  const buf = await fetchBuffer(DEFAULT_REGISTRY);
  let reg;
  try { reg = JSON.parse(buf.toString('utf8')); } catch (e) { throw new CliError('Registry is not valid JSON: ' + DEFAULT_REGISTRY); }
  const list = (reg.packages || []).filter((p) => p.slug === slug && (!version || p.version === version));
  if (!list.length) throw new CliError(`Package "${slug}"${version ? ' v' + version : ''} is not listed in the registry.`);
  list.sort((a, b) => b.version - a.version);
  return list[0];
}

/* ------------------------------------------------------------- zip reader */
const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c;
  }
  return t;
})();
function crc32(buf) {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

// Minimal ZIP reader: stored (0) and deflate (8). Returns [{name, data, isSymlink}].
function readZip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new CliError('Not a zip archive (end of central directory not found).');
  const count = buf.readUInt16LE(eocd + 10);
  let off = buf.readUInt32LE(eocd + 16);
  const entries = [];
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(off) !== 0x02014b50) throw new CliError('Corrupt zip central directory.');
    const madeBy = buf.readUInt16LE(off + 4);
    const method = buf.readUInt16LE(off + 10);
    const crc = buf.readUInt32LE(off + 16);
    const compSize = buf.readUInt32LE(off + 20);
    const size = buf.readUInt32LE(off + 24);
    const nameLen = buf.readUInt16LE(off + 28);
    const extraLen = buf.readUInt16LE(off + 30);
    const commentLen = buf.readUInt16LE(off + 32);
    const extAttr = buf.readUInt32LE(off + 38);
    const localOff = buf.readUInt32LE(off + 42);
    const name = buf.slice(off + 46, off + 46 + nameLen).toString('utf8');
    off += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if (buf.readUInt32LE(localOff) !== 0x04034b50) throw new CliError('Corrupt zip local header for ' + name);
    const lNameLen = buf.readUInt16LE(localOff + 26);
    const lExtraLen = buf.readUInt16LE(localOff + 28);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    const raw = buf.slice(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) data = zlib.inflateRawSync(raw);
    else throw new CliError(`Unsupported zip compression method ${method} for ${name}`);
    if (data.length !== size || crc32(data) !== crc) throw new CliError('Zip integrity check failed for ' + name);
    const unixMode = (extAttr >>> 16) & 0o170000;
    entries.push({ name, data, isSymlink: madeBy === 3 && unixMode === 0o120000 });
  }
  return entries;
}

function safeRel(name) {
  const n = name.replace(/\\/g, '/');
  if (n.startsWith('/') || /^[a-zA-Z]:/.test(n) || n.split('/').some((s) => s === '..')) {
    throw new CliError('Unsafe path in package: ' + name);
  }
  return n.replace(/^\.\//, '');
}

// Returns Map(relPath -> Buffer) with the top-level folder stripped.
function zipToMap(buf) {
  const entries = readZip(buf);
  const files = entries.filter((e) => !e.isSymlink);
  if (files.length !== entries.length) throw new CliError('Package contains a symbolic link; refused.');
  const manifestEntry = files.find((e) => safeRel(e.name) === 'manifest.json') ||
    files.find((e) => safeRel(e.name).split('/').length === 2 && safeRel(e.name).endsWith('/manifest.json'));
  if (!manifestEntry) throw new CliError('No manifest.json found in the package.');
  const mp = safeRel(manifestEntry.name);
  const prefix = mp === 'manifest.json' ? '' : mp.slice(0, -'manifest.json'.length);
  const map = new Map();
  for (const e of files) {
    const rel = safeRel(e.name);
    if (!rel.startsWith(prefix)) throw new CliError('Package has files outside its root folder: ' + e.name);
    const inner = rel.slice(prefix.length);
    if (!inner) continue;
    map.set(inner, e.data);
  }
  return map;
}

function dirToMap(dir) {
  const map = new Map();
  (function walk(d, rel) {
    for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
      const abs = path.join(d, ent.name);
      const r = rel ? rel + '/' + ent.name : ent.name;
      if (ent.isSymbolicLink()) throw new CliError('Symbolic link in package: ' + r);
      if (ent.isDirectory()) walk(abs, r);
      else if (ent.isFile()) map.set(r, fs.readFileSync(abs));
    }
  })(dir, '');
  return map;
}

/* --------------------------------------------------------- package verify */
function verifyPackage(map, opts = {}) {
  const errors = [];
  const info = { errors, ok: false };
  const mBuf = map.get('manifest.json');
  if (!mBuf) { errors.push('manifest.json is missing'); return info; }
  let manifest;
  try { manifest = JSON.parse(mBuf.toString('utf8')); }
  catch (e) { errors.push('manifest.json is not valid JSON: ' + e.message); return info; }
  info.manifest = manifest;
  const c = manifest.case || {};
  const p = manifest.package || {};
  const t = manifest.task || {};
  const d = c.desensitization || {};

  if (manifest.schema_version !== '1.0') errors.push('manifest.schema_version must be "1.0"');
  if (!c.slug) errors.push('case.slug is missing');
  if (!ALLOWED_TYPES.has(c.type)) errors.push('case.type must be historical, synthetic or licensed');
  if (c.solicitation !== 'none') errors.push('case.solicitation must be "none"');
  if (!c.as_of) errors.push('case.as_of is missing');
  if (!d.level || !['L1', 'L2', 'L3'].includes(d.level)) errors.push('case.desensitization.level must be L1, L2 or L3');
  if (!d.audit_id) errors.push('case.desensitization.audit_id is required');
  if (!Number.isInteger(p.version) || p.version < 1) errors.push('package.version must be a positive integer');
  if (t.min_evidence_citations == null) errors.push('task.min_evidence_citations is missing');

  // signature
  const sig = manifest.signature;
  if (!sig || sig.alg !== 'ed25519' || !sig.value) {
    errors.push('manifest.signature is missing or not ed25519');
  } else if (!PUBLIC_KEYS[sig.key_id]) {
    errors.push(`unknown signing key: ${sig.key_id}`);
  } else {
    try {
      const unsigned = Object.assign({}, manifest);
      delete unsigned.signature;
      const ok = crypto.verify(null, Buffer.from(canonicalize(unsigned), 'utf8'), crypto.createPublicKey(PUBLIC_KEYS[sig.key_id]), Buffer.from(sig.value, 'base64'));
      if (!ok) errors.push('signature verification failed');
      info.signatureOk = ok;
    } catch (e) { errors.push('signature verification error: ' + e.message); }
  }

  // files: hashes, sizes, missing, unlisted
  const listed = new Set();
  if (!Array.isArray(manifest.files) || manifest.files.length === 0) {
    errors.push('manifest.files must be a non-empty array');
  } else {
    for (const f of manifest.files) {
      listed.add(f.path);
      const buf = map.get(f.path);
      if (!buf) { errors.push('missing file: ' + f.path); continue; }
      if (buf.length !== f.size) errors.push(`size mismatch: ${f.path}`);
      if (sha256(buf) !== f.sha256) errors.push(`sha256 mismatch: ${f.path}`);
    }
  }
  // Working copies may also hold CLI state and the agent's own output; those are not package files.
  const isRuntimeFile = (k) => k === 'verdict.json' || k.startsWith('.deald.');
  for (const key of map.keys()) {
    if (key !== 'manifest.json' && !isRuntimeFile(key) && !listed.has(key)) errors.push('file not listed in manifest: ' + key);
  }

  // desensitization plan must ship and agree with the manifest
  const planMd = map.get(d.plan || 'DESENSITIZATION.md');
  const specBuf = map.get(d.spec || 'desensitization.json');
  if (!planMd) errors.push('DESENSITIZATION.md is missing');
  if (!specBuf) errors.push('desensitization.json is missing');
  if (specBuf) {
    try {
      const spec = JSON.parse(specBuf.toString('utf8'));
      if (spec.audit_id !== d.audit_id) errors.push('desensitization.json audit_id does not match manifest');
      if (spec.case_type !== c.type) errors.push('desensitization.json case_type does not match manifest');
      if (spec.level !== d.level) errors.push('desensitization.json level does not match manifest');
    } catch (e) { errors.push('desensitization.json is not valid JSON'); }
  }

  info.filesCount = [...map.keys()].filter((k) => !(k === 'verdict.json' || k.startsWith('.deald.'))).length;
  info.case = c;
  info.pkg = p;
  info.task = t;
  info.zipSha256 = opts.zipSha256 || null;
  info.manifestSha256 = sha256(mBuf);
  info.ok = errors.length === 0;
  return info;
}

async function loadSource(src) {
  if (isUrl(src)) {
    const buf = await fetchBuffer(src);
    if (!(buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50)) throw new CliError('Remote URL did not return a zip package: ' + src);
    return { kind: 'url', path: src, map: zipToMap(buf), buf };
  }
  const abs = path.resolve(src);
  if (!fs.existsSync(abs)) throw new CliError('Path not found: ' + src);
  const stat = fs.statSync(abs);
  if (stat.isDirectory()) {
    return { kind: 'dir', path: abs, map: dirToMap(abs), buf: null };
  }
  const buf = fs.readFileSync(abs);
  const isZip = abs.toLowerCase().endsWith('.zip') || (buf.length > 4 && buf.readUInt32LE(0) === 0x04034b50);
  if (!isZip) throw new CliError('Expected a directory or a .zip package: ' + src);
  return { kind: 'zip', path: abs, map: zipToMap(buf), buf };
}

function printVerify(info, label) {
  const c = info.case || {}, p = info.pkg || {};
  console.log(`deald verify  ${label}`);
  console.log(`  signature     ${info.signatureOk ? 'ok' : 'FAILED'} · ed25519 · key ${info.manifest.signature ? info.manifest.signature.key_id : 'n/a'}`);
  console.log(`  case          ${c.slug} · v${p.version} · ${c.type} · solicitation ${c.solicitation}`);
  console.log(`  desens.       ${c.desensitization && c.desensitization.audit_id} · ${c.desensitization && c.desensitization.level} · plan + spec ok`);
  console.log(`  files         ${info.filesCount} · ${info.errors.some((e) => /file|hash|size|missing/i.test(e)) ? 'MISMATCH' : 'all hashes match'}`);
  if (info.zipSha256) console.log(`  sha256        ${shortHash(info.zipSha256)} · ${info.zipSha256}`);
  console.log(`  manifest      ${shortHash(info.manifestSha256)}`);
}

/* -------------------------------------------------------- package finding */
function findLocalPackage(slug, version) {
  const dirs = [process.cwd(), CLI_ROOT, path.join(process.cwd(), 'download'), path.join(process.cwd(), 'case-package'),
    path.join(CLI_ROOT, 'download'), path.join(CLI_ROOT, 'case-package')];
  const found = [];
  const seen = new Set();
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    let ents = [];
    try { ents = fs.readdirSync(d); } catch (e) { continue; }
    for (const name of ents) {
      const m = name.match(new RegExp('^' + slug.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '-v(\\d+)(?:\\.zip)?$'));
      if (!m) continue;
      const v = Number(m[1]);
      if (version && v !== version) continue;
      const abs = path.join(d, name);
      if (seen.has(abs)) continue;
      seen.add(abs);
      found.push({ abs, version: v, isZip: name.endsWith('.zip') });
    }
  }
  found.sort((a, b) => b.version - a.version || (b.isZip - a.isZip));
  return found[0] || null;
}

/* ------------------------------------------------------------- commands */
async function cmdVerify(args) {
  const target = args[0];
  if (!target) throw new CliError('Usage: deald verify <dir|zip|url>');
  const src = await loadSource(target);
  const info = verifyPackage(src.map, { zipSha256: src.buf ? sha256(src.buf) : null });
  printVerify(info, src.kind === 'url' ? src.path : path.basename(src.path));
  if (!info.ok) {
    console.error('\nFAILED:');
    for (const e of info.errors) console.error('  - ' + e);
    return 1;
  }
  console.log('  status        ok');
  return 0;
}

async function cmdPull(args) {
  const opts = parseOpts(args, { from: 'value', out: 'value', version: 'value', force: 'flag' });
  const slug = opts._[0];
  if (!slug) throw new CliError('Usage: deald pull <slug> [--from <zip|dir|url>] [--out <dir>] [--version N] [--force]');
  const version = opts.version ? Number(opts.version) : null;
  let sourcePath = opts.from;
  let remote = null;
  if (!sourcePath) {
    const hit = findLocalPackage(slug, version);
    if (hit) sourcePath = hit.abs;
    else {
      remote = await resolveRegistry(slug, version);
      sourcePath = remote.url;
    }
  }
  const src = await loadSource(sourcePath);
  if (src.kind === 'url' && remote && remote.sha256) {
    const got = sha256(src.buf);
    if (got !== remote.sha256) throw new CliError(`Registry sha256 mismatch for ${slug}: expected ${remote.sha256}, got ${got}`);
  }
  const info = verifyPackage(src.map, { zipSha256: src.buf ? sha256(src.buf) : null });
  if (!info.ok) {
    printVerify(info, path.basename(src.path));
    console.error('\nRefused to unpack: package verification failed.');
    for (const e of info.errors) console.error('  - ' + e);
    return 1;
  }
  if (info.case.slug !== slug) throw new CliError(`Package is for "${info.case.slug}", not "${slug}".`);
  if (version && info.pkg.version !== version) throw new CliError(`Package version is v${info.pkg.version}, not v${version}.`);

  const outDir = path.resolve(opts.out || DEALS_DIR);
  const target = path.join(outDir, slug);
  if (fs.existsSync(target)) {
    const nonEmpty = fs.readdirSync(target).length > 0;
    if (nonEmpty) {
      let same = false;
      try {
        const ev = verifyPackage(dirToMap(target), { zipSha256: null });
        same = ev.ok && ev.manifestSha256 === info.manifestSha256;
      } catch (e) { same = false; }
      if (same && !opts.force) {
        console.log(`deald pull  ${slug}`);
        console.log(`  already up to date · v${info.pkg.version} · ${info.case.type} · ${info.filesCount} files`);
        console.log(`  unpacked      ${tilde(target)}`);
        return 0;
      }
      if (!opts.force) throw new CliError(`Target already exists with different content: ${target}\n  Pass --force to replace it.`);
      fs.rmSync(target, { recursive: true, force: true });
    }
  }
  for (const [rel, data] of src.map) {
    const dest = path.join(target, ...rel.split('/'));
    if (!dest.startsWith(target + path.sep)) throw new CliError('Unsafe path in package: ' + rel);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, data);
  }
  const lock = {
    slug: info.case.slug,
    name: info.case.name,
    version: info.pkg.version,
    case_type: info.case.type,
    solicitation: info.case.solicitation,
    audit_id: info.case.desensitization.audit_id,
    desensitization_level: info.case.desensitization.level,
    package_sha256: info.zipSha256,
    manifest_sha256: info.manifestSha256,
    signature: { alg: 'ed25519', key_id: info.manifest.signature.key_id },
    files: info.filesCount,
    source: isUrl(sourcePath) ? sourcePath : tilde(path.resolve(sourcePath)),
    pulled_at: new Date().toISOString(),
  };
  fs.writeFileSync(path.join(target, '.deald.lock.json'), JSON.stringify(lock, null, 2) + '\n');

  console.log(`deald pull  ${slug}`);
  if (remote) console.log(`  source        registry · ${remote.url}`);
  else if (src.kind === 'url') console.log(`  source        ${src.path}`);
  console.log(`  signature     ok · ed25519 · key ${lock.signature.key_id}`);
  console.log(`  case          ${info.case.slug} · v${info.pkg.version} · ${info.case.type}`);
  console.log(`  files         ${info.filesCount} · all hashes match`);
  if (info.zipSha256) console.log(`  sha256        ${shortHash(info.zipSha256)} · content-addressed`);
  console.log(`  unpacked      ${tilde(target)}`);
  return 0;
}

function resolveCaseDir(arg) {
  if (!arg) throw new CliError('Missing case directory or slug.');
  const direct = path.resolve(arg);
  if (fs.existsSync(direct) && fs.statSync(direct).isDirectory()) return direct;
  const viaSlug = path.join(DEALS_DIR, arg);
  if (fs.existsSync(viaSlug)) return viaSlug;
  throw new CliError(`Case directory not found: ${arg}\n  Pull it first: deald pull ${arg}`);
}

/* ------------------------------------------------------------ validation */
function validateSchema(value, schema, root, ptr, errors) {
  if (errors.length >= 25) return;
  if (schema.$ref) {
    const parts = schema.$ref.replace(/^#\//, '').split('/');
    let s = root;
    for (const p of parts) s = s && s[p];
    if (!s) { errors.push(`${ptr}: unresolved schema ref ${schema.$ref}`); return; }
    return validateSchema(value, s, root, ptr, errors);
  }
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
  if (schema.type) {
    const t = typeOf(value);
    const ok = schema.type === 'integer' ? (t === 'number' && Number.isInteger(value)) : t === schema.type;
    if (!ok) { errors.push(`${ptr}: expected ${schema.type}, got ${t}`); return; }
  }
  if (schema.const !== undefined && value !== schema.const) errors.push(`${ptr}: must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${ptr}: must be one of ${schema.enum.join(', ')}`);
  if (typeof value === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) errors.push(`${ptr}: shorter than ${schema.minLength}`);
    if (schema.maxLength != null && value.length > schema.maxLength) errors.push(`${ptr}: longer than ${schema.maxLength}`);
    if (schema.format === 'date-time' && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value)) errors.push(`${ptr}: must be an ISO date-time`);
  }
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) errors.push(`${ptr}: below minimum ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errors.push(`${ptr}: above maximum ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) errors.push(`${ptr}: needs at least ${schema.minItems} item(s)`);
    if (schema.items) value.forEach((v, i) => validateSchema(v, schema.items, root, `${ptr}[${i}]`, errors));
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const req of schema.required || []) {
      if (!(req in value)) errors.push(`${ptr}: missing required property "${req}"`);
    }
    const props = schema.properties || {};
    for (const k of Object.keys(value)) {
      if (props[k]) validateSchema(value[k], props[k], root, `${ptr}.${k}`, errors);
      else if (schema.additionalProperties === false) errors.push(`${ptr}: unexpected property "${k}"`);
    }
  }
}

/* ------------------------------------------------------ evidence checking */
const normWs = (s) => s.replace(/\s+/g, ' ').trim();
const tokens = (s) => (s.toLowerCase().match(/[a-z0-9%]+/g) || []);

function checkEvidence(dir, manifest, ev) {
  const listed = new Set(manifest.files.map((f) => f.path));
  const quote = String(ev.quote || '');
  const res = { file: ev.file, quote, locator: ev.locator || null, status: 'unverified', overlap: 0 };
  if (!listed.has(ev.file)) { res.status = 'invalid_file'; res.note = 'file is not listed in manifest.json'; return res; }
  const abs = path.join(dir, ...ev.file.split('/'));
  if (!fs.existsSync(abs)) { res.status = 'invalid_file'; res.note = 'file missing on disk'; return res; }
  const text = fs.readFileSync(abs, 'utf8');
  if (normWs(text).includes(normWs(quote))) { res.status = 'verified'; res.overlap = 1; return res; }
  const qTok = tokens(quote);
  if (qTok.length) {
    let best = 0, bestLine = '';
    for (const line of text.split(/\r?\n/)) {
      const set = new Set(tokens(line));
      if (!set.size) continue;
      const hit = qTok.reduce((a, t) => a + (set.has(t) ? 1 : 0), 0);
      const ov = hit / qTok.length;
      if (ov > best) { best = ov; bestLine = line.trim(); }
    }
    res.overlap = Math.round(best * 100);
    if (best >= 0.9) { res.status = 'fuzzy'; res.closest = bestLine.slice(0, 160); return res; }
  }
  return res;
}

function loadRubric(dir) {
  const j = path.join(dir, 'data', 'scoring.json');
  if (fs.existsSync(j)) {
    const s = JSON.parse(fs.readFileSync(j, 'utf8'));
    return { weights: s.dimensions, thresholds: s.decision_thresholds || { pursue_min: 70, watch_min: 50 } };
  }
  const md = fs.readFileSync(path.join(dir, 'RUBRIC.md'), 'utf8');
  const weights = [];
  for (const line of md.split(/\r?\n/)) {
    const m = line.match(/^\|\s*([a-z_]+)\s*\|\s*([^|]+?)\s*\|\s*([0-9.]+)\s*\|/);
    if (m) weights.push({ key: m[1], weight: parseFloat(m[3]) });
  }
  const pm = md.match(/pursue:\s*weighted total of\s*(\d+)/i);
  const wm = md.match(/watch:\s*weighted total from\s*(\d+)/i);
  return { weights, thresholds: { pursue_min: pm ? Number(pm[1]) : 70, watch_min: wm ? Number(wm[1]) : 50 } };
}

function evaluateVerdict(dir, verdictPath) {
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const schema = JSON.parse(fs.readFileSync(path.join(dir, 'schema', 'verdict.schema.json'), 'utf8'));
  const rubric = loadRubric(dir);
  const vPath = path.resolve(verdictPath);
  if (!fs.existsSync(vPath)) throw new CliError('Verdict file not found: ' + verdictPath);
  const vBuf = fs.readFileSync(vPath);
  let verdict;
  try { verdict = JSON.parse(vBuf.toString('utf8')); }
  catch (e) { throw new CliError('verdict.json is not valid JSON: ' + e.message); }

  const schemaErrors = [];
  validateSchema(verdict, schema, schema, '$', schemaErrors);
  const errors = [];
  const warnings = [];
  errors.push(...schemaErrors);

  if (verdict.case_slug !== manifest.case.slug) errors.push(`case_slug must be "${manifest.case.slug}"`);
  if (verdict.package_version !== manifest.package.version) errors.push(`package_version must be ${manifest.package.version}`);

  const weights = new Map(rubric.weights.map((d) => [d.key, d.weight]));
  const weightSum = [...weights.values()].reduce((a, b) => a + b, 0);
  if (Math.abs(weightSum - 1) > 1e-6) errors.push(`rubric weights sum to ${weightSum}, not 1.00`);
  let recomputed = null;
  const dimsOut = [];
  if (Array.isArray(verdict.dimensions)) {
    const seen = new Set();
    for (const d of verdict.dimensions) {
      if (!weights.has(d.key)) { errors.push(`unknown dimension key: ${d.key}`); continue; }
      if (seen.has(d.key)) errors.push(`duplicate dimension key: ${d.key}`);
      seen.add(d.key);
      dimsOut.push({ key: d.key, score: d.score, weight: weights.get(d.key) });
    }
    for (const k of weights.keys()) if (!seen.has(k)) errors.push(`missing dimension: ${k}`);
    if (seen.size === weights.size && [...seen].every((k) => typeof verdict.dimensions.find((d) => d.key === k).score === 'number')) {
      recomputed = verdict.dimensions.reduce((a, d) => a + weights.get(d.key) * d.score, 0);
      const deviation = Math.abs(recomputed - verdict.score);
      if (deviation > 1.0) errors.push(`score ${verdict.score} deviates from the recomputed weighted total ${recomputed.toFixed(1)} by more than 1.0`);
      else if (deviation > 0.5) warnings.push(`score ${verdict.score} vs recomputed ${recomputed.toFixed(1)} (within tolerance)`);
    }
  }
  const th = rubric.thresholds || { pursue_min: 70, watch_min: 50 };
  if (typeof verdict.score === 'number' && verdict.recommendation) {
    const expected = verdict.score >= th.pursue_min ? 'pursue' : verdict.score >= th.watch_min ? 'watch' : 'pass';
    if (verdict.recommendation !== expected) warnings.push(`recommendation "${verdict.recommendation}" does not match thresholds (score ${verdict.score} implies "${expected}")`);
  }

  const evidenceItems = [];
  if (Array.isArray(verdict.dimensions)) for (const d of verdict.dimensions) for (const e of d.evidence || []) evidenceItems.push(e);
  if (Array.isArray(verdict.risks)) for (const r of verdict.risks) for (const e of r.evidence || []) evidenceItems.push(e);
  const results = evidenceItems.map((e) => checkEvidence(dir, manifest, e));
  const stats = { total: results.length, verified: 0, fuzzy: 0, unverified: 0, invalid_file: 0 };
  for (const r of results) {
    stats[r.status]++;
    if (r.status === 'invalid_file') errors.push(`evidence cites a file outside the package: ${r.file}`);
    if (r.status === 'unverified') warnings.push(`unverified citation in ${r.file}: "${r.quote.slice(0, 60)}…"`);
    if (r.status === 'fuzzy') warnings.push(`fuzzy citation in ${r.file} (token overlap ${r.overlap}%)`);
  }
  const minCit = manifest.task.min_evidence_citations || 0;
  if (stats.total < minCit) errors.push(`needs at least ${minCit} evidence citations, found ${stats.total}`);

  const validEvidence = stats.verified + stats.fuzzy;
  const ok = errors.length === 0 && stats.total > 0 && validEvidence > 0;
  return {
    case_slug: manifest.case.slug,
    package_version: manifest.package.version,
    verdict_path: vPath,
    ok,
    errors,
    warnings,
    score: { given: verdict.score, recomputed: recomputed == null ? null : Math.round(recomputed * 10) / 10, dimensions: dimsOut },
    recommendation: verdict.recommendation,
    evidence: { stats, citations: results.map((r) => ({ file: r.file, status: r.status, overlap: r.overlap, quote: r.quote.slice(0, 90), locator: r.locator })) },
    content_hash: sha256(vBuf),
    checked_at: new Date().toISOString(),
  };
}

function printEvaluation(result, label) {
  const weightsN = result.score.dimensions.length;
  if (label) console.log(label);
  console.log(`  verdict       ${result.errors.some((e) => e.startsWith('$')) ? 'SCHEMA ERRORS' : 'schema ok'} · dimensions ${weightsN} · score given ${result.score.given} vs recomputed ${result.score.recomputed == null ? 'n/a' : result.score.recomputed}`);
  if (result.score.dimensions.length) console.log(`  dimensions    ${result.score.dimensions.map((d) => d.key + ' ' + d.score).join(', ')}`);
  console.log(`  recommendation  ${result.recommendation}`);
  console.log(`  evidence      ${result.evidence.stats.total} citations · ${result.evidence.stats.verified} verified · ${result.evidence.stats.fuzzy} fuzzy · ${result.evidence.stats.unverified} unverified`);
  for (const c of result.evidence.citations) {
    const tail = c.status === 'fuzzy' ? ` · token overlap ${c.overlap}%` : '';
    console.log(`    ${c.status.padEnd(10)}  ${c.file}${tail}`);
  }
  if (result.errors.length) { console.log('  errors'); for (const e of result.errors) console.log('    - ' + e); }
  if (result.warnings.length) { console.log('  warnings'); for (const w of result.warnings) console.log('    - ' + w); }
}

function cmdCheck(args) {
  const opts = parseOpts(args, { verdict: 'value', json: 'flag' });
  const dir = resolveCaseDir(opts._[0]);
  if (!opts.verdict) throw new CliError('Usage: deald check <dir> --verdict <verdict.json> [--json]');
  const result = evaluateVerdict(dir, opts.verdict);
  if (opts.json) { console.log(JSON.stringify(result, null, 2)); return result.ok ? 0 : 1; }
  console.log(`deald check  ${tilde(dir)}`);
  printEvaluation(result, '');
  console.log(`  result        ${result.ok ? 'PASS · ready to submit' : 'FAIL · fix the errors above'} · local self-check only, nothing recorded`);
  return result.ok ? 0 : 1;
}

function cmdSubmit(args) {
  const opts = parseOpts(args, { verdict: 'value', json: 'flag' });
  const dir = resolveCaseDir(opts._[0]);
  if (!opts.verdict) throw new CliError('Usage: deald submit <dir> --verdict <verdict.json> [--json]');
  const manifest = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  const lockPath = path.join(dir, '.deald.submission.json');
  if (fs.existsSync(lockPath)) {
    let prev = null;
    try { prev = JSON.parse(fs.readFileSync(lockPath, 'utf8')); } catch (e) { prev = null; }
    const msg = `This case already has a final submission on this machine (${tilde(lockPath)}${prev && prev.submitted_at ? ', ' + prev.submitted_at : ''}). Submissions are final; withdrawal is not available in this offline build.`;
    if (opts.json) console.log(JSON.stringify({ case_slug: manifest.case.slug, status: 'locked', locked: true, errors: [msg] }, null, 2));
    else { console.log(`deald submit  ${tilde(dir)}`); console.log('  status        LOCKED · ' + msg); }
    return 1;
  }
  const result = evaluateVerdict(dir, opts.verdict);
  const record = {
    locked: result.ok,
    status: result.ok ? 'submitted' : 'rejected',
    submitted_at: new Date().toISOString(),
    case_slug: result.case_slug,
    package_version: result.package_version,
    verdict_path: result.verdict_path,
    score: result.score,
    recommendation: result.recommendation,
    evidence: result.evidence.stats,
    content_hash: result.content_hash,
    errors: result.errors,
    warnings: result.warnings,
  };
  if (result.ok) fs.writeFileSync(lockPath, JSON.stringify(record, null, 2) + '\n');
  if (opts.json) { console.log(JSON.stringify(record, null, 2)); return result.ok ? 0 : 1; }
  console.log(`deald submit  ${tilde(dir)}`);
  printEvaluation(result, '');
  if (result.ok) {
    console.log('  status        SUBMITTED · final · locked');
    console.log(`  submission    ${tilde(lockPath)}`);
  } else {
    console.log('  status        REJECTED · nothing recorded; fix the errors and submit again');
  }
  return result.ok ? 0 : 1;
}


function countFiles(dir) {
  let n = 0;
  try {
    (function walk(d) {
      for (const ent of fs.readdirSync(d, { withFileTypes: true })) {
        if (ent.isDirectory()) walk(path.join(d, ent.name));
        else if (ent.isFile() && !ent.name.startsWith('.deald.')) n++;
      }
    })(dir);
  } catch (e) { /* ignore */ }
  return n;
}

function cmdList() {
  console.log('Pulled cases in ' + tilde(DEALS_DIR) + ':');
  let any = false;
  if (fs.existsSync(DEALS_DIR)) {
    for (const name of fs.readdirSync(DEALS_DIR).sort()) {
      const dir = path.join(DEALS_DIR, name);
      let isDir = false;
      try { isDir = fs.statSync(dir).isDirectory(); } catch (e) { /* ignore */ }
      if (!isDir) continue;
      const lockPath = path.join(dir, '.deald.lock.json');
      const hasManifest = fs.existsSync(path.join(dir, 'manifest.json'));
      if (!fs.existsSync(lockPath) && !hasManifest) continue;
      try {
        const l = fs.existsSync(lockPath) ? JSON.parse(fs.readFileSync(lockPath, 'utf8')) : {};
        let m = null;
        try { m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')); } catch (e) { m = null; }
        const slug = l.slug || (m && m.case && m.case.slug) || name;
        const version = l.version != null ? l.version : (m && m.package && m.package.version != null ? m.package.version : '?');
        const type = l.case_type || (m && m.case && m.case.type) || 'unknown';
        const filesN = m && Array.isArray(m.files) ? m.files.length + 1
          : (typeof l.files === 'number' ? l.files : (Array.isArray(l.files) ? l.files.length + 1 : countFiles(dir)));
        const sha = shortHash(l.package_sha256 || l.zip_sha256 || null);
        const when = (l.pulled_at || l.verified_at || l.pulledAt || (() => { try { return fs.statSync(lockPath).mtime.toISOString(); } catch (e) { return ''; } })()).slice(0, 10);
        any = true;
        console.log(`  ${slug} · v${version} · ${type} · ${filesN} files · sha256 ${sha} · pulled ${when}${fs.existsSync(lockPath) ? '' : ' · no lock file'}`);
      } catch (e) {
        any = true;
        console.log(`  ${name} · unreadable lock file (${e.message})`);
      }
    }
  }
  if (!any) console.log('  (none)');
  const dl = [path.join(CLI_ROOT, 'download'), path.join(process.cwd(), 'download')].find((d) => fs.existsSync(d));
  if (dl) {
    const zips = fs.readdirSync(dl).filter((f) => f.endsWith('.zip'));
    if (zips.length) {
      console.log('Local packages available to pull:');
      for (const z of zips) console.log('  ' + path.join(tilde(dl), z));
    }
  }
  return 0;
}

function cmdWhoami() {
  console.log('deald ' + VERSION + ' · offline demo mode');
  console.log('  account       none (no platform session in this build)');
  console.log('  verification  packages are verified locally with the built-in key club-demo-2026');
  console.log('  commands      pull (fetch + verify), check (local self-check, repeat freely), submit (final, locked)');
  return 0;
}

/* --------------------------------------------------------------- parsing */
function parseOpts(argv, spec) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      if (!(key in spec)) throw new CliError('Unknown option: ' + a);
      if (spec[key] === 'flag') out[key] = true;
      else { if (i + 1 >= argv.length) throw new CliError('Option ' + a + ' needs a value'); out[key] = argv[++i]; }
    } else out._.push(a);
  }
  return out;
}

function usage() {
  console.log(`deald ${VERSION} — GO/NO-GO Club offline demo CLI

Usage: deald <command> [options]

Commands:
  verify <dir|zip|url>                          Verify signature, file hashes and manifest fields
  pull <slug> [--from <zip|dir|url>] [--out <dir>] [--version N] [--force]
                                                Find the package locally, else download it from the
                                                registry (GitHub Release), verify, unpack to ~/deals/<slug>
  check <dir> --verdict <file> [--json]         Local self-check against the public rules: schema, weights,
                                                score, evidence lookup, citation count. Repeat as often as
                                                you like; nothing is recorded
  submit <dir> --verdict <file> [--json]        Final submission. One per case on this machine, locked
  list                                          List pulled cases and local packages
  whoami                                        Show CLI mode and signing key
  help | --version`);
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv.shift();
  try {
    let code = 0;
    if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') { usage(); code = 0; }
    else if (cmd === '--version' || cmd === '-v') { console.log('deald ' + VERSION); }
    else if (cmd === 'verify') code = await cmdVerify(argv);
    else if (cmd === 'pull') code = await cmdPull(argv);
    else if (cmd === 'check') code = cmdCheck(argv);
    else if (cmd === 'submit') code = cmdSubmit(argv);
    else if (cmd === 'list' || cmd === 'projects') code = cmdList(argv);
    else if (cmd === 'whoami') code = cmdWhoami(argv);
    else { console.error(`Unknown command: ${cmd}\n`); usage(); code = 2; }
    process.exitCode = code;
  } catch (e) {
    if (e instanceof CliError) { console.error('deald: ' + e.message); process.exitCode = 1; }
    else { console.error('deald: unexpected error: ' + (e && e.stack || e)); process.exitCode = 1; }
  }
}

main();
