# JACOH Corporation Enterprise System (Admin Portal)

A centralized **Company Owner / Administrator** web application for the multi-organization enterprise system of **JACOH Corporation**. 

The company owner oversees three operating product divisions:
1. **Hair Products** (`org_code: HAIR`)
2. **Shoe Products / Footwear** (`org_code: SHOE`)
3. **Clothing Products / Apparel** (`org_code: CLOTHING`)

This application is strictly for the **administrator / owner side**. It interacts with all three organizations' operational records via a clean, decoupled service architecture.

---

## 🛠 Tech Stack
- **Framework**: Next.js (App Router) + React
- **Language**: TypeScript (strict mode, zero `any`)
- **Styling**: Tailwind CSS + shadcn/ui design patterns
- **Data Visualizations**: Recharts (multi-series charts, donut shares, comparative bars)
- **Icons**: Lucide React
- **State Management**: React Context (`AuthProvider`) + In-memory store persisted to `localStorage`
- **Forms & Validation**: React Hook Form + Zod

---

## 🎨 Brand Identity & Visual Language
Built in strict adherence to the **JACOH Corp Brand Identity** and the **v2-stop-slop** UI/UX design standards:
- **Cream (Page Background)**: `#F5EFE6`
- **Surface**: `#FFFFFF`, with warm tint `#FBF8F3` for alternating rows and hover
- **Maroon (Primary)**: `#5A1A2E` | Maroon dark (hover): `#45131F`
- **Burnt Orange (Accent)**: `#D4622B` | Orange light tint: `#F6DCCB`
- **Typography**: Montserrat / Geometric Sans-serif with deliberate type scale
- **Organization Palette**:
  - Hair Products: Maroon (`#5A1A2E`)
  - Footwear: Burnt Orange (`#D4622B`)
  - Apparel: Rose-Maroon (`#A8556B`)
  - Consolidated Total: Warm Brown (`#8C6B5D`)

---

## 🚀 Quick Start Guide

### 1. Installation
```bash
cd jacoh-admin
npm install
```

### 2. Development Server
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### 3. Demo Credentials
To log in to the administrator portal:
- **Email**: `admin@jacohcorp.ph`
- **Password**: `admin123`
*(Account locks automatically after 5 consecutive failed attempts)*

---

## 📁 Folder Structure

```
jacoh-admin/
├── public/
│   └── jacoh-logo.png             # Official JACOH Corporation Brand Logo
├── src/
│   ├── app/
│   │   ├── layout.tsx             # Root layout with Montserrat & AppShell
│   │   ├── globals.css            # Brand CSS variables & Tailwind config
│   │   ├── page.tsx               # Root redirect to /dashboard or /login
│   │   ├── login/                 # Requirement 1: Secure auth & lockout
│   │   ├── dashboard/             # Executive overview with KPIs & feeds
│   │   ├── organizations/         # Requirements 2 & 3: Org management & detail
│   │   │   └── [id]/              # Org detail route with metrics & catalog
│   │   ├── products/              # Requirement 4: Catalog & variants editor
│   │   ├── users/                 # Requirement 5: Staff & permission controls
│   │   ├── customers/             # Requirement 6: Read-only client directory
│   │   ├── transactions/          # Requirement 7: Read-only transactions audit
│   │   │   └── [id]/              # Full receipt & itemized line items
│   │   ├── inventory/             # Requirement 8: Read-only stock & reorder warnings
│   │   ├── reports/
│   │   │   ├── organization/      # Requirement 9: Single-org financial reports
│   │   │   └── consolidated/      # Requirement 10: Multi-org comparative reports
│   │   ├── activity-logs/         # Requirement 12: Security audit trail
│   │   └── settings/              # Requirement 11: System configuration
│   ├── components/
│   │   ├── layout/
│   │   │   ├── app-shell.tsx      # Consistent shell wrapper
│   │   │   ├── sidebar.tsx        # Maroon left sidebar with logo
│   │   │   └── topbar.tsx         # Global search, org switcher, alerts
│   │   ├── shared/
│   │   │   ├── app-button.tsx     # Standardized button variants
│   │   │   ├── data-table.tsx     # Reusable table with sort & pagination
│   │   │   ├── filter-bar.tsx     # Standard filter dropdowns + active chips
│   │   │   ├── kpi-card.tsx       # Standard card with maroon numbers
│   │   │   ├── org-badge.tsx      # Division indicator with color dot
│   │   │   ├── status-badge.tsx   # Semantic status badges
│   │   │   ├── confirm-dialog.tsx # Accessible confirmation modal
│   │   │   ├── search-input.tsx   # Search input with clear button
│   │   │   └── page-header.tsx    # Breadcrumb, title, and action container
│   │   └── ui/                    # Base UI primitives (dialog, sheet, popover, etc.)
│   ├── lib/
│   │   ├── auth/
│   │   │   └── context.tsx        # Client session guard & global org state
│   │   ├── mock/
│   │   │   ├── data.ts            # Realistic Philippines-flavored seed data
│   │   │   └── store.ts           # In-memory store with localStorage sync
│   │   ├── services/              # ⭐️ Data Access & Repository Layer
│   │   │   ├── auth.service.ts
│   │   │   ├── organization.service.ts
│   │   │   ├── product.service.ts
│   │   │   ├── user.service.ts
│   │   │   ├── customer.service.ts
│   │   │   ├── transaction.service.ts
│   │   │   ├── inventory.service.ts
│   │   │   ├── report.service.ts
│   │   │   ├── activity-log.service.ts
│   │   │   ├── settings.service.ts
│   │   │   └── dashboard.service.ts
│   │   └── utils.ts               # Formatting, currency (₱), and helpers
│   └── types/
│       └── index.ts               # Complete TypeScript data model
└── README.md
```

