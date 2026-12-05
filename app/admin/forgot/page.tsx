import { redirect } from "next/navigation";
import { auth } from "@/auth";
import AuthCard from "../AuthCard";
import ForgotForm from "./ForgotForm";

export default async function ForgotPasswordPage() {
  const session = await auth();
  if (session?.user) redirect("/admin");

  return (
    <AuthCard title="Reset password">
      <ForgotForm />
    </AuthCard>
  );
}
