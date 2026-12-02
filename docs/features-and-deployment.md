# Features, Testing, Image Storage & Deployment

---

## 1. Voice-Based Book Sales

- **How it works:**
  1. Seller taps the **Mic (`Voice`)** button on **Books** or **Sale**.
  2. Browser `SpeechRecognition` / `webkitSpeechRecognition` captures speech in **English / Hinglish (`en-IN`)**, **Hindi (`hi-IN`)**, or **Marathi (`mr-IN`)** (with automatic manual text fallback if unsupported).
  3. Frontend sends `{ transcript, cartQuantities }` to `POST /api/sales/voice-parse`.
  4. Backend matches the book/language strictly inside the authenticated seller's `shopId` and checks `stockQuantity - inCartQuantity`.
  5. Seller reviews the **Confirmation Card** (can adjust quantity or pick from multiple matches) and clicks **Confirm & Add** or **+ Add Another**.
- **Safety Guarantees:** Voice commands **never** deduct stock or complete a sale automatically. Stock is deducted only when the seller taps **Complete Sale**.

---

## 2. Book Cover Images: File Upload vs Web Image URLs

### How BookTrack Currently Handles Images
- When you upload a cover image in `BookFormModal`, [upload.js](file:///e:/BookTrack/server/src/middleware/upload.js) processes it with **Sharp**:
  - Resizes it to fit within `640 × 880` pixels.
  - Converts and compresses it to `.webp` (quality `82`).
  - Saves it in `server/uploads/` and stores `/uploads/cover-...webp` in PostgreSQL.
- **Storage footprint:** A typical 2–4 MB phone photo is compressed down to **30–80 KB** (~50 MB for 1,000 books).

### Should You Use Uploaded Files or Web URLs?

| Factor | Local Upload (Current) | External Web URL (`https://...`) |
|---|---|---|
| **Server Disk Space** | ~30–80 KB per book (compressed WebP) | **0 bytes** on server (only URL text in DB) |
| **Load Speed at Book Stall** | Very fast (served from local server/LAN) | Depends on internet & third-party server speed |
| **Reliability** | Always available as long as your server runs | Breaks if the external site deletes or blocks hotlinking |
| **Offline / Weak Data** | Works on local Wi-Fi without internet | Fails or loads slowly on poor mobile signal |

> Note: [formatters.js](file:///e:/BookTrack/client/src/utils/formatters.js) (`getBookCoverUrl`) already passes through `http://` and `https://` URLs. If you want, we can also add an **"Or paste Image URL"** field alongside the file uploader in `BookFormModal` so sellers can choose either option per book.

---

## 3. Automated Testing (`server/tests/`)

Run all tests from `server/`:

```powershell
cd e:\BookTrack\server
npm test
```

Test files:
- `tests/api.test.js` — Full PostgreSQL integration tests: seller registration, login, multi-variant book creation & search, oversell prevention, atomic stock deduction, sales history, `.xlsx` Excel export, Seller A / Seller B isolation, and voice-parse isolation.
- `tests/auth.test.js` — Unit test for `POST /api/auth/register` transaction and default categories.
- `tests/voice.test.js` — Unit tests for English, Hindi, Marathi, and Hinglish transcript parsing, fuzzy title matching, and stock checks.

---

## 4. Environment & Deployment Checklist

1. **Environment (`server/.env`):**
   - Set a strong random `JWT_SECRET`.
   - Set `NODE_ENV=production` and `CLIENT_URL=https://your-domain.com`.
   - Set `DATABASE_URL` to your PostgreSQL instance.
2. **Database:**
   - Run `npx prisma migrate deploy`.
3. **Frontend Build:**
   - Run `npm run build` in `client/` to generate static assets in `client/dist/`.
   - In production, serve `client/dist/` via Nginx/CDN or Express static middleware and ensure HTTPS is enabled (required by browsers for Web Speech API microphone access on non-`localhost` domains).
4. **Uploads Backup:**
   - Back up `server/uploads/` alongside PostgreSQL backups if storing covers locally (or migrate cover storage to S3/Cloud Storage).
