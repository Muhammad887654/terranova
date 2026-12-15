import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { query } from "@/lib/db";

const Filter = z.object({
  province: z.string().optional(),
  tier: z.enum(["LITE", "PLUS", "ELITE"]).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  guests: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).default(0),
});

export async function GET(req: NextRequest) {
  const parsed = Filter.safeParse(Object.fromEntries(req.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const f = parsed.data;

  const where: string[] = ["p.published", "f.published"];
  const params: unknown[] = [];
  const add = (sql: string, v: unknown) => { params.push(v); where.push(sql.replace("?", `$${params.length}`)); };

  if (f.province) add("f.province = ?", f.province);
  if (f.tier) add("p.tier = ?", f.tier);
  if (f.minPrice !== undefined) add("p.price_idr >= ?", f.minPrice);
  if (f.maxPrice !== undefined) add("p.price_idr <= ?", f.maxPrice);
  if (f.date) {
    params.push(f.date, f.guests);
    where.push(
      `EXISTS (SELECT 1 FROM availability_slots s WHERE s.package_id = p.id
               AND s.slot_date = $${params.length - 1} AND s.capacity - s.booked >= $${params.length})`,
    );
  }
  params.push(f.limit, f.offset);

  const rows = await query(
    `SELECT p.id, p.tier, p.title, p.duration_days, p.price_idr, f.name AS farm, f.slug, f.province, f.images,
            COALESCE((SELECT round(avg(rating),1) FROM reviews r WHERE r.farm_id = f.id), 0) AS rating
       FROM packages p JOIN farms f ON f.id = p.farm_id
      WHERE ${where.join(" AND ")}
      ORDER BY p.created_at DESC
      LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return NextResponse.json({ data: rows });
}
