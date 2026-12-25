"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { TuiPane } from "@/components/terminal/TuiPane";
import { authenticate, guest, startGoogle } from "@/lib/auth";

export default function Login() {
  const router = useRouter();
  const [signup, toggle] = useState(false);
  const [show, reveal] = useState(false);
  const [busy, lock] = useState(false);
  const [invalid, mark] = useState("");
  const [message, notify] = useState("");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const field = (key: string) => String(data.get(key) || "");
    const email = event.currentTarget.querySelector<HTMLInputElement>('[name="email"]')!;
    const error = !email.validity.valid
      ? "email"
      : !field("password")
        ? "password"
        : signup && field("password") !== field("confirm")
          ? "confirm"
          : "";
    mark(error);
    if (error) {
      notify("");
      event.currentTarget.querySelector<HTMLInputElement>(`[name="${error}"]`)?.focus();
      return;
    }
    lock(true);
    notify("");
    try {
      if (await authenticate(field("email").trim(), field("password"), signup, field("username").trim()))
        router.replace("/");
      else notify("Check your email to confirm sign up, then log in.");
    } catch (error) {
      notify("! " + (error as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <div className="centered">
      <div className="login">
        <div className="emblem">
          <Image
            className="login-wordmark"
            src="/settlements-terminal-login.webp"
            alt="Settlements Terminal"
            width={1400}
            height={662}
            priority
            unoptimized
          />
        </div>
        <p>The Companion App</p>
        <TuiPane title={signup ? "Sign Up" : "Login"} page>
          <form
            noValidate
            onSubmit={submit}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.currentTarget.reset();
                mark("");
                notify("");
                reveal(false);
              }
            }}
          >
            <fieldset disabled={busy}>
              <label>
                Email
                <input
                  name="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={invalid === "email"}
                  required
                />
              </label>
              {invalid === "email" && <p role="alert">! enter a valid email address</p>}
              {signup && (
                <label>
                  Username (optional)
                  <input name="username" autoComplete="nickname" maxLength={40} />
                </label>
              )}
              <label htmlFor="password">Password</label>
              <div className="password">
                <input
                  id="password"
                  aria-invalid={invalid === "password"}
                  name="password"
                  type={show ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  required
                />
                <button type="button" onClick={() => reveal(!show)}>
                  [{show ? "hide" : "show"}]
                </button>
              </div>
              {invalid === "password" && <p role="alert">! enter your password</p>}
              {signup && (
                <label>
                  Confirm Password
                  <input
                    name="confirm"
                    aria-invalid={invalid === "confirm"}
                    type={show ? "text" : "password"}
                    autoComplete="new-password"
                    required
                  />
                </label>
              )}
              {invalid === "confirm" && <p role="alert">! passwords do not match</p>}
              <button
                type="button"
                onClick={() => {
                  toggle(!signup);
                  mark("");
                  notify("");
                  reveal(false);
                }}
              >
                {signup ? "Back to Login" : "Sign Up"}
              </button>
              {message && <p role={message.startsWith("!") ? "alert" : "status"}>{message}</p>}
              <button className="primary" aria-disabled={busy}>
                &gt;{" "}
                {busy ? (
                  <>
                    <span className="spin">⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏</span> AUTHENTICATING…
                  </>
                ) : signup ? (
                  "SIGN UP"
                ) : (
                  "LOGIN"
                )}{" "}
                &gt;
              </button>
            </fieldset>
          </form>
          <div className="oauth">
            <p aria-hidden="true">──── or ────</p>
            <button
              type="button"
              className="google"
              disabled={busy}
              onClick={async () => {
                lock(true);
                notify("");
                try {
                  await startGoogle();
                } catch (error) {
                  notify("! " + (error as Error).message);
                  lock(false);
                }
              }}
            >
              [ CONTINUE WITH GOOGLE ]
            </button>
          </div>
        </TuiPane>
        {!busy && (
          <Link href="/" onNavigate={guest}>
            [ continue as guest → ]
          </Link>
        )}
      </div>
    </div>
  );
}
