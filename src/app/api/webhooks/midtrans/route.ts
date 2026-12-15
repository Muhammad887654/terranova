import { NextRequest, NextResponse } from "next/server";
import { query, withTx } from "@/lib/db";
import { verifySignature } from "@/lib/midtrans";

export async function POST(req: NextRequest) {
  const p = await req.json();

  // Tolak notifikasi yang tanda tangannya tidak valid.
  if (!p?.order_id || !verifySignature(p)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const [b] = await query<{ id: string; status: string; total_idr: string }>(
    `SELECT id, status, total_idr FROM bookings WHERE code = $1`,
    [p.order_id],
  );
  if (!b) return NextResponse.json({ ok: true }); // order lain / tidak dikenal
  if (Number(b.total_idr) !== Math.round(Number(p.gross_amount)))
    return NextResponse.json({ error: "Amount mismatch" }, { status: 422 });

  const ts: string = p.transaction_status;
  const paid = ts === "settlement" || (ts === "capture" && p.fraud_status === "accept");
  const failed = ["deny", "cancel", "expire", "failure"].includes(ts);

  await withTx(async (c) => {
    await c.query(
      `UPDATE payments SET status = $2, raw_payload = $3, updated_at = now() WHERE provider_ref = $1`,
      [p.order_id, paid ? "paid" : failed ? "failed" : "pending", p],
    );

    // Idempotent: hanya proses booking yang masih pending.
    if (paid) {
      await c.query(
        `UPDATE bookings SET status = 'confirmed', updated_at = now() WHERE id = $1 AND status = 'pending'`,
        [b.id],
      );
    } else if (failed) {
      const { rows } = await c.query(
        `UPDATE bookings SET status = $2, updated_at = now()
          WHERE id = $1 AND status = 'pending' RETURNING slot_id, guests`,
        [b.id, ts === "expire" ? "expired" : "cancelled"],
      );
      if (rows[0]) {
        await c.query(`UPDATE availability_slots SET booked = booked - $1 WHERE id = $2`, [rows[0].guests, rows[0].slot_id]);
      }
    }
  });

  return NextResponse.json({ ok: true });
}
