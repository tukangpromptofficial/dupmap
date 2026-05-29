#!/usr/bin/env node
// dupmap — find duplicate files by content hash. Pure stdlib Node.
// Usage: node dupmap.js <folder> [--min-size 1MB] [--top 20] [--ext jpg,mp4] [--save report.json]

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const C = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  gray: '\x1b[90m',
};

function parseSize(s) {
  if (!s) return 0;
  const m = String(s).trim().match(/^(\d+(?:\.\d+)?)\s*(B|K|KB|M|MB|G|GB)?$/i);
  if (!m) return 0;
  const n = parseFloat(m[1]);
  const u = (m[2] || 'B').toUpperCase();
  const mul = { B: 1, K: 1024, KB: 1024, M: 1048576, MB: 1048576, G: 1073741824, GB: 1073741824 }[u];
  return Math.floor(n * mul);
}

function fmtBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1073741824) return `${(n / 1048576).toFixed(1)} MB`;
  return `${(n / 1073741824).toFixed(2)} GB`;
}

function parseArgs(argv) {
  const out = { root: null, minSize: 0, top: 20, exts: null, save: null };
  const a = argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const k = a[i];
    if (k === '--min-size') out.minSize = parseSize(a[++i]);
    else if (k === '--top') out.top = parseInt(a[++i], 10);
    else if (k === '--ext') out.exts = a[++i].split(',').map(s => s.trim().toLowerCase().replace(/^\./, ''));
    else if (k === '--save') out.save = a[++i];
    else if (k === '-h' || k === '--help') out.help = true;
    else if (!out.root) out.root = k;
  }
  return out;
}

function help() {
  console.log(`${C.bold}dupmap${C.reset} — duplicate file finder

Usage:
  node dupmap.js <folder> [options]

Options:
  --min-size <size>   skip files smaller than this (e.g. 1MB, 500KB)
  --top <n>           show top N duplicate groups (default 20)
  --ext jpg,mp4       only scan these extensions
  --save report.json  write full report as JSON
  -h, --help          show this help

Examples:
  node dupmap.js ~/Downloads
  node dupmap.js ~/Pictures --ext jpg,heic --min-size 100KB
  node dupmap.js /Volumes/Drive --top 50 --save dups.json
`);
}

function* walk(dir) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch (e) {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isSymbolicLink()) continue;
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === '.git') continue;
      yield* walk(full);
    } else if (ent.isFile()) {
      yield full;
    }
  }
}

function hashFile(p) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    const s = fs.createReadStream(p, { highWaterMark: 1024 * 1024 });
    s.on('data', (c) => h.update(c));
    s.on('end', () => resolve(h.digest('hex')));
    s.on('error', reject);
  });
}

function quickHead(p) {
  return new Promise((resolve, reject) => {
    fs.open(p, 'r', (err, fd) => {
      if (err) return resolve(null);
      const buf = Buffer.alloc(4096);
      fs.read(fd, buf, 0, 4096, 0, (e, n) => {
        fs.close(fd, () => {});
        if (e) return resolve(null);
        resolve(crypto.createHash('sha256').update(buf.slice(0, n)).digest('hex'));
      });
    });
  });
}

function bar(value, max, width) {
  const n = Math.max(1, Math.round((value / max) * width));
  return '█'.repeat(n) + ' '.repeat(Math.max(0, width - n));
}

