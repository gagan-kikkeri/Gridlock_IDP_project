# GRIDLOCK — Unified QR Indoor Wayfinding & Campus ERP

GRIDLOCK is a full-stack spatial navigation cockpit and campus ERP web application built for the **BMSIT CSE Academic Complex**. It combines live QR micro-location indoor wayfinding, dynamic hazard detouring, wheelchair/no-stairs accessibility routing, role-based campus workflows, and an AI Campus Copilot inside a single PWA-ready application.

---

## Core Architecture & Tech Stack

- **Frontend**: React 18 (`^18.3.1`), Vite 5 (`^5.4.11`), Tailwind CSS 3 (`^3.4.14`), Lucide React icons
- **Backend**: Node.js + Express 5 (`^5.3.0`) REST API with HMAC-SHA256 stateless token authentication (`requireAuth`, `requireRole`)
- **Database**: MongoDB / MongoDB Atlas via Mongoose (`^9.13.4`) with auto-seeding initial campus graph and ERP records (`server/seed.js`)
- **QR Scanning & Placards**:
  - Live WebRTC camera QR decoding (`jsqr` + `BarcodeDetector` fallback), torch/flashlight toggle, and Web Crypto `SHA-256` anchor verification (`src/components/QRScannerModal.jsx`)
  - Real scannable wall-placard QR matrix rendering via `qrcode` (`src/components/AdminStudio.jsx`)
- **Spatial Pathfinding (`src/services/pathfinding.js`)**:
  - A* shortest-path solver with admissible calibrated heuristic (`dz = 10.0` per floor matching `e-vert-lift = 10` and `e-vert-stair = 18`)
  - Stair-free accessibility override (`requiresRampOrLift`) enforcing Elevator 1 and ramps
  - Live custodial/wet-floor edge weight blocking (`W = ∞`) and nearest-emergency-exit SOS egress calculation
- **Documents & Roster**:
  - Client-side PDF generation for Fee Receipts and CIE Exam Hall Tickets via `jspdf` (`src/services/pdfGenerator.js`)
  - Bulk Excel/CSV student provisioning and credential management via `xlsx` (`src/components/StudentAccountManager.jsx`)
- **Offline PWA**:
  - Web App Manifest (`public/manifest.json`) with `192x192` & `512x512` PNG icons (`public/icon-192.png`, `public/icon-512.png`)
  - Service Worker (`public/sw.js`) using network-first caching for `/api/*` and cache-first for static app shell assets, plus `localStorage` graph caching

> **Note**: Attendance tracking (`attendance`, `presentToday`, shortage/condonation workflows) is intentionally excluded from GRIDLOCK; student academic records focus on CIE marks, timetable schedule shifts, exam hall tickets, fee ledger, hostel gate passes, and library circulation.

---

## Subsystems & Role-Based Access Control (RBAC)

- **Student**: 3D isometric indoor wayfinding (`IsometricBuildingMap`), QR micro-location re-anchoring, accessibility/injury profile toggle, live timetable & room-shift alerts, CIE eligibility & PDF Hall Ticket / Fee Receipt downloads (`ErpHub`), Faculty Cabin Radar booking (`CabinRadar`), Hostel Gate Pass requests, Library OPAC checkout, geo-tagged Maintenance Tickets (`GrievanceDesk`), and Campus AI Copilot.
- **Faculty & HOD**: Cabin presence status controls, appointment accept/reject workflow, student CIE & medical note updates, grievance pipeline management, and HOD Gate Pass approvals.
- **Janitorial**: Bilingual **English / ಕನ್ನಡ** sanitation portal (`JanitorialControls`) to report wet-floor cleaning zones (blocking corridor weights in real time) and advance maintenance tickets.
- **Admin**: Full access to `AdminStudio` for bulk student account management, scannable QR placard generation, corridor topology improvisation, AI route synthesis, and emergency hazard overrides.

---

## Local Development Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and fill in your values:
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/gridlock?ssl=true&authSource=admin
   PORT=5001
   GEMINI_API_KEY=your_gemini_api_key
   AUTH_SECRET=your_random_session_secret
   CORS_ORIGIN=http://localhost:3000
   VITE_API_URL=
   ```
   - `AUTH_SECRET` is required when `NODE_ENV=production`.
   - Leave `VITE_API_URL` empty when using the Vite dev proxy or single-server deployment (`dist/` served by Express). Set it to your API origin (e.g. `https://api.example.com`) for split frontend/backend hosting.

3. **Run frontend and backend**:
   ```bash
   # Terminal 1: Start Express + MongoDB API server
   npm run server

   # Terminal 2: Start Vite dev server on http://localhost:3000
   npm run dev
   ```

---

## Production Build & Single-Server Deployment

```bash
npm run build
NODE_ENV=production AUTH_SECRET=<strong-secret> MONGODB_URI=<atlas-uri> npm run server
```

When `dist/` is present, `server/index.js` serves the compiled Vite bundle directly and routes all non-`/api/*` GET requests to `dist/index.html` for SPA navigation.

---

## Project Structure

- `src/components/` — Spatial HUD (`LeftHudPanel`, `RightHudPanel`, `NavRail`, `IsometricBuildingMap`), `QRScannerModal`, `ErpHub`, `CabinRadar`, `GrievanceDesk`, `JanitorialControls`, `AdminStudio`, `StudentAccountManager`, `CampusAiCopilot`, `SosModal`, `LoginPage`, `ErrorBoundary`
- `src/services/` — `api.js`, `pathfinding.js`, `aiSpatialEngine.js`, `campusAiBrain.js`, `pdfGenerator.js`
- `src/data/` — `campusData.js` (Cartesian nodes, corridor edges, timetables, starter ERP data)
- `server/` — `index.js` (Express 5 API + SPA static host), `seed.js`, `models/`, `utils/auth.js`
- `public/` — `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`
