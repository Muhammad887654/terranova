# TERRANOVA – Starter Backend

Fondasi backend MVP (Tourism module) sesuai PRD: katalog paket, booking dengan
kontrol kapasitas, pembayaran Midtrans, webhook, dan RBAC.

## Menjalankan
```bash
npm install
cp .env.example .env.local     # isi DATABASE_URL, AUTH_*, MIDTRANS_*
npm run db:migrate             # buat tabel
npm run db:seed                # data contoh (opsional)
npm run dev
```

## Endpoint
| Method | Path | Keterangan |
|---|---|---|
| GET | /api/packages | Filter: province, tier, minPrice, maxPrice, date, guests |
| POST | /api/bookings | Butuh login. Body: packageId, date, guests, notes? |
| POST | /api/webhooks/midtrans | Atur sebagai Payment Notification URL di dashboard Midtrans |

## Cloudflare Pages
Untuk men-deploy UI HTML statis:

```bash
npm run build:pages
npx wrangler pages deploy public --project-name=terranova
```

Di dashboard Cloudflare Pages, gunakan build command `npm run build:pages` dan build
output directory `public`. Deployment ini hanya memuat UI statis. Backend Next.js
(`/api/*`, database, Auth.js, dan Midtrans) bukan bagian dari output Pages ini dan
harus dijalankan/deploy secara terpisah atau diadaptasi ke runtime Workers/Pages
Functions sebelum UI dapat memanggilnya.

## Neon PostgreSQL
Backend Next.js menggunakan `@neondatabase/serverless`. Salin `.env.example` ke
`.env.local`, lalu isi `DATABASE_URL` dengan **pooled connection string** Neon yang
benar. Pastikan URL menyertakan `sslmode=require`. Jangan commit `.env.local`,
connection string, atau credential ke repository.

Setel secret yang sama pada runtime backend/deployment, lalu jalankan migrasi:

```bash
npm run db:migrate
npm run db:seed
npm run dev
```

Health check database tersedia di `GET /api/health/db`.

Catatan: Cloudflare Pages UI statis tidak menjalankan backend Next.js ini. Backend
perlu dijalankan/deploy terpisah pada runtime Node.js yang mendukung WebSocket
driver Neon atau diadaptasi ke Pages Functions/Workers dengan kompatibilitas yang
sesuai. Neon connection string dan credential lainnya harus tetap server-side.

## Catatan penting
- Webhook memverifikasi `signature_key` dan nominal; pemrosesan idempoten.
- Kapasitas dikunci dengan `SELECT ... FOR UPDATE` dan dikembalikan saat pembayaran gagal/kedaluwarsa.
- Komisi 15% dihitung di `src/lib/pricing.ts` (ubah via `COMMISSION_RATE`).
- Belum ada: UI, dashboard host, Harvest Box, langganan, notifikasi, i18n (lihat roadmap PRD).
- Kode belum dijalankan terhadap database/Midtrans nyata; uji di sandbox sebelum dipakai.
