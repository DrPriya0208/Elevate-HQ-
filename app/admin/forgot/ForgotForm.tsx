"use client";

import Link from "next/link";
import { useActionState } from "react";
import Turnstile from "@/components/Turnstile";
import { forgotPasswordAction } from "@/lib/actions";
import { submitWithoutReset } from "@/lib/submitWithoutReset";
import type { ForgotState } from "@/lib/types";

export default function ForgotForm() {
  const [state, action, pending] = useActionState<ForgotState, FormData>(forgotPasswordAction, undefined);

  if (state?.sent) {
    return (
      <div className="space-y-5 text-sm">
        <p role="status" className="rounded-md border border-gold bg-white px-4 py-3 text-ink">
          If that is the admin email, a reset link is on its way to the admin inbox. It works for 30 minutes. Check the spam folder if it does not arrive.
        </p>
        <p className="text-center">
          <Link href="/admin/login" className="text-slate underline underline-offset-4 hover:text-navy">Back to sign in</Link>
        </p>
      </div>
    );
  }

  return (
    <form action={action} onSubmit={(e) => submitWithoutReset(e, action)} className="space-y-5">
      <p className="text-sm text-slate">Enter the admin email. We will send a link to choose a new password.</p>
      <div>
        <label htmlFor="email" className="label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" className="field" />
      </div>
      <Turnstile pending={pending} />
      {state?.error && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-navy w-full disabled:opacity-60">
        {pending ? "Sending…" : "Send reset link"}
      </button>
      <p className="text-center text-sm">
        <Link href="/admin/login" className="text-slate underline underline-offset-4 hover:text-navy">Back to sign in</Link>
      </p>
    </form>
  );
}
