"use client";

import { useId, useState } from "react";

type Props = {
  source: "newsletter" | "drop";
  drop?: string; // slug of the drop the alert is for
  cta: string; // what the button says: "Join the list", "Notify me"
  hint?: string; // shown under the form until something is submitted
};

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "ok"; text: string }
  | { kind: "error"; text: string };

// Email + button. Posts to /api/subscribe, which saves the address to the house's Square account
// (or reports that it is in test mode, in which case the note here says so too).
export default function SignupForm({ source, drop, cta, hint = "" }: Props) {
  const id = useId();
  const [state, setState] = useState<State>({ kind: "idle" });

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const email = String(new FormData(form).get("email") ?? "");
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, drop }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "We couldn't save your address. Please try again.");
      form.reset();
      setState({
        kind: "ok",
        text:
          data.mode === "test"
            ? "Test mode: the form works, but sign-ups aren't being saved yet."
            : source === "drop"
              ? "Done. We'll email you the moment it's out."
              : "You're on the list.",
      });
    } catch (err) {
      setState({
        kind: "error",
        text:
          err instanceof TypeError
            ? "We couldn't reach the server. Check your connection and try again."
            : (err as Error).message,
      });
    }
  }

  const settled = state.kind === "ok" || state.kind === "error";

  return (
    <form onSubmit={submit}>
      <div className="signup">
        <label className="sr-only" htmlFor={id}>
          Email address
        </label>
        <input
          id={id}
          className="field"
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="Your email address"
          required
          aria-describedby={id + "-note"}
        />
        <button className="btn btn-primary" type="submit" disabled={state.kind === "sending"}>
          {state.kind === "sending" ? "Sending\u2026" : cta}
        </button>
      </div>
      <p
        id={id + "-note"}
        className="signup-note"
        data-state={settled ? state.kind : undefined}
        role={state.kind === "error" ? "alert" : "status"}
      >
        {settled ? state.text : hint}
      </p>
    </form>
  );
}
