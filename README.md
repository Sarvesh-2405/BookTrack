# BookTrack – Smart Book & Sales Manager

**Tagline:** *Every Book. Every Sale. Every Record.*

BookTrack is a mobile-first, multi-seller book inventory and stall sales management web application built for independent book sellers, small book shops, and book stall owners.

---

## Key Features

- **Multi-Seller Data Isolation:** Every seller registers their own shop/stall (`shops`, `shop_members`) and has strictly isolated inventory, categories, sales, and reports.
- **Language-Variant Inventory:** Each book title supports independent language editions (Hindi, English, Marathi, Gujarati, Sanskrit, Tamil, Telugu, Bengali, Other) with separate pricing, stock quantities, ISBN/SKU, and low-stock thresholds.
- **Fast Quick Sale Counter:** Blinkit/Zepto-inspired card interface to select book languages, build a cart, apply optional discounts, record payment methods (`CASH`, `UPI`, `CARD`, `OTHER`), and complete sales atomically in PostgreSQL transactions.
- **Receipts & Returns:** Printable and one-click downloadable PDF receipts (`jsPDF`), plus full sale cancellation and partial/full item return workflows that restore stock and log audit trails.
- **Stock Movement History & Quick Restock:** One-tap stock adjustments (`+5`, `+10`, `+20`, `+50`, or exact set) with full movement history (`INITIAL`, `RESTOCK`, `SALE`, `RETURN`, `CANCELLATION`, `ADJUSTMENT`).
- **Dashboard & Analytics:** Real-time metrics (Total Books, Available Stock, Out of Stock, Books Sold Today, Today's Revenue, This Month's Revenue), Daily Closing Summary, Low Stock Alerts, Top Selling Books, and Daily/Weekly/Monthly revenue charts.
- **Reports & Excel Export:** Period and custom date-range reports with `.xlsx` Excel exports (Sales Report, Detailed Sales Items, and Inventory Report) powered by `ExcelJS`.

---

## Tech Stack

- **Frontend:** React 18 (JavaScript), Vite, Tailwind CSS, React Router, Axios, Lucide React, Recharts, jsPDF
- **Backend:** Node.js, Express.js (JavaScript), Prisma ORM, JWT, bcrypt, Multer, Sharp, Zod, ExcelJS
- **Database:** PostgreSQL

---

## Project Structure

```text
BookTrack/
├── client/                  # React + Vite + Tailwind frontend
│   └── src/
│       ├── components/      # Reusable UI components (BookCard, SaleCart, Modals, Nav, etc.)
│       ├── context/         # AuthContext, CartContext, ToastContext
│       ├── layouts/         # Responsive Desktop Sidebar + Mobile Bottom Nav layout
│       ├── pages/           # Auth, Dashboard, Books, Quick Sale, Sales History, Reports, Settings
│       ├── services/        # Axios API client
│       └── utils/           # Currency/date formatters & constants
├── server/                  # Express + Prisma backend
│   ├── prisma/
│   │   ├── schema.prisma    # PostgreSQL schema
│   │   ├── migrations/      # SQL migration files
│   │   └── seed.js          # Local development seed script
│   ├── src/
│   │   ├── config/          # Environment & Prisma client
│   │   ├── controllers/     # HTTP controllers
│   │   ├── middleware/      # Auth/tenant isolation, validation, Multer/Sharp uploads, errors
│   │   ├── routes/          # Express route modules
│   │   ├── services/        # Business logic & PostgreSQL transactions
│   │   ├── utils/           # Constants & receipt utilities
│   │   ├── validators/      # Zod request schemas
│   │   ├── app.js           # Express application
│   │   └── server.js        # Server entrypoint
│   └── tests/               # End-to-end API integration tests
├── .env.example
└── README.md
```

---

## Local Setup Instructions

### 1. Prerequisites
- Node.js 20+ (tested on Node 22)
- PostgreSQL 15+

### 2. Configure Environment Variables
Create `server/.env` based on `.env.example`:

```bash
cp .env.example server/.env
```

