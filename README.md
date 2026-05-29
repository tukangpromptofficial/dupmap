# DupMap

Single-file Node.js duplicate file finder. Zero dependency.
Built with OPENCLAW — Episode 21 of 1 Day 1 Claw.

## What it does

Walks any folder, finds files with identical content (SHA-256), and shows
how much disk space the duplicates are wasting. Colored terminal output,
bar chart by waste, breakdown by extension, optional JSON report.

Smart enough to be fast: groups by size first, quick-hashes the first 4KB
to filter candidates, then full-hashes only the suspects.

## Run

```bash
node dupmap.js ~/Downloads
node dupmap.js ~/Pictures --ext jpg,heic --min-size 100KB
node dupmap.js /Volumes/Drive --top 50 --save dups.json
```

## Flags

| flag | what |
|------|------|
| `--min-size <size>` | skip files smaller than this (e.g. `1MB`, `500KB`) |
| `--top <n>` | show top N duplicate groups (default 20) |
| `--ext jpg,mp4` | only scan these extensions |
| `--save report.json` | write full report as JSON |
| `-h`, `--help` | help |

## Output

```
═══ DUPLICATE REPORT ═══
groups: 3   duplicate files: 9   wasted: 1.6 MB

#01 ████████████████████    1.4 MB (88.2%)  4x 488.3 KB .bin
     sha256: 1725634fb86da0f3...
     • ~root~/big.bin
     • ~root~/sub1/big_copy.bin
     • ~root~/sub2/big_copy2.bin
     • ~root~/sub3/big_copy3.bin

top wasters by extension:
  .bin     ███████████████ 1.4 MB
  .dat     ██              195.3 KB
```

## Why

Disk fills up. WhatsApp dumps the same photo 6 times. iCloud + Time Machine + manual backup
each keep their copy. Other tools give you boilerplate code. OPENCLAW runs the scan.

## Tech

- Pure Node stdlib — `fs`, `path`, `crypto`
- Recursive walker skips `node_modules` and `.git`
- 4KB head-hash → full SHA-256 (two-pass for speed)
- Safe by default: never deletes — you review and `rm` manually