---

## 🔌 Replacing Mock Data with a Real Database (Supabase / MySQL)

ALL data access across pages and components is strictly encapsulated behind the asynchronous service layer in `src/lib/services/*.ts`. **Pages and UI components never touch the mock store directly.**

To replace the in-memory/localStorage store with a real database or backend API:

| Service File | Replace With Database Operations |
| :--- | :--- |
| `src/lib/services/auth.service.ts` | Replace mock hash comparison with Supabase Auth or NextAuth. |
| `src/lib/services/organization.service.ts` | Query `organizations` table (`SELECT`, `INSERT`, `UPDATE`). |
| `src/lib/services/product.service.ts` | Query `products` and `product_variants` tables. |
| `src/lib/services/user.service.ts` | Query `users` and `roles` tables. |
| `src/lib/services/customer.service.ts` | Query `customers` table and customer transaction joins. |
| `src/lib/services/transaction.service.ts` | Query `transactions` and `transaction_items` tables. |
| `src/lib/services/inventory.service.ts` | Query `inventory` joined with `products` and `product_variants`. |
| `src/lib/services/report.service.ts` | Run SQL aggregation queries (`SUM(total_amount)`, `GROUP BY month`). |
| `src/lib/services/activity-log.service.ts` | Query `activity_logs` table (`SELECT * ORDER BY created_at DESC`). |
| `src/lib/services/settings.service.ts` | Query and update the `system_settings` table. |
| `src/lib/services/dashboard.service.ts` | Aggregation queries across recent transactions and inventory thresholds. |

Because all service functions already return typed Promises (e.g. `Promise<Product[]>`), **zero modifications are needed in the UI components or page files** when connecting the real database.

---

## 📌 Implementation Assumptions & Notes
1. **Single Super Administrator**: The system enforces that only one account with `role_name: 'super_admin'` can exist. The UI blocks registering a second super administrator account.
2. **Read-Only Scopes**: Customers, transactions, and inventory are strictly read-only for the centralized administrator, as stock management and point-of-sale activities are operated by the independent organization storefronts.
3. **Automated Audit Logging**: Every administrative action (login, organization creation/update/deactivation, product adjustments, user updates, unlocks, password resets, and settings updates) automatically records an immutable entry into `activity_logs` through `authService.logActivity()`.
4. **Currency**: All figures are strictly formatted in Philippine Pesos (`₱`) using `Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' })`.
