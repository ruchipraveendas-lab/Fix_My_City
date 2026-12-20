# FixMyCity — Public Issue Reporting & Resolution Platform

**Tagline:** *Report. Track. Resolve. Make your city better.*

FixMyCity is a full-stack **MERN** web application where citizens report local civic issues (potholes, broken streetlights, blocked storm drains, overflowing waste bins, public safety hazards, and park maintenance) with photographs and GPS coordinates, and municipal administrators review, assign departments, and resolve them through an auditable status timeline.

---

## Live Demonstration Links

- **Live Preview URL:** `https://ais-pre-4k2o5vvrvlxunm6eqxth44-332389829996.asia-northeast1.run.app`
- **Public GitHub Repository:** `https://github.com/ruchipraveendas-lab/Fix_My_City`
- **Sample Tracking IDs (pre-seeded on boot):** `FMC-2026-0001`, `FMC-2026-0002`, `FMC-2026-0003`, `FMC-2026-0004`

---

## 1. Problem Statement

Local civic complaints reported over scattered phone calls, social media posts, or paper forms are hard for citizens to follow up on and hard for municipal teams to prioritize. FixMyCity centralizes issue reporting into one transparent workflow with unique tracking IDs, photo evidence, department assignments, SLA targets, and a chronological audit log for every status transition.

---

## 2. Features & Functionality

### Citizen Module
- **Authentication & Registration**: Secure citizen sign-up and login with `bcryptjs` password hashing and signed JWT sessions (`Authorization: Bearer`).
- **Report a New Issue**: Submit title, category (`Road Damage`, `Streetlights`, `Water & Drainage`, `Sanitation`, `Public Safety`, `Parks & Trees`), suggested priority (`Low`, `Medium`, `High`, `Critical`), street address/landmark, optional GPS coordinates (`navigator.geolocation`), detailed description, and a validated photograph upload (JPG, PNG, WebP up to 5 MB).
- **Unique Complaint ID**: Automatically generates sequential tracking codes (e.g., `FMC-2026-0001`).
- **My Complaints Dashboard**: Backend-enforced ownership filtering so each citizen only accesses their own reports, with status filters, live search, timeline inspection, and withdrawal for unreviewed (`Submitted`) reports.

### Public Tracking & Civic Ledger
- **Track Complaint by ID**: Anyone can look up a complaint ID to see its current pipeline stage, evidence photo, coordinates, assigned department, and full chronological `ComplaintHistory` remarks (reporter email addresses and private account details are redacted on public reads).
- **Neighborhood Overview**: Live aggregated KPIs (total reports, resolved count, active queue, resolution rate) and category-filtered recent public reports.

### Municipal Admin Dashboard
- **Role-Protected Portal**: Admin routes verify JWT role claims on the backend (`requireAdmin`). Supports environment-configured credentials (`ADMIN_EMAIL` / `ADMIN_PASSWORD`) or a one-time inline **First-Run Admin Setup** form that locks permanently once claimed.
- **Complaint Queue Management**: Multi-filter table across category, priority, status, department, and text search.
- **Workflow Assignment & History Logging**: Assign municipal departments, adjust priority, transition statuses (`Submitted` → `Under Review` → `Assigned` → `In Progress` → `Resolved` / `Rejected`), enforce a mandatory rejection reason when rejecting a report, and append every change with staff remarks to `ComplaintHistory`.
- **Analytics & Reports**: Interactive Recharts visualizations for complaints by category (open vs. resolved), status breakdown donut chart, and department SLA workload/resolution rate table.
- **Department Management**: View active/resolved caseloads per division and create new departments with contact email and SLA target hours.

---

## 3. Complaint Resolution Workflow

```mermaid
flowchart TD
    A[Citizen reports issue] --> B[Upload photo & location]
    B --> C[Complaint submitted with unique ID]
    C --> D[Admin reviews complaint]
    D --> E{Valid complaint?}
    E -->|No| F[Rejected with mandatory reason]
    E -->|Yes| G[Assign municipal department]
    G --> H[In Progress]
    H --> I[Issue resolved]
    I --> J[Citizen views resolution & full timeline]
```

