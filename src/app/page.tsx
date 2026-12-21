import { SignInButton, UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";

export default async function HomePage() {
  const { userId } = await auth();
  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Terranova</h1>
      {!userId ? (
        <SignInButton mode="modal" />
      ) : (
        <UserButton />
      )}
    </main>
  );
}
