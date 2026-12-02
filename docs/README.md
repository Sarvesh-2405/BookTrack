# BookTrack Documentation

**BookTrack – Smart Book & Sales Manager** (*Every Book. Every Sale. Every Record.*)

This `docs/` directory explains every layer, technology, file, and design decision in BookTrack.

---

## Documentation Index

| Document | Covers |
|---|---|
| [Backend Architecture & APIs](./backend.md) | Node.js, Express.js, JWT auth, multi-tenant isolation, Multer + Sharp image optimization, Zod validation, ExcelJS exports, Voice parser, and all REST endpoints |
| [Database Architecture & Schema](./database.md) | PostgreSQL, Prisma ORM, all 10 tables, enums, foreign-key safety, price/title snapshots, stock movement audit trail, migrations, and seeding |
| [Frontend Architecture & UI](./frontend.md) | React 18, Vite, Tailwind CSS, React Router, Axios, Recharts, jsPDF, Web Speech API, Contexts, mobile-first layout, and reusable components |
| [Features, Testing & Deployment](./features-and-deployment.md) | Voice-Based Sales workflow, Multi-Seller isolation, Image Upload vs Web URLs, Environment setup, Automated tests, and Production checklist |

---

## High-Level System Architecture

```text
+---------------------------------------------------------------+
|  Browser (Mobile 360px+ / Tablet / Laptop)                    |
|  React 18 + Vite + Tailwind CSS + React Router                |
|  Web Speech API (SpeechRecognition) + jsPDF + Recharts        |
+-------------------------------+-------------------------------+
                                |
                    HTTP / JSON + FormData + Blob
                    Vite Dev Proxy (/api, /uploads)
                                |
+-------------------------------v-------------------------------+
|  Backend API Server (Node.js + Express.js)                    |
|  Auth & Multi-Tenant Middleware (JWT -> req.shopId)           |
|  Zod Validators -> Controllers -> Services                    |
|  Multer + Sharp (WebP covers) | ExcelJS (.xlsx reports)       |
+-------------------------------+-------------------------------+
                                |
                          Prisma ORM Client
                                |
+-------------------------------v-------------------------------+
|  PostgreSQL Database (booktrack)                              |
|  Transactional sales, stock locks, snapshots & audit logs     |
+---------------------------------------------------------------+
```
