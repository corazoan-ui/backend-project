# EquipmentReturn Desk 🎓

> **College Event AV & Equipment Issue/Return Checklist System**  
> Built with the **MERN** stack (MongoDB, Express, React with Vite, Node.js) with client-side & server-side validation, centralized error handling, and automated discrepancy flagging.

---

## 🎯 Problem Statement
Event teams and campus AV departments frequently lose track of microphones, cables, stands, and other borrowed equipment between setup, live rehearsals, and post-event teardown. **EquipmentReturn Desk** provides a digital issue/return checklist that logs equipment condition at checkout and return, prevents duplicate checkouts, and automatically flags missing, damaged, or overdue items.

---

## 🛠️ Tech Stack
- **Frontend**: React (Vite), React Router v6, Axios, Lucide Icons, Mobile-First Custom CSS (responsive from 360px to 4K displays).
- **Backend**: Node.js, Express REST API, express-validator.
- **Database**: MongoDB with Mongoose (with automated fallback to `mongodb-memory-server` for zero-friction setup and evaluation).
- **Testing**: Jest + Supertest (unit & integration tests for validation, issue checkout, condition degradation, and missing gear flags).
- **API Documentation**: Postman collection (`EquipmentReturn_Desk_Postman_Collection.json`) and VS Code REST Client file (`api-requests.http`).

---

## 🚀 Quick Start Guide

### Prerequisites
- Node.js (v18+ recommended, tested on v24)
- npm (v9+)
- *(Optional)* Local MongoDB instance on port 27017. If not found or `USE_MEMORY_DB=true`, the server automatically initializes an in-memory MongoDB instance.

### 1. Install Dependencies
Run the installation in both folders (or from the project root):
```bash
# Root helper
npm install

# Backend
cd server
npm install

# Frontend
cd ../client
npm install
```

### 2. Environment Variables
Both `server` and `client` contain `.env.example` templates:

**Server (`server/.env`):**
```env
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/equipment_desk
USE_MEMORY_DB=true
NODE_ENV=development
```

**Client (`client/.env`):**
```env
VITE_API_URL=/api
```

### 3. Seed Sample College Data
Populate realistic equipment inventory (mics, stands, cables, speakers, lights) and sample issues:
```bash
cd server
npm run seed
```
*Seeds 20 realistic items and 3 sample issues: an active issue, an overdue issue with damaged gear, and an issue with missing equipment.*

### 4. Run Development Servers
You can run both backend and frontend concurrently:
```bash
# From root directory:
npm run dev

# Or in separate terminals:
# Terminal 1 (Backend on http://localhost:5000):
cd server && npm run dev

# Terminal 2 (Frontend on http://localhost:3000):
cd client && npm run dev
```

Visit **`http://localhost:3000`** in your browser.

---

## 🧪 Automated Testing
Run the backend test suite:
```bash
cd server
npm test
```
Tests cover:
- Equipment creation and input validation.
- Duplicate `assetTag` rejection (409 Conflict).
- Issue creation and inventory status transition to `issued`.
- Preventing already issued gear from being checked out again.
- Auto-flagging **DAMAGED** when return condition is worse than checkout condition.
- Auto-flagging **MISSING** and updating equipment status to `missing`.

---

## 🚩 How Flagging Works

The system maintains real-time tracking of gear discrepancies through the following business rules:

1. **MISSING**:
   - Triggered when an item is marked as *Not Returned* during return inspection.
   - The item in the issue gets flagged `missing`.
   - The inventory record in MongoDB is updated to `status: "missing"`.
   - Displays a prominent red badge in the issue detail table and the Dashboard's **Flagged Items** section.

2. **DAMAGED / DEGRADED**:
   - Evaluated by comparing the condition rank: `new (0) < good (1) < fair (2) < poor (3) < damaged (4)`.
   - If an item was issued in `good` condition and returned in `fair`, `poor`, or `damaged` condition, it is automatically flagged as `damaged`.
   - The item's equipment status in inventory updates to `under_repair` (or remains damaged) so it cannot be mistakenly checked out for another event.

3. **OVERDUE**:
   - Dynamically calculated whenever `currentDate > expectedReturnDate` and the issue has unreturned items (`returned: false`).
   - Highlighted in amber on the Dashboard metric counter and in the Issue History.

