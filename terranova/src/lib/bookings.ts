import { withTx } from "@/lib/db";

export async function releaseBooking(bookingId: string, status: "cancelled" | "expired") {
  await withTx(async (c) => {
    const { rows } = await c.query(
      `UPDATE bookings SET status = $2, updated_at = now()
        WHERE id = $1 AND status = 'pending' RETURNING slot_id, guests`,
      [bookingId, status],
    );
    if (rows[0]) {
      await c.query(`UPDATE availability_slots SET booked = booked - $1 WHERE id = $2`, [rows[0].guests, rows[0].slot_id]);
    }
  });
}
