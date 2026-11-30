# QUASAR — Your World. Your Mission. Your Future.

Offline-first 3D Educational Gaming Platform (Option B Architecture: Electron + React + Three.js / React Three Fiber + SQLite WAL + Decoupled Teacher Web Portal + Sync API / Laravel Production Schema).

## Workspace Structure

- `packages/shared-contracts/` — Canonical TypeScript schemas, exact WPM/Accuracy typing engine, plausibility anti-cheat checks, and Typing Speedway curriculum packs (Vitest tested).
- `apps/desktop/` — Windows Electron + React + Three.js Student Desktop App with local SQLite WAL persistence, scrypt 4-digit PIN auth + lockout, 3D Floating Island Hub, 3D Avatar Customizer, 3D Typing Speedway (+ automatic 2D Lab Fallback), and background/USB offline sync.
- `apps/teacher-web/` — Decoupled Teacher Command Centre web SPA (Classroom Focus Lock, Class Weak-Key Heatmap, Classes & Students CRUD, PIN generator, Assignments, CSV Export, USB `.qsync.json` import).
- `apps/sync-server/` — Local/LAN Node 24 + SQLite WAL Sync & Teacher API implementing idempotent event ingestion (`UNIQUE event_id`), Dead-CMOS clock-skew detection, and WPM plausibility gating.
- `apps/laravel-backend/` — Production Laravel 11 / MySQL 8 database migration matching the exact same API & sync contracts for cloud deployment.

## How to Run Locally

1. **Start the Sync & Teacher API** (port `4100`):
   ```bash
   npm run dev:api
   ```
2. **Start the Teacher Command Centre Web Portal** (port `5174`):
   ```bash
   npm run dev:teacher
   ```
   - Demo login: `teacher@quasar.edu` / `quasar123`
3. **Start the Student 3D Electron Desktop App**:
   ```bash
   npm run dev:desktop
   ```
   - Demo school code: `QSR-001`
   - Demo student PINs: Chinedu Okafor `1234`, Amina Bello `2345`, Tunde Adeyemi `3456`, Zainab Musa `4567`

## Run Automated Tests

```bash
npm test
```