async function main() {
  const args = parseArgs(process.argv);
  if (args.help || !args.root) { help(); process.exit(args.help ? 0 : 1); }
  const root = path.resolve(args.root);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    console.error(`${C.red}error:${C.reset} not a directory: ${root}`);
    process.exit(1);
  }

  console.log(`${C.bold}${C.cyan}dupmap${C.reset} ${C.dim}scanning${C.reset} ${root}`);
  if (args.minSize) console.log(`${C.gray}  min-size: ${fmtBytes(args.minSize)}${C.reset}`);
  if (args.exts) console.log(`${C.gray}  ext filter: ${args.exts.join(', ')}${C.reset}`);

  // Pass 1: collect files grouped by size
  const bySize = new Map();
  let scanned = 0, totalBytes = 0, skipped = 0;
  const t0 = Date.now();
  for (const p of walk(root)) {
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (!st.isFile()) continue;
    scanned++;
    totalBytes += st.size;
    if (args.minSize && st.size < args.minSize) { skipped++; continue; }
    if (args.exts) {
      const e = path.extname(p).slice(1).toLowerCase();
      if (!args.exts.includes(e)) { skipped++; continue; }
    }
    if (st.size === 0) { skipped++; continue; }
    if (!bySize.has(st.size)) bySize.set(st.size, []);
    bySize.get(st.size).push(p);
    if (scanned % 500 === 0) process.stdout.write(`\r${C.dim}  scanned ${scanned} files...${C.reset}`);
  }
  process.stdout.write(`\r${' '.repeat(40)}\r`);
  console.log(`${C.dim}  scanned ${scanned} files (${fmtBytes(totalBytes)} total), ${skipped} skipped${C.reset}`);

  // Candidates: size groups with >= 2 files
  const candidates = [...bySize.entries()].filter(([_, arr]) => arr.length >= 2);
  let candidateFiles = candidates.reduce((s, [, a]) => s + a.length, 0);
  if (candidateFiles === 0) {
    console.log(`\n${C.green}✓${C.reset} no duplicates found`);
    return;
  }
  console.log(`${C.dim}  ${candidateFiles} files share sizes with another file — hashing...${C.reset}`);

  // Pass 2: quick-head hash to filter, then full hash
  const byHash = new Map();
  let hashed = 0;
  for (const [size, files] of candidates) {
    if (files.length === 2) {
      // skip quick-head for pairs, go straight to full
    } else {
      const headGroups = new Map();
      for (const f of files) {
        const h = await quickHead(f);
        if (!h) continue;
        if (!headGroups.has(h)) headGroups.set(h, []);
        headGroups.get(h).push(f);
      }
      const refined = [];
      for (const arr of headGroups.values()) if (arr.length >= 2) refined.push(...arr);
      if (refined.length < 2) continue;
      files.length = 0;
      files.push(...refined);
    }
    for (const f of files) {
      try {
        const h = await hashFile(f);
        const key = `${size}:${h}`;
        if (!byHash.has(key)) byHash.set(key, { size, hash: h, paths: [] });
        byHash.get(key).paths.push(f);
        hashed++;
        if (hashed % 50 === 0) process.stdout.write(`\r${C.dim}  hashed ${hashed} files...${C.reset}`);
      } catch (e) { /* unreadable */ }
    }
  }
  process.stdout.write(`\r${' '.repeat(40)}\r`);

  // Build dup groups
  const groups = [...byHash.values()].filter(g => g.paths.length >= 2);
  groups.sort((a, b) => (b.size * (b.paths.length - 1)) - (a.size * (a.paths.length - 1)));

  const totalWaste = groups.reduce((s, g) => s + g.size * (g.paths.length - 1), 0);
  const dupFiles = groups.reduce((s, g) => s + g.paths.length, 0);

  console.log(`\n${C.bold}${C.yellow}═══ DUPLICATE REPORT ═══${C.reset}`);
  console.log(`${C.bold}groups:${C.reset} ${groups.length}   ${C.bold}duplicate files:${C.reset} ${dupFiles}   ${C.bold}wasted:${C.reset} ${C.red}${fmtBytes(totalWaste)}${C.reset}`);
  console.log(`${C.dim}scan took ${((Date.now() - t0) / 1000).toFixed(1)}s${C.reset}\n`);

  if (groups.length === 0) {
    console.log(`${C.green}✓${C.reset} no duplicates found`);
    return;
  }

  const maxWaste = groups[0].size * (groups[0].paths.length - 1);
  const show = groups.slice(0, args.top);

  for (let i = 0; i < show.length; i++) {
    const g = show[i];
    const waste = g.size * (g.paths.length - 1);
    const pct = ((waste / totalWaste) * 100).toFixed(1);
    const ext = path.extname(g.paths[0]).toLowerCase() || '(none)';
    console.log(`${C.bold}#${String(i + 1).padStart(2, '0')}${C.reset} ${C.red}${bar(waste, maxWaste, 20)}${C.reset} ${C.yellow}${fmtBytes(waste).padStart(9)}${C.reset} ${C.dim}(${pct}%)${C.reset}  ${C.cyan}${g.paths.length}x${C.reset} ${C.magenta}${fmtBytes(g.size)}${C.reset} ${C.gray}${ext}${C.reset}`);
    console.log(`     ${C.dim}sha256: ${g.hash.slice(0, 16)}...${C.reset}`);
    for (const p of g.paths) {
      console.log(`     ${C.dim}•${C.reset} ${p.replace(root, '~root~')}`);
    }
    console.log('');
  }

  if (groups.length > args.top) {
    console.log(`${C.dim}... and ${groups.length - args.top} more groups${C.reset}\n`);
  }

  // Extension breakdown
  const byExt = new Map();
  for (const g of groups) {
    const ext = path.extname(g.paths[0]).toLowerCase() || '(none)';
    const w = g.size * (g.paths.length - 1);
    byExt.set(ext, (byExt.get(ext) || 0) + w);
  }
  const extTop = [...byExt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  if (extTop.length) {
    console.log(`${C.bold}top wasters by extension:${C.reset}`);
    const maxE = extTop[0][1];
    for (const [e, w] of extTop) {
      console.log(`  ${e.padEnd(8)} ${C.red}${bar(w, maxE, 15)}${C.reset} ${fmtBytes(w)}`);
    }
  }

  if (args.save) {
    const report = {
      root,
      scanned,
      totalBytes,
      wastedBytes: totalWaste,
      groups: groups.map(g => ({ size: g.size, hash: g.hash, paths: g.paths, waste: g.size * (g.paths.length - 1) })),
      scannedAt: new Date().toISOString(),
    };
    fs.writeFileSync(args.save, JSON.stringify(report, null, 2));
    console.log(`\n${C.green}✓${C.reset} report saved → ${args.save}`);
  }

  console.log(`\n${C.dim}delete safely: review the paths above, keep one copy, rm the rest.${C.reset}`);
}

main().catch(e => { console.error(C.red + 'fatal:' + C.reset, e); process.exit(1); });