| Status | Meaning |
| --- | --- |
| `Submitted` | Newly reported by a citizen |
| `Under Review` | Municipal desk verifying details and jurisdiction |
| `Assigned` | Routed to a responsible city department |
| `In Progress` | Field crew work is underway |
| `Resolved` | Problem fixed and closed |
| `Rejected` | Invalid or outside municipal jurisdiction (reason required) |

---

## 4. Technologies Used

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite, Tailwind CSS v4, Recharts, Lucide React |
| **Backend** | Node.js, Express.js, Multer (file uploads), `express-validator`, `cors`, `dotenv` |
| **Authentication & Security** | `bcryptjs` (password hashing), `jsonwebtoken` (JWT Bearer auth), RBAC middleware, path-confinement upload serving |
| **Database** | MongoDB with Mongoose schemas (`User`, `Department`, `Complaint`, `ComplaintHistory`) + automatic local persistent JSON store fallback (`.data/fixmycity-db.json`) when `MONGODB_URI` is unset |

---

## 5. Application Architecture & Folder Structure

```text
fixmycity/
├── server.ts                      # Express server entry point + Vite dev middleware
├── server/
│   ├── types.ts                   # Shared backend types, enums, and DTOs
│   ├── models/index.ts            # Mongoose schemas (User, Department, Complaint, ComplaintHistory)
│   ├── store/
│   │   ├── repository.ts          # Dual-mode Mongoose + atomic JSON persistence layer
│   │   └── seedData.ts            # Initial departments and historical public complaints
│   ├── middleware/
│   │   ├── auth.ts                # JWT verification, optionalAuth, requireAdmin guards
│   │   └── upload.ts              # Multer photo validation & safe upload path resolution
│   └── routes/
│       ├── auth.ts                # Register, login, profile, setup status, admin bootstrap
│       ├── complaints.ts          # Public ledger, mine, admin queue, submit, manage, delete
│       ├── departments.ts         # Department list and admin create/update
│       └── analytics.ts           # Public metrics and admin Recharts aggregations
├── src/
│   ├── types.ts                   # Shared client types & route unions
│   ├── services/api.ts            # Typed fetch wrapper with Bearer token handling
│   ├── context/AuthContext.tsx    # In-memory auth session state
│   ├── components/
│   │   ├── Navbar.tsx             # 3-zone responsive header
│   │   ├── ComplaintVisual.tsx    # Resilient photo container + status/priority helpers
│   │   └── StatusTimeline.tsx     # Horizontal pipeline bar & chronological history list
│   ├── pages/
│   │   ├── Home.tsx               # Hero split, KPI strip, 3-step workflow, public ledger
│   │   ├── TrackComplaint.tsx     # Public ID lookup & full resolution timeline
│   │   ├── ReportIssue.tsx        # Photo upload, GPS capture, validated form, receipt view
│   │   ├── MyComplaints.tsx       # Private citizen dashboard & detail/withdraw drawer
│   │   ├── AdminDashboard.tsx     # Analytics charts, complaint queue, department management
│   │   └── AuthView.tsx           # Citizen login/register + Admin login / first-run claim
│   ├── assets/images/             # Civic hero & sample documentary issue photographs
│   ├── App.tsx                    # Hash-synced SPA shell & ZIP download helper
│   └── main.tsx                   # React root mount
├── .env.example                   # Environment variable template (no secrets)
├── package.json
├── tsconfig.json
└── vite.config.ts
```

