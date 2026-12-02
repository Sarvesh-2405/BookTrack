# Frontend Architecture & UI Guide

The frontend lives in `client/` and is built with **React 18** (JavaScript), **Vite**, and **Tailwind CSS**.

---

## Core Packages (`client/package.json`)

| Package | Purpose |
|---|---|
| `react` / `react-dom` | UI rendering |
| `react-router-dom` | Client-side routing (`ProtectedRoute` / `GuestRoute`) |
| `axios` | HTTP client with JWT Bearer interceptor & 401 session cleanup |
| `tailwindcss` | Utility-first styling with custom BookTrack theme tokens |
| `lucide-react` | Crisp icon set across desktop and mobile |
| `recharts` | Sales overview area chart & language-wise sales bar chart |
| `jspdf` | One-click A5 PDF receipt download |

---

## Design System (`client/tailwind.config.js` & `client/src/index.css`)

- **Palette:**
  - `forest` (`#1d402f` – `#2d6547`): Deep forest green primary brand, buttons, active badges
  - `cream` (`#fcfaf5` – `#efe6d0`): Warm cream cards, secondary surfaces, form backgrounds
  - `saffron` (`#f5a623`, `#d9860c`): Muted gold/saffron highlights, active sidebar pill, low-stock accents
  - `charcoal` (`#1f2924`, `#57645d`): High-contrast readable text
  - `surface` (`#f5f5f2`): Light warm grey page background
- **Typography:** `Plus Jakarta Sans` for UI copy and `Fraunces` for brand/receipt headings.
- **Responsive Navigation:**
  - **Mobile (`< 1024px`):** Sticky `Navbar` + fixed 5-tab `MobileBottomNav` (`Home`, `Books`, `Sale`, `History`, `Reports`) + bottom-sheet modals/drawers.
  - **Laptop/Desktop (`>= 1024px`):** Fixed `DesktopSidebar` + multi-column content grid.
  - **Customizable Menu Order:** `NavigationContext` saves custom tab order to `localStorage` (`booktrack_nav_order_v1`) via drag-and-drop or Up/Down buttons in `NavReorderModal` and `SettingsPage`.

---

## Contexts (`client/src/context/`)

- `AuthContext.jsx` — Manages `user`, `shop`, JWT token (`booktrack_token`), login, registration, profile refresh, and logout.
- `CartContext.jsx` — Manages in-progress sale items (`variantId`, `quantity`, `maxStock`), `discount`, `customerName`, `customerPhone`, `paymentMethod`, and live totals. **Never deducts DB stock until checkout completes.**
- `NavigationContext.jsx` — Manages unified short tab labels (`Home`, `Books`, `Sale`, `History`, `Reports`, `Settings`) and user-defined menu ordering.
- `ToastContext.jsx` — Global non-blocking success/error/info notifications.

---

## Pages (`client/src/pages/`)

| Route | Component | Highlights |
|---|---|---|
| `/login`, `/register`, `/forgot-password` | `LoginPage`, `RegisterPage`, `ForgotPasswordPage` | Seller sign-in, shop creation, password reset |
| `/dashboard` | `DashboardPage` | 3-step onboarding card (new shops), 6 summary cards, Daily Closing Summary, Recharts Sales Chart, Recent Sales, Top Selling Books, Low Stock Alerts with 1-tap Restock |
| `/books` | `BooksPage` | Blinkit/Zepto-style 2-column mobile / multi-column desktop grid, Grid/List toggle, Search + Voice mic button, Category pills, mobile Filter bottom sheet, `BookCard` with inline language switcher & `⋮` menu |
| `/quick-sale` | `QuickSalePage` | Fast catalog selection + Voice mic button, desktop persistent `SaleCart`, mobile sticky cart bar + bottom sheet, instant `ReceiptModal` on completion |
| `/sales` | `SalesHistoryPage` | Date presets + custom range, payment filter, search, `SalesTable`, receipt view, Cancel Sale & Return Items workflows |
| `/reports` | `ReportsPage` | Period & custom date analytics, Language-wise BarChart, Most Sold Books, Inventory snapshot, 3 Excel `.xlsx` exports |
| `/settings` | `SettingsPage` | Shop details, currency, default low-stock threshold, custom categories, Menu Feature Order, change password, logout |

---

## Key Components (`client/src/components/`)

- `BookCard.jsx` — Displays cover (`aspect-[3/4]`, `object-contain`), category badge, `⋮` action menu (`Update Stock`, `Edit Book`), inline `LanguageSelector`, single-line language + `StockStatusBadge`, price, and `+ Add` / `QuantitySelector`.
- `BookFormModal.jsx` — Simple 4-field primary form (Title, Category, Language/Price/Stock, Cover) + collapsible `More Details (Optional)` for Author, Description, Edition, Purchase Cost, Low Stock Alert, ISBN, SKU + `Add Variant`.
- `VoiceSaleModal.jsx` — Browser `SpeechRecognition` (`en-IN`, `hi-IN`, `mr-IN`) with pulsing mic animation, live transcript, manual text fallback, disambiguation list for multiple matches, quantity stepper, and stock-checked Confirmation Card (`+ Add Another` & `Confirm & Add`).
- `SaleCart.jsx` — Clean cart list, collapsible `+ Add Customer / Discount (Optional)`, 4 payment buttons (`Cash`, `UPI`, `Card`, `Other`), and `Complete Sale`.
- `ReceiptModal.jsx` — Printable receipt (`@media print`), `jsPDF` A5 PDF download, and WhatsApp share button.
