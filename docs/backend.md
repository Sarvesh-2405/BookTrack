# Backend Architecture & API Reference

The backend lives in `server/` and is built with **Node.js**, **Express.js** (JavaScript), and **Prisma ORM**.

---

## Core Packages (`server/package.json`)

| Package | Purpose |
|---|---|
| `express` | REST API routing and HTTP middleware |
| `@prisma/client` / `prisma` | Type-safe PostgreSQL query builder, transactions, and migrations |
| `jsonwebtoken` | Stateless JWT authentication tokens |
| `bcrypt` | Password hashing (salted cost factor 10) |
| `zod` | Request body validation schemas (`server/src/validators/`) |
| `multer` | Multipart file upload handling in memory |
| `sharp` | Resizes uploaded cover images (`max 640×880`) and converts to `.webp` (quality `82`) |
| `exceljs` | Generates formatted `.xlsx` spreadsheets for Sales, Detailed Items, and Inventory |
| `helmet` | Sets security HTTP headers (configured with `crossOriginResourcePolicy: 'cross-origin'` for `/uploads`) |
| `cors` | Allows frontend origin (`CLIENT_URL`) |
| `morgan` | HTTP request logging |
| `dotenv` | Loads `server/.env` |

---

## Folder Structure (`server/src/`)

- `config/env.js` — Reads `PORT`, `NODE_ENV`, `CLIENT_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `MAX_UPLOAD_SIZE_MB`.
- `config/prisma.js` — Shared `PrismaClient` instance.
- `middleware/auth.js` — `authenticate` verifies the `Bearer <token>` JWT, loads the user and their active `ShopMember`, and attaches `req.user`, `req.shop`, `req.shopId`, and `req.shopRole`. Also exports `authorizeRoles(...roles)` for multi-staff role checks (`OWNER`, `MANAGER`, `STAFF`). **Never trusts a `shopId` sent by the client.**
- `middleware/validate.js` — Runs Zod schemas and forwards clean `AppError` responses.
- `middleware/upload.js` — Multer memory storage (`<= 5 MB`, JPEG/PNG/WebP/GIF only) + `optimizeAndSaveCover()` saving `.webp` covers into `server/uploads/`.
- `middleware/errorHandler.js` — Uniform JSON error formatter for `AppError`, Multer errors, Prisma initialization errors (`P1000` / missing DB), and Prisma constraint errors (`P2002`, `P2025`, `P2021`).
- `services/` — Business logic & atomic PostgreSQL transactions (`authService`, `bookService`, `saleService`, `voiceService`, `dashboardService`, `reportService`, `categoryService`, `settingsService`).
- `controllers/` & `routes/` — Thin HTTP adapters mapping Express routes to services.
- `app.js` & `server.js` — Express app setup, static `/uploads` serving, `/api/health`, and graceful shutdown on `SIGINT`/`SIGTERM`.

---

## Key Backend Design Patterns

### 1. Multi-Tenant Data Isolation
Every query in `bookService`, `saleService`, `voiceService`, `dashboardService`, `reportService`, and `categoryService` filters strictly by `req.shopId` derived from the verified JWT's `ShopMember` record. Seller A can never read, edit, sell, or export Seller B's books or sales.

### 2. Atomic Sales & Oversell Prevention (`saleService.js`)
Inside `prisma.$transaction`:
1. Duplicate `variantId` items in a cart are merged.
2. Each `BookVariant` is verified to belong to `req.shopId` and not be archived.
3. Stock is decremented atomically with:
   ```js
   tx.bookVariant.updateMany({
     where: { id: variant.id, shopId, stockQuantity: { gte: reqItem.quantity } },
     data: { stockQuantity: { decrement: reqItem.quantity } },
   });
   ```
   If `count === 0`, the transaction aborts with a clear insufficient-stock error.
4. `Sale` and `SaleItem` records store snapshots (`bookTitleSnapshot`, `authorSnapshot`, `languageSnapshot`, `editionSnapshot`, `unitPrice`), ensuring historical receipts stay accurate even if the book is edited or archived later.
5. `StockMovement` logs the deduction (`SALE`, negative quantity).

### 3. Voice Command Parsing & Matching (`voiceService.js`)
`POST /api/sales/voice-parse` is **read-only**:
- `parseVoiceTranscript()` normalizes English, Hindi, Marathi, Devanagari digits (`१`, `२`, `३`), and Hinglish number/language words (`ek`, `do`, `teen`, `hindi`, `marathi`, `english`, etc.) and strips action words (`sell`, `add`, `becho`, `dalo`, `cart`, `books`).
- `matchVoiceCommand()` queries only `where: { shopId, archivedAt: null }`, ranks titles using exact, substring, phonetic (`ee->i`, `oo->u`, `aa->a`), and Levenshtein fuzzy matching, checks `stockQuantity` against `requestedQuantity + inCartQuantity`, and returns `MATCHED`, `MULTIPLE_MATCHES`, `LANGUAGE_UNAVAILABLE`, `INSUFFICIENT_STOCK`, `NOT_FOUND`, or `INVALID_COMMAND`.

---

## REST API Endpoints

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Creates `User`, `Shop`, `ShopMember` (`OWNER`), and 9 default categories in one transaction.
- `POST /api/auth/login` — Verifies password with `bcrypt` and returns JWT + user + shop.
- `GET /api/auth/me` — Returns current user & shop context (authenticated).
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` — Token-based password reset (returns `devResetToken` when `NODE_ENV !== 'production'`).

### Books & Variants (`/api/books`, `/api/variants`)
- `GET /api/books` — Search (`title`, `author`, `isbn`, `sku`), filter (`categoryId`, `language`, `stockStatus`), sort, and paginate.
- `POST /api/books` — Multipart upload (`coverImage`) + `variants` JSON array.
- `GET /api/books/:id` — Book details, variants, and recent `stock_movements`.
- `PUT /api/books/:id` — Update book, replace/remove cover, add/update variants (logs stock differences).
- `DELETE /api/books/:id` — Soft-archives (`archivedAt = new Date()`) without deleting past sales.
- `POST /api/books/:id/variants` — Add another language variant.
- `PUT /api/variants/:id` — Update variant pricing/metadata/threshold.
- `PATCH /api/variants/:id/stock` — Quick stock update (`add`, `subtract`, `set`) with `StockMovement` audit log.
- `GET /api/variants/:id/movements` — Stock movement history for a variant.

### Sales (`/api/sales`)
- `POST /api/sales/voice-parse` — Parse speech/text command against seller's inventory (never modifies stock).
- `POST /api/sales` — Complete sale atomically and return receipt payload.
- `GET /api/sales` — Filter by `period` (`today`, `yesterday`, `7d`, `30d`, `custom`, `all`), `paymentMethod`, `status`, `search`, `page`.
- `GET /api/sales/:id` — Full sale receipt & adjustment history.
- `POST /api/sales/:id/cancel` — Cancels sale, restores remaining stock, logs `CANCELLATION` and `SaleAdjustment`.
- `POST /api/sales/:id/return` — Partial/full item return, restores stock, updates `returnedQuantity` and sale status (`PARTIALLY_RETURNED` / `RETURNED`).

### Dashboard, Reports, Categories & Settings
- `GET /api/dashboard/summary` & `GET /api/dashboard/sales-chart` (`daily` | `weekly` | `monthly`)
- `GET /api/reports/sales`, `GET /api/reports/inventory`, `GET /api/reports/export` (`type=sales|sales_items|inventory`)
- `GET/POST/PUT/DELETE /api/categories`
- `GET/PUT /api/settings`
