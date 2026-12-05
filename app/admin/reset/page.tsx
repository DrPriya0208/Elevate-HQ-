import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { PASSWORD_MIN, resetTokenIsValid, twoFactorEnabled } from "@/lib/twoFactor";
import AuthCard from "../AuthCard";
import ResetForm from "./ResetForm";

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const session = await auth();
  if (session?.user) redirect("/admin");
  const { token = "" } = await searchParams;

  if (!(await resetTokenIsValid(token))) {
    return (
      <AuthCard title="Link expired">
        <p className="text-sm text-slate">This reset link has expired or was already used. Each link works once, for 30 minutes.</p>
        <Link href="/admin/forgot" className="btn btn-navy mt-6 w-full">Send a new link</Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Choose a new password">
      <ResetForm token={token} needsCode={twoFactorEnabled()} minLength={PASSWORD_MIN} />
    </AuthCard>
  );
}
