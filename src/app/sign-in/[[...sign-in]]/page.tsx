import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main style={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
      <SignIn fallbackRedirectUrl="/index.html" />
    </main>
  );
}