Update `DATABASE_URL` in `server/.env` with your PostgreSQL credentials and database name (e.g., `booktrack`):

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
DATABASE_URL="postgresql://postgres:YOUR_PASSWORD@localhost:5432/booktrack?schema=public"
JWT_SECRET="replace-with-a-strong-random-jwt-secret"
JWT_EXPIRES_IN="7d"
MAX_UPLOAD_SIZE_MB=5
```

### 3. Install Dependencies

```bash
cd server
npm install

cd ../client
npm install
```

### 4. Create Database, Run Migrations & Seed Data

Ensure the PostgreSQL database (`booktrack`) exists, then run:

```bash
cd server
npx prisma generate
npx prisma migrate deploy
npm run prisma:seed
```

Seeded local accounts (for testing):
- **Seller 1 (Anand Pustak Kendra):** `anand@booktrack.local` / `Password@123`
- **Seller 2 (Saraswati Book Stall):** `saraswati@booktrack.local` / `Password@123`

### 5. Run Backend and Frontend Locally

Terminal 1 (Backend API on port 5000):
```bash
cd server
npm run dev
```

Terminal 2 (Frontend Vite dev server on port 5173):
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Running Automated Integration Tests

With PostgreSQL running and `server/.env` configured:

```bash
cd server
npm test
```

---

## REST API Documentation

All protected endpoints require `Authorization: Bearer <token>`. The active `shopId` is derived strictly from the authenticated user's membership and is never trusted from client input.

### Authentication
- `POST /api/auth/register` — Register a new seller and create their shop + default categories
- `POST /api/auth/login` — Authenticate seller and receive JWT + shop info
- `GET /api/auth/me` — Fetch current authenticated user and shop context
- `POST /api/auth/forgot-password` — Generate a password reset token
- `POST /api/auth/reset-password` — Reset password using a valid token

### Books & Variants
- `GET /api/books` — List seller's books (`search`, `language`, `categoryId`, `stockStatus`, `sort`, `page`, `limit`)
- `POST /api/books` — Create a book with cover image (`multipart/form-data`) and language variants
- `GET /api/books/:id` — Get single book details with variants and recent stock movements
- `PUT /api/books/:id` — Update book details, cover image, and variants
- `DELETE /api/books/:id` — Soft-archive book (preserves historical sales)
- `POST /api/books/:id/variants` — Add a language variant to an existing book
- `PUT /api/variants/:id` — Update variant pricing, ISBN/SKU, or threshold
- `PATCH /api/variants/:id/stock` — Quick stock update (`add`, `subtract`, `set`) with audit movement
- `GET /api/variants/:id/movements` — Fetch stock movement history for a variant

### Sales
- `POST /api/sales` — Complete a sale atomically (`items`, `discount`, `paymentMethod`, optional customer info)
- `POST /api/sales/voice-parse` — Parse a voice/text command (`transcript`, `cartQuantities`) against the authenticated seller's inventory without modifying stock
- `GET /api/sales` — List completed/adjusted sales (`period`, `startDate`, `endDate`, `paymentMethod`, `search`, `page`)
- `GET /api/sales/:id` — Get full sale receipt details and adjustment logs
- `POST /api/sales/:id/cancel` — Cancel a sale and restore remaining stock
- `POST /api/sales/:id/return` — Return specific sale items and restore stock

### Dashboard, Reports & Export
- `GET /api/dashboard/summary` — Summary cards, daily closing summary, recent sales, top sellers, low stock alerts
- `GET /api/dashboard/sales-chart` — Sales chart series (`range=daily|weekly|monthly`)
- `GET /api/reports/sales` — Sales analytics (`period`, `startDate`, `endDate`, `paymentMethod`)
- `GET /api/reports/inventory` — Inventory valuation and stock status report
- `GET /api/reports/export` — Download Excel `.xlsx` (`type=sales|sales_items|inventory`)

### Categories & Settings
- `GET /api/categories` | `POST /api/categories` | `PUT /api/categories/:id` | `DELETE /api/categories/:id`
- `GET /api/settings` | `PUT /api/settings`
