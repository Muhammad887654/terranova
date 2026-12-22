import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { z } from "zod";
import { requireRole } from "@/auth";
import { query, withTx } from "@/lib/db";
import { releaseBooking } from "@/lib/bookings";
import { calcBookingAmounts } from "@/lib/pricing";
import { createSnapTransaction } from "@/lib/midtrans";
import { sendBookingConfirmation } from "@/lib/resend";

const Body = z.object({
  packageId: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  guests: z.number().int().min(1).max(50),
  notes: z.string().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const user = await requireRole("traveler", "investor", "host", "admin");
    const body = Body.safeParse(await req.json());
    if (!body.success) return NextResponse.json({ error: body.error.flatten() }, { status: 400 });
    const { packageId, date, guests, notes } = body.data;

    // 1) Kunci slot, cek kapasitas, buat booking (atomik).
    const booking = await withTx(async (c) => {
      const { rows } = await c.query(
        `SELECT s.id AS slot_id, s.capacity, s.booked, p.price_idr, p.max_guests, p.title
           FROM availability_slots s JOIN packages p ON p.id = s.package_id
          WHERE s.package_id = $1 AND s.slot_date = $2 AND p.published
          FOR UPDATE OF s`,
        [packageId, date],
      );
      const slot = rows[0];
      if (!slot) throw new Response(JSON.stringify({ error: "Slot tidak tersedia" }), { status: 404 });
      if (guests > slot.max_guests)
        throw new Response(JSON.stringify({ error: "Melebihi batas peserta paket" }), { status: 422 });
      if (slot.capacity - slot.booked < guests)
        throw new Response(JSON.stringify({ error: "Kapasitas tidak cukup" }), { status: 409 });

      const amounts = calcBookingAmounts(Number(slot.price_idr), guests);
      const code = "TRN-" + randomBytes(6).toString("hex").toUpperCase();

      await c.query(`UPDATE availability_slots SET booked = booked + $1 WHERE id = $2`, [guests, slot.slot_id]);
      const ins = await c.query(
        `INSERT INTO bookings (code, user_id, package_id, slot_id, guests, total_idr, commission_idr, host_payout_idr, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id, code`,
        [code, user.id, packageId, slot.slot_id, guests, amounts.total, amounts.commission, amounts.hostPayout, notes ?? null],
      );
      return { ...ins.rows[0], total: amounts.total, title: slot.title as string };
    });

    // 2) Buat transaksi Midtrans (di luar transaksi DB).
    try {
      const snap = await createSnapTransaction({
        orderId: booking.code,
        grossAmount: booking.total,
        customer: { name: user.name, email: user.email },
        itemName: booking.title,
      });
      await query(
        `INSERT INTO payments (booking_id, provider_ref, snap_token, amount_idr) VALUES ($1,$2,$3,$4)`,
        [booking.id, booking.code, snap.token, booking.total],
      );
      try {
        await sendBookingConfirmation({
          to: user.email,
          customerName: user.name ?? "Traveler",
          bookingCode: booking.code,
          packageName: booking.title,
          totalIdr: booking.total,
          redirectUrl: snap.redirect_url,
        });
      } catch (e) {
        console.error("[bookings.POST][resend]", e);
      }
      return NextResponse.json({ bookingId: booking.id, code: booking.code, snapToken: snap.token, redirectUrl: snap.redirect_url }, { status: 201 });
    } catch (e) {
      await releaseBooking(booking.id, "cancelled"); // gagal bayar -> kembalikan kapasitas
      throw e;
    }
  } catch (e) {
    if (e instanceof Response) return e;
    console.error("[bookings.POST]", e);
    return NextResponse.json({ error: "Terjadi kesalahan" }, { status: 500 });
  }
}