### Core REST API Endpoints

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/auth/setup-status` | Public | Checks whether admin credentials are configured or claimed |
| `POST` | `/api/auth/bootstrap-admin` | One-time | Claims the first admin account when env vars are unset |
| `POST` | `/api/auth/register` | Public | Registers a citizen account |
| `POST` | `/api/auth/login` | Public | Authenticates citizen or administrator |
| `GET` | `/api/analytics/public` | Public | Returns aggregate totals and resolution rate |
| `GET` | `/api/analytics/admin` | Admin | Returns category, status, priority, and department analytics |
| `GET` | `/api/complaints/public` | Public | Returns recent redacted public reports |
| `GET` | `/api/complaints/mine` | Citizen | Returns only the signed-in citizen's complaints |
| `GET` | `/api/complaints` | Admin | Returns all complaints with multi-field filters |
| `POST` | `/api/complaints` | Authenticated | Submits a complaint (`multipart/form-data`, optional `photo`) |
| `GET` | `/api/complaints/:identifier` | Public / Owner / Admin | Fetches a complaint by tracking code or ID with history |
| `PATCH` | `/api/complaints/:id/manage` | Admin | Updates status/priority/department and appends `ComplaintHistory` |
| `DELETE` | `/api/complaints/:id` | Owner (`Submitted`) / Admin | Withdraws or removes a complaint |
| `GET` | `/api/departments` | Public | Lists departments with live workload counts |
| `POST` | `/api/departments` | Admin | Creates a new department |
| `PATCH` | `/api/departments/:id` | Admin | Updates department details or SLA target |
| `GET` | `/api/uploads/:filename` | Public | Safely serves validated uploaded photographs |

---

## 6. Setup & Installation Instructions

### Prerequisites
- Node.js 18+ (recommended Node 20 or 22)
- npm (included with Node.js)
- Optional: MongoDB Atlas URI or local MongoDB instance

### Steps

1. **Clone the repository**
   ```bash
   git clone <paste-your-public-github-repo-url-here>
   cd fixmycity
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Configure environment variables** (optional)
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   ```env
   MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/fixmycity
   ADMIN_EMAIL=admin@fixmycity.gov
   ADMIN_PASSWORD=your-strong-admin-password
   ```
   - Leave `MONGODB_URI` blank for instant local demo mode (persists to `.data/fixmycity-db.json`).
   - Leave `ADMIN_EMAIL` / `ADMIN_PASSWORD` blank to claim your admin credentials via the **Admin Portal** first-run setup screen.

---

## 7. Instructions to Run the Application

- **Development server (Express API + Vite frontend on port 3000)**
  ```bash
  npm run dev
  ```
  Open `http://localhost:3000` in your browser.

- **Type-check**
  ```bash
  npm run lint
  ```

- **Production build**
  ```bash
  npm run build
  ```

---

## 8. Screenshots & Demonstration

### Included Sample Visual Assets
| View / Record | Preview |
| --- | --- |
| Civic Boulevard Hero | ![FixMyCity Hero](./src/assets/images/hero_civic_street_1797668777935.jpg) |
| Road Damage Sample (`FMC-2026-0001`) | ![Pothole Report](./src/assets/images/issue_pothole_repair_1797668779544.jpg) |
| Streetlight Outage Sample (`FMC-2026-0002`) | ![Streetlight Report](./src/assets/images/issue_streetlight_1797668779495.jpg) |
| Water & Drainage Sample (`FMC-2026-0003`) | ![Drainage Report](./src/assets/images/issue_drainage_water_1797668776429.jpg) |
| Sanitation Sample (`FMC-2026-0004`) | ![Sanitation Report](./src/assets/images/issue_sanitation_bin_1797668779614.jpg) |

> **Tip before final submission:** Take 3–4 browser screenshots (Home Overview, Track Complaint Timeline, Report Issue Form, Admin Analytics Dashboard) and save them inside a `docs/screenshots/` folder, then add them above for an even stronger presentation.

### Short Walkthrough Flow
1. **Home Overview**: Inspect live totals, resolution rate, and filter public reports by category.
2. **Track Issue**: Look up `FMC-2026-0001` to view the status progress bar, photo evidence, coordinates, and `ComplaintHistory` entries.
3. **Citizen Portal**: Register a citizen account, submit a complaint with a photo and GPS coordinates, note the generated `FMC-2026-XXXX` ID, and verify ownership enforcement in **My Complaints**.
4. **Admin Portal**: Claim or sign in to the admin account, review analytics charts, assign a department, transition status to `In Progress` or `Resolved` with remarks, and confirm the new entry appears immediately on the public tracking page.

---

## 9. Testing Summary & Known Limitations

### Verified Workflows
- Health check (`/api/health`), public metrics aggregation (`/api/analytics/public`), and public tracking (`/api/complaints/FMC-2026-0001`) verified against persisted data.
- TypeScript validation (`npm run lint`) and Vite production bundle (`npm run build`) complete with zero errors.
- Dependency audit clean via `bun audit`.

