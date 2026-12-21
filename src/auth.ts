import { auth, clerkClient } from "@clerk/nextjs/server";
import { query } from "@/lib/db";

export type Role = "traveler" | "host" | "investor" | "admin";

const roles: Role[] = ["traveler", "host", "investor", "admin"];

export async function requireRole(...allowedRoles: Role[]) {
  const { userId } = await auth();
  if (!userId) throw new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });

  const clerk = await clerkClient();
  const clerkUser = await clerk.users.getUser(userId);
  const primaryEmail = clerkUser.emailAddresses.find(
    (email) => email.id === clerkUser.primaryEmailAddressId,
  )?.emailAddress ?? clerkUser.emailAddresses[0]?.emailAddress;
  if (!primaryEmail) throw new Response(JSON.stringify({ error: "User email unavailable" }), { status: 401 });

  const [appUser] = await query<{ id: string; role: Role }>(
    `INSERT INTO users (clerk_id, email, name)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE
     SET clerk_id = EXCLUDED.clerk_id,
         name = COALESCE(EXCLUDED.name, users.name)
     RETURNING id, role`,
    [userId, primaryEmail, clerkUser.fullName ?? null],
  );

  const metadataRole = clerkUser.publicMetadata.role;
  const role = typeof metadataRole === "string" && roles.includes(metadataRole as Role)
    ? metadataRole as Role
    : appUser.role;

  if (allowedRoles.length && !allowedRoles.includes(role))
    throw new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });

  return { id: appUser.id, role, email: primaryEmail, name: clerkUser.fullName };
}
