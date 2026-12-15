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

## Catatan penting
- Webhook memverifikasi `signature_key` dan nominal; pemrosesan idempoten.
- Kapasitas dikunci dengan `SELECT ... FOR UPDATE` dan dikembalikan saat pembayaran gagal/kedaluwarsa.
- Komisi 15% dihitung di `src/lib/pricing.ts` (ubah via `COMMISSION_RATE`).
- Belum ada: UI, dashboard host, Harvest Box, langganan, notifikasi, i18n (lihat roadmap PRD).
- Kode belum dijalankan terhadap database/Midtrans nyata; uji di sandbox sebelum dipakai.