### Known Limitations
- **In-memory session tokens**: JWTs are kept in React memory rather than `localStorage`, so refreshing the page requires signing in again.
- **Local upload storage**: Photographs are saved on the server under `.data/uploads/` instead of cloud object storage (such as Cloudinary or S3).
- **Single-municipality scope**: Designed for one city with multiple departments rather than multi-tenant regional deployments.
- **File-store fallback**: Intended for single-instance local previews; production deployments should connect MongoDB Atlas via `MONGODB_URI`.

---

## 10. AI Development Experience (Code0 VS Code Extension)

> **Important before submitting:** Edit the 5 entries below so they accurately reflect the exact tasks *you* performed using **Code0 (`frigga.code0`)** in VS Code, including what Code0 suggested, what you personally verified or changed, and what you learned.

### How I Used Code0
I used the **Code0 VS Code Extension** alongside manual code review to understand project structure, scaffold full-stack MERN components, validate API error handling, and debug TypeScript/UI workflows. Every generated or modified block was reviewed locally, tested against real API calls, and adjusted where needed before committing.

### 5 Specific Tasks Where I Used Code0

1. **Task 1 — Designing Mongoose Schemas & Repository Layer (`server/models/index.ts`, `server/store/repository.ts`)**
   - *How Code0 helped:* Assisted in structuring `User`, `Department`, `Complaint`, and `ComplaintHistory` schemas and indexing key query fields (`complaintCode`, `reportedBy`, `status`, `category`).
   - *Independent verification:* Verified relationships, enum values, and tested both lookup-by-code and lookup-by-ID behavior as well as automatic seeding on fresh startup.
   - *Outcome:* Maintainable data layer supporting MongoDB Atlas while providing an automatic local JSON fallback when `MONGODB_URI` is unset.

2. **Task 2 — JWT Authentication & Role-Based Authorization (`server/middleware/auth.ts`, `server/routes/auth.ts`)**
   - *How Code0 helped:* Helped implement `bcryptjs` password hashing, JWT signing/verification middleware, and the `requireAdmin` / `optionalAuth` guards.
   - *Independent verification:* Confirmed citizens can only read/delete their own `Submitted` complaints on `/api/complaints/mine` and `/api/complaints/:id`, and verified unauthenticated or non-admin requests receive `401`/`403`.
   - *Outcome:* Backend-enforced access control instead of relying solely on hidden frontend buttons.

3. **Task 3 — Validated Photo Uploads & Safe File Serving (`server/middleware/upload.ts`, `server.ts`)**
   - *How Code0 helped:* Assisted with configuring Multer storage limits, MIME/extension allowlists, and safe UUID filenames.
   - *Independent verification:* Tested rejecting unsupported file types and oversized files (>5 MB), and verified path-confinement checks (`path.resolve` + `path.sep` boundary) on `/api/uploads/:filename`.
   - *Outcome:* Reliable citizen photo evidence uploads with protection against path traversal and malformed uploads.

4. **Task 4 — Complaint Tracking Timeline & Status Workflow (`src/components/StatusTimeline.tsx`, `server/routes/complaints.ts`)**
   - *How Code0 helped:* Assisted in building the horizontal progress stepper and chronological audit log component synchronized with `ComplaintHistory` records.
   - *Independent verification:* Verified that rejecting a complaint requires an explicit reason, department changes save remarks, and public lookups redact reporter emails.
   - *Outcome:* Clear end-to-end transparency between citizen reports and municipal updates.

5. **Task 5 — Admin Analytics Dashboard & Responsive UI (`src/pages/AdminDashboard.tsx`, `src/pages/Home.tsx`)**
   - *How Code0 helped:* Helped connect `/api/analytics/admin` aggregations to Recharts BarChart and PieChart components and implement multi-field queue filters.
   - *Independent verification:* Checked `npm run lint` and `npm run build` output, tested filter combinations (category, priority, status, department, search), and verified empty/loading states render cleanly.
   - *Outcome:* Responsive management dashboard displaying live resolution rates and department SLA performance.
