/** Semua nilai uang dalam Rupiah (integer). */
export const COMMISSION_RATE = Number(process.env.COMMISSION_RATE ?? "0.15");

export function calcBookingAmounts(pricePerGuest: number, guests: number) {
  const total = Math.round(pricePerGuest * guests);
  const commission = Math.round(total * COMMISSION_RATE);
  return { total, commission, hostPayout: total - commission };
}
