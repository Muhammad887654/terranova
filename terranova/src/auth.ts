import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import { query } from "@/lib/db";

export type Role = "traveler" | "host" | "investor" | "admin";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  session: { strategy: "jwt" },
  callbacks: {
    /** Buat user baru (peran default traveler) saat login pertama. */
    async signIn({ user }) {
      if (!user.email) return false;
      await query(
        `INSERT INTO users (email, name) VALUES ($1, $2) ON CONFLICT (email) DO NOTHING`,
        [user.email, user.name ?? null],
      );
      return true;
    },
    async jwt({ token }) {
      if (token.email) {
        const [u] = await query<{ id: string; role: Role }>(
          `SELECT id, role FROM users WHERE email = $1 AND deleted_at IS NULL`,
          [token.email],
        );
        if (u) {
          token.uid = u.id;
          token.role = u.role;
        }
      }
      return token;
    },
    async session({ session, token }) {
      (session.user as any).id = token.uid;
      (session.user as any).role = token.role;
      return session;
    },
  },
});

/** Pakai di route handler: kembalikan session atau lempar Response 401/403. */
export async function requireRole(...roles: Role[]) {
  const session = await auth();
  const user = session?.user as { id?: string; role?: Role; email?: string; name?: string } | undefined;
  if (!user?.id) throw new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  if (roles.length && !roles.includes(user.role as Role))
    throw new Response(JSON.stringify({ error: "Forbidden" }), { status: 403 });
  return user as { id: string; role: Role; email: string; name?: string };
}
