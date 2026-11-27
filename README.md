# Tracker

A lightweight, native monochrome desktop app (macOS & Windows) for VCE students to log practice exams and SACs, maintain structured error-log cards, and track study tasks.

## Features

- **Zero preset subjects:** Starts empty — choose from the built-in VCE subject catalog (with official exam structures) or add custom subjects in **Settings → Subjects**.
- **Practice Exams & Practice SACs:** Search trial paper companies (`VCAA`, `NEAP`, `MAV`, etc.) or schools (`GWSC`, `JMSS`, `Contour`, etc.), select paper years (`2027–2009 + Other…`), and auto-fill assessment titles (`Company Year` / `School Year SAC`).
- **Simple & Advanced modes:** Simple mode focuses on fast logging, marks tracking, and performance graphs. Switch to **Advanced** in **Settings → Appearance** for exam weightings, study score calibration curves, target scores, and final exam countdowns.
- **Structured error cards:** Log each mistake with question references, marks lost, screenshots, and `$...$` KaTeX math.
- **Mobile photo upload (QR):** Snap photos of mistakes on your phone over local Wi-Fi — scan a QR code inside any error card without installing a phone app.
- **Standalone Task Tracker:** Dedicated checklist workspace with a Notion-style side drawer, checkable subtasks, custom-coloured urgency tags, and drag-and-drop PDF, local file, and URL attachments.
- **Spaced review queue:** Leitner-box scheduling surfaces error cards due today (`Space` to reveal, `1`/`2` to grade).
- **Local-first & offline:** Single SQLite database stored locally with daily snapshots, `.zip` archive export/import, and Notion CSV import.

## Development

### Prerequisites
- Node.js 22+ & pnpm
- Rust toolchain (`rustup` / `cargo`)
- **macOS:** Xcode Command Line Tools
- **Windows:** Microsoft C++ Build Tools + WebView2

### Commands

```bash
pnpm install
pnpm tauri dev
```

### Tests & Checks

```bash
pnpm typecheck && pnpm lint
pnpm test
cd src-tauri && cargo test && cargo clippy -- -D warnings
pnpm e2e
```

## Native Builds (macOS & Windows)

### GitHub Actions (macOS Universal `.dmg` + Windows `.msi` / `.exe`)
1. Push a version tag (`git tag v0.2.0 && git push origin v0.2.0`), **or**
2. Run **Actions → Release → Run workflow** manually in GitHub.

`.github/workflows/release.yml` builds native **macOS Universal** (`universal-apple-darwin` `.dmg`) and **Windows** (`.msi` & NSIS `.exe`) installers in isolated GitHub runners with path prefix remapping and stripped symbols, creating a draft GitHub Release with both installers attached.

### Local macOS build
```bash
pnpm tauri build
# Or universal macOS binary (when both aarch64 and x86_64 Rust targets are installed):
pnpm tauri build --target universal-apple-darwin
```

### First launch (unsigned builds)
- **macOS:** Right-click `Tracker.app` → **Open** → confirm **Open**, or run `xattr -cr /Applications/Tracker.app` in Terminal if Gatekeeper blocks an unsigned build.
- **Windows:** In the SmartScreen prompt, click **More info** → **Run anyway**.
