🎬 SCRIPT — Episode 21: 1 Day 1 Claw — DupMap

🪝 HOOK (3-5 detik):
"Disk lo penuh. Lo ga tau apa yang makan space. Mungkin lo punya 4 copy file yang sama tanpa sadar. Tools lain kasih lo kode scanner duplikat. OPENCLAW jalanin sekarang, di folder lo, real-time."

🎯 SHOWCASE (15-25 detik):
- Camera face: "Tools lain kasih kode. OPENCLAW jalanin."
- FLIP ke layar terminal
- Run: `node dupmap.js ~/Downloads`
- Banner muncul → "dupmap scanning ~/Downloads"
- Progress counter jalan: "scanned 1500 files..."
- Hashing phase: "hashed 80 files..."
- Report keluar dengan ledakan warna:
  - Header merah: "groups: 12   duplicate files: 38   wasted: 2.3 GB"
  - Bar chart visual per duplicate group, sorted by space terbuang
  - SHA-256 short hash, list full path tiap copy
  - Bottom: top wasters by extension (jpg, mp4, zip dengan bar masing-masing)
- Re-run dengan filter: `node dupmap.js ~/Pictures --ext jpg,heic --min-size 100KB`
- Hasil beda — fokus foto aja
- Save report: `node dupmap.js ~/Downloads --save dups.json` → JSON full siap di-pipe ke tool lain
- "Single file Node. Zero dependency. Pure stdlib."

💥 PUNCHLINE (3-5 detik):
"Tools lain ngomongin disk cleanup. OPENCLAW jalanin scan, visualize, ranking by waste. Gigabyte yang lo ga sadar punya — ketauan dalam 30 detik."

🏁 CLOSING (3-5 detik):
"1 Day 1 Claw. Hari ke-21. DupMap — open source di GitHub. Disk lo sendiri yang scan."

📌 CAPTION:
1 day 1 claw — Episode 21: DupMap.

Cari file duplikat di folder lo. SHA-256 hash, sorted by wasted space, breakdown per extension. Pure Node, zero dependency.

Open source. Disk lo sendiri yang test.
