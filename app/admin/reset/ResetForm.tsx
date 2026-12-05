"use client";

import { useActionState, useState } from "react";
import { Icon } from "@/components/icons";
import { resetPasswordAction } from "@/lib/actions";
import { submitWithoutReset } from "@/lib/submitWithoutReset";
import type { FormState } from "@/lib/types";

export default function ResetForm({ token, needsCode, minLength }: { token: string; needsCode: boolean; minLength: number }) {
  const [state, action, pending] = useActionState<FormState, FormData>(resetPasswordAction, undefined);
  const [show, setShow] = useState(false);

  return (
    <form action={action} onSubmit={(e) => submitWithoutReset(e, action)} className="space-y-5">
      <input type="hidden" name="token" value={token} />
      <div>
        <label htmlFor="password" className="label">New password</label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            required
            minLength={minLength}
            autoComplete="new-password"
            className="field pr-12"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            aria-controls="password confirm"
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-md text-slate transition-colors hover:text-navy"
          >
            <Icon name={show ? "eye-off" : "eye"} className="h-5 w-5" />
          </button>
        </div>
        <p className="mt-1.5 text-sm text-slate">At least {minLength} characters. A short sentence is easy to remember.</p>
      </div>
      <div>
        <label htmlFor="confirm" className="label">Type it again</label>
        <input id="confirm" name="confirm" type={show ? "text" : "password"} required minLength={minLength} autoComplete="new-password" className="field" />
      </div>
      {needsCode && (
        <div>
          <label htmlFor="code" className="label">6-digit code</label>
          <input
            id="code"
            name="code"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\s*(\d\s*){6}"
            maxLength={9}
            required
            className="field text-center text-2xl tracking-[0.3em] tabular-nums"
          />
          <p className="mt-1.5 text-sm text-slate">From the Elevate HQ entry in your authenticator app.</p>
        </div>
      )}
      {state?.error && (
        <p role="alert" className="rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-navy w-full disabled:opacity-60">
        {pending ? "Saving…" : "Save new password"}
      </button>
    </form>
  );
}
