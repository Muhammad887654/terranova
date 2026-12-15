import { createHash, timingSafeEqual } from "crypto";

const IS_PROD = process.env.MIDTRANS_IS_PRODUCTION === "true";
const SNAP_URL = IS_PROD
  ? "https://app.midtrans.com/snap/v1/transactions"
  : "https://app.sandbox.midtrans.com/snap/v1/transactions";

function serverKey() {
  const k = process.env.MIDTRANS_SERVER_KEY;
  if (!k) throw new Error("MIDTRANS_SERVER_KEY belum diatur");
  return k;
}

export async function createSnapTransaction(input: {
  orderId: string;
  grossAmount: number;
  customer: { name?: string | null; email: string; phone?: string | null };
  itemName: string;
  expiryMinutes?: number;
}) {
  const res = await fetch(SNAP_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: "Basic " + Buffer.from(serverKey() + ":").toString("base64"),
    },
    body: JSON.stringify({
      transaction_details: { order_id: input.orderId, gross_amount: input.grossAmount },
      item_details: [
        { id: input.orderId, price: input.grossAmount, quantity: 1, name: input.itemName.slice(0, 50) },
      ],
      customer_details: {
        first_name: input.customer.name ?? "Traveler",
        email: input.customer.email,
        phone: input.customer.phone ?? undefined,
      },
      expiry: { unit: "minutes", duration: input.expiryMinutes ?? 60 },
    }),
  });
  if (!res.ok) throw new Error(`Midtrans error ${res.status}: ${await res.text()}`);
  return (await res.json()) as { token: string; redirect_url: string };
}

/** signature_key = SHA512(order_id + status_code + gross_amount + serverKey) */
export function verifySignature(p: {
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
}) {
  const expected = createHash("sha512")
    .update(p.order_id + p.status_code + p.gross_amount + serverKey())
    .digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(p.signature_key ?? "");
  return a.length === b.length && timingSafeEqual(a, b);
}
