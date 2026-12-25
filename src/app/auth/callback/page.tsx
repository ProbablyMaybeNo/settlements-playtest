"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { TuiPane } from "@/components/terminal/TuiPane";
import { finishCallback } from "@/lib/auth";

function Callback() {
  const router = useRouter();
  const started = useRef(false);
  const [error, fail] = useState("");
  useEffect(() => {
    // Auth codes are single-use: never exchange twice (React Strict Mode re-runs effects).
    if (started.current) return;
    started.current = true;
    const { search, hash, pathname } = location;
    finishCallback(search, hash).then(
      () => {
        history.replaceState(history.state, "", pathname);
        router.replace("/");
      },
      (reason: Error) => {
        history.replaceState(history.state, "", pathname);
        fail("! " + reason.message);
      },
    );
  }, [router]);
  return (
    <div className="centered">
      <div className="login">
        <TuiPane title="Sign In" page>
          {error ? (
            <>
              <p role="alert">{error}</p>
              <p className="callback-back">
                <Link href="/login">[ ← back to login ]</Link>
              </p>
            </>
          ) : (
            <p role="status">
              <span className="spin">⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏</span> COMPLETING SIGN IN…
            </p>
          )}
        </TuiPane>
      </div>
    </div>
  );
}

export default function AuthCallback() {
  return (
    <Suspense>
      <Callback />
    </Suspense>
  );
}
