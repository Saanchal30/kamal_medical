"use client";

import React, { useState } from "react";
import Link from "next/link";
import { KeyRound, Lock, ShieldCheck } from "lucide-react";

export default function AdminLoginPage() {
  const [mode, setMode] = useState<"login" | "request-reset" | "confirm-reset">(
    "login"
  );
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials.");
        return;
      }
      if (data.user?.role !== "ADMIN") {
        setError("This account does not have administrator privileges.");
        return;
      }
      window.location.href = "/admin/dashboard";
    } catch {
      setError("Network error while signing in.");
    } finally {
      setLoading(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "request", email }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Request failed.");
      else {
        setInfo(data.message);
        setMode("confirm-reset");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "confirm", email, token, newPassword }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Reset failed.");
      else {
        setInfo("Password updated. You can now sign in.");
        setMode("login");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F3F5F8] px-4 py-12">
      <div className="w-full max-w-md rounded-xl border border-[#DCE8F0] bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#173B56] text-white">
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-heading text-xl font-bold text-[#173B56]">
              Kamal Medical Store Admin
            </h1>
            <p className="text-xs text-[#647B8C]">
              Pharmacy Management &amp; Operations Portal
            </p>
          </div>
        </div>

        {mode === "login" && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@kamalmedical.local"
                className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </p>
            )}
            {info && (
              <p className="rounded bg-[#EBF7F0] px-3 py-2 text-xs font-medium text-[#258958]">
                {info}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-md bg-[#173B56] py-2.5 text-sm font-semibold text-white hover:bg-[#159ED1] disabled:opacity-50"
            >
              <Lock className="h-4 w-4" />
              <span>{loading ? "Signing in..." : "Sign In to Dashboard"}</span>
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => {
                  setMode("request-reset");
                  setError(null);
                }}
                className="font-semibold text-[#159ED1] hover:underline"
              >
                Forgot password?
              </button>
              <Link href="/" className="text-[#647B8C] hover:underline">
                Return to Storefront
              </Link>
            </div>
          </form>
        )}

        {mode === "request-reset" && (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <h2 className="flex items-center gap-2 font-heading text-base font-bold text-[#173B56]">
              <KeyRound className="h-4 w-4 text-[#159ED1]" />
              <span>Request Password Reset</span>
            </h2>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Administrator Email"
              className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#159ED1] py-2.5 text-sm font-semibold text-white"
            >
              {loading ? "Submitting..." : "Request Reset Token"}
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-center text-xs font-semibold text-[#647B8C]"
            >
              Back to Sign In
            </button>
          </form>
        )}

        {mode === "confirm-reset" && (
          <form onSubmit={handleConfirmReset} className="space-y-4">
            <h2 className="font-heading text-base font-bold text-[#173B56]">
              Enter Reset Token &amp; New Password
            </h2>
            {info && (
              <p className="rounded bg-[#EDF6FB] p-2.5 text-xs text-[#173B56]">
                {info}
              </p>
            )}
            <input
              type="text"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Reset Token"
              className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New Password (min 8 chars)"
              className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm"
            />
            {error && <p className="text-xs text-red-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-md bg-[#173B56] py-2.5 text-sm font-semibold text-white"
            >
              Reset Password
            </button>
            <button
              type="button"
              onClick={() => setMode("login")}
              className="w-full text-center text-xs font-semibold text-[#647B8C]"
            >
              Back to Sign In
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
