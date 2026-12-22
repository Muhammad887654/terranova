import { Resend } from "resend";

function resendClient() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("RESEND_API_KEY belum diatur");
  return new Resend(apiKey);
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (char) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[char];
  });
}

export async function sendBookingConfirmation(input: {
  to: string;
  customerName: string;
  bookingCode: string;
  packageName: string;
  totalIdr: number;
  redirectUrl: string;
}) {
  const from = process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
  const customerName = escapeHtml(input.customerName);
  const packageName = escapeHtml(input.packageName);
  const bookingCode = escapeHtml(input.bookingCode);
  const total = new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(input.totalIdr);

  const { error } = await resendClient().emails.send({
    from,
    to: input.to,
    subject: `Booking Terranova ${input.bookingCode} menunggu pembayaran`,
    html: `
      <h2>Terima kasih, ${customerName}</h2>
      <p>Booking <strong>${packageName}</strong> berhasil dibuat.</p>
      <p>Kode booking: <strong>${bookingCode}</strong><br/>Total: <strong>${total}</strong></p>
      <p><a href="${escapeHtml(input.redirectUrl)}">Lanjutkan pembayaran</a></p>
      <p>Booking Anda menunggu pembayaran melalui Midtrans.</p>
    `,
  });

  if (error) throw new Error(`Resend error: ${error.message}`);
}
