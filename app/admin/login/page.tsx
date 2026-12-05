import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { emailCodeAvailable } from "@/lib/twoFactor";
import AuthCard from "../AuthCard";
import LoginForm from "./LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const session = await auth();
  if (session?.user) redirect("/admin");
  const { reset } = await searchParams;

  return (
    <AuthCard title="Admin sign in">
      {reset === "1" && (
        <p role="status" className="mb-5 rounded-md border border-gold bg-white px-4 py-3 text-sm text-ink">
          Your password has been changed. Sign in with the new one.
        </p>
      )}
      <LoginForm emailCodes={emailCodeAvailable()} />
      <p className="mt-5 text-center text-sm">
        <Link href="/admin/forgot" className="text-slate underline underline-offset-4 hover:text-navy">
          Forgot password?
        </Link>
      </p>
    </AuthCard>
  );
}
