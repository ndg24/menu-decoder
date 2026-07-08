"use client";

import { useState } from "react";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { auth } from "@/lib/firebase-client";

export default function AuthGate() {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSignIn() {
    setError(null);
    setLoading(true);
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch {
      setError("Couldn't sign in. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="flex flex-col items-center justify-center h-full px-8 gap-4"
      style={{ backgroundColor: "var(--bg-secondary)" }}
    >
      <span style={{ fontSize: 64 }}>🍽️</span>

      <div className="flex flex-col items-center gap-1 text-center">
        <h1
          className="font-bold"
          style={{ fontSize: 24, color: "var(--text-primary)" }}
        >
          Menu Decoder
        </h1>
        <p style={{ fontSize: 15, color: "var(--text-secondary)" }}>
          Understand any menu, instantly
        </p>
      </div>

      <button
        onClick={handleSignIn}
        disabled={loading}
        className="flex items-center gap-3 rounded-full px-6 py-3 font-semibold text-white transition-opacity active:opacity-70 disabled:opacity-50"
        style={{ backgroundColor: "var(--bubble-user)", fontSize: 16 }}
      >
        <GoogleIcon />
        {loading ? "Signing in…" : "Sign in with Google"}
      </button>

      {error && (
        <p className="text-sm text-center" style={{ color: "#FF3B30" }}>
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </svg>
  );
}
