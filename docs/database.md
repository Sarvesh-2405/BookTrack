# Database Architecture (PostgreSQL + Prisma)

BookTrack uses **PostgreSQL** managed through **Prisma ORM** (`server/prisma/schema.prisma`).

---

## Entity-Relationship Overview

```text
users ──< shop_members >── shops
  │                          │
  └──(owner)─────────────────┤
                             ├──< categories ──< books ──< book_variants
                             ├──< sales ──< sale_items       │
                             │      └──< sale_adjustments    │
                             └──< stock_movements ───────────┘
```

---

## Tables & Purpose

### 1. `users`
Stores seller/staff login credentials.
- `id` (UUID PK), `name`, `email` (unique), `password_hash`, `reset_token_hash`, `reset_token_expires_at`, `created_at`, `updated_at`.

### 2. `shops`
Represents an independent book stall or shop.
- `id` (UUID PK), `owner_user_id` (FK -> `users.id`), `shop_name`, `contact_number`, `address`, `currency` (default `'INR'`), `default_low_stock_threshold` (default `5`).

### 3. `shop_members`
Connects users to shops with a role (`ShopRole`: `OWNER`, `MANAGER`, `STAFF`) and `is_active`.
- Unique constraint on `(shop_id, user_id)`.
- Prepared for future multi-staff accounts under one shop.

### 4. `categories`
Shop-specific book categories (default 9 seeded on registration: Spiritual, Religious, Educational, Fiction, Biography, Self-help, Competitive Exams, Children's Books, Other).
- Unique constraint on `(shop_id, name)`.

### 5. `books`
Represents a main book title belonging to a shop (`shop_id`).
- `title`, `author`, `description`, `cover_image`, `category_id`, `archived_at`.
- Soft-archived via `archived_at` so past sales are never broken.

### 6. `book_variants`
Stores independent language/edition variants of a book.
- `shop_id`, `book_id`, `language`, `edition`, `isbn`, `sku`, `selling_price` (`Decimal(12,2)`), `purchase_cost` (`Decimal(12,2)?`), `stock_quantity` (`Int`), `low_stock_threshold` (`Int`), `is_archived`.
- Indexed on `(shop_id, book_id)`, `(shop_id, language)`, `(shop_id, isbn)`, and `(shop_id, stock_quantity)`.

### 7. `sales`
Stores completed, partially returned, returned, or cancelled stall transactions.
- `shop_id`, `sold_by_user_id`, `receipt_number` (unique per shop: `BT-YYYYMMDD-XXXXXX`), `customer_name`, `customer_phone`, `subtotal`, `discount`, `total_amount`, `payment_method` (`CASH`, `UPI`, `CARD`, `OTHER`), `status` (`COMPLETED`, `CANCELLED`, `PARTIALLY_RETURNED`, `RETURNED`), `cancelled_at`, `cancel_reason`.

### 8. `sale_items`
Stores line items with **immutable snapshots** (`book_title_snapshot`, `author_snapshot`, `language_snapshot`, `edition_snapshot`, `unit_price`, `quantity`, `returned_quantity`, `subtotal`).
- Uses `onDelete: Restrict` on `book` and `variant` so books with historical sales cannot be hard-deleted.

### 9. `sale_adjustments`
Audit records for cancellations (`CANCEL`) and item returns (`RETURN`), storing `refund_amount`, `reason`, `performed_by_user_id`, and `items_json`.

### 10. `stock_movements`
Complete ledger of every inventory change (`INITIAL`, `RESTOCK`, `SALE`, `RETURN`, `CANCELLATION`, `ADJUSTMENT`), recording signed `quantity`, `previous_quantity`, `new_quantity`, `reference_id`, and `notes`.

---

## Migrations & Seeding

- Migration SQL: `server/prisma/migrations/20261202000000_init/migration.sql`
- Seed script: `server/prisma/seed.js` (idempotent; checks existing user emails before inserting)
- Commands (run inside `server/`):
  ```powershell
  npx prisma generate       # Regenerate Prisma Client after schema edits
  npx prisma migrate deploy # Apply pending migrations to PostgreSQL
  npm run prisma:seed       # Seed 2 sample shops, books, and sales
  ```