4. **Issue Lifecycle Statuses**:
   - `open`: Equipment is checked out; no items returned yet.
   - `partially_returned`: Some items have been returned, while others remain checked out.
   - `closed`: All items returned in satisfactory condition.
   - `closed_with_issues`: All items returned or accounted for, but one or more items suffered damage or went missing.

---

## 📡 REST API Reference

All endpoints are prefixed with `/api`.

| Method | Endpoint | Description | Status Codes |
|---|---|---|---|
| `GET` | `/api/health` | Health and uptime check | `200` |
| `GET` | `/api/equipment` | List equipment with query filters (`category`, `status`, `search`, `page`, `limit`) | `200` |
| `POST` | `/api/equipment` | Create new equipment unit | `201`, `409`, `422` |
| `GET` | `/api/equipment/:id` | Get equipment details | `200`, `404` |
| `PUT` | `/api/equipment/:id` | Update equipment details / condition | `200`, `404`, `409`, `422` |
| `DELETE` | `/api/equipment/:id` | Delete equipment unit (prevented if issued) | `200`, `400`, `404` |
| `GET` | `/api/issues` | List issues with filters (`status`, `eventName`, `fromDate`, `toDate`, pagination) | `200` |
| `POST` | `/api/issues` | Issue equipment checkout with item conditions | `201`, `400`, `404`, `422` |
| `GET` | `/api/issues/:id` | Get issue details with populated equipment | `200`, `404` |
| `PATCH` | `/api/issues/:id/return` | Process return checklist for one or more items | `200`, `400`, `404`, `422` |
| `GET` | `/api/dashboard/summary` | Get metrics (total, available, issued, missing, under repair, overdue) | `200` |
| `GET` | `/api/dashboard/flagged` | Get all missing, damaged, and overdue items with issue links | `200` |

---

## 📐 Project Directory Structure

```
.
├── EquipmentReturn_Desk_Postman_Collection.json  # Postman test collection
├── api-requests.http                             # VS Code REST Client requests
├── package.json                                  # Root scripts (concurrently)
├── README.md                                     # Project documentation
├── server/
│   ├── config/
│   │   └── db.js                                # Mongoose & MongoMemoryServer setup
│   ├── controllers/
│   │   ├── dashboardController.js
│   │   ├── equipmentController.js
│   │   └── issueController.js
│   ├── middleware/
│   │   └── errorHandler.js                      # Centralized error handler & 404
│   ├── models/
│   │   ├── Equipment.js                         # Equipment Mongoose schema
│   │   └── Issue.js                             # Issue & Item Mongoose schema
│   ├── routes/
│   │   ├── dashboardRoutes.js
│   │   ├── equipmentRoutes.js
│   │   └── issueRoutes.js
│   ├── utils/
│   │   └── conditionEvaluator.js                # Condition degradation & flag rules
│   ├── validators/
│   │   └── apiValidators.js                     # Express-validator input schemas
│   ├── tests/
│   │   └── api.test.js                          # Supertest & Jest integration tests
│   ├── seed.js                                  # Realistic college data seeder
│   └── server.js                                # Express application entrypoint
└── client/
    ├── src/
    │   ├── components/
    │   │   ├── Badges.jsx                       # Status, condition, and flag badges
    │   │   ├── Navbar.jsx                       # Responsive mobile/desktop navigation
    │   │   └── ToastContext.jsx                 # Global toast notifications
    │   ├── pages/
    │   │   ├── Dashboard.jsx                    # Summary metrics and Flagged Items
    │   │   ├── EquipmentList.jsx                # Inventory CRUD, search & filters
    │   │   ├── IssuesList.jsx                   # Checkout history & pagination
    │   │   ├── NewIssue.jsx                     # Multi-item checkout checklist
    │   │   └── IssueDetail.jsx                  # Side-by-side verification & return form
    │   ├── services/
    │   │   └── api.js                           # Axios service layer
    │   ├── styles/
    │   │   └── App.css                          # Mobile-first responsive stylesheet
    │   ├── App.jsx
    │   └── main.jsx
    ├── index.html
    └── vite.config.js
```
