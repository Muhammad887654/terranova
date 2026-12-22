import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main style={{ display: "grid", minHeight: "100vh", placeItems: "center" }}>
      <SignUp fallbackRedirectUrl="/index.html" />
    </main>
  );
}
