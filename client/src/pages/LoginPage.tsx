import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { extractApiErrorMessage } from "../services/api";

export function LoginPage() {
  const { login, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo =
    (location.state as { from?: string } | null)?.from || "/account";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <div className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <span className="inline-block rounded-full border border-[#CBE2F0] bg-[#EDF6FB] px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#159ED1]">
            Customer &amp; Staff Portal
          </span>
          <h1 className="mt-2 text-2xl font-bold text-[#173B56]">Sign In</h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            Access your Kamal Medical Store account securely.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#DCE8F0] px-3.5 py-2.5 text-sm text-[#263746] focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-lg border border-[#DCE8F0] px-3.5 py-2.5 text-sm text-[#263746] focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#159ED1] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            <span>{submitting ? "Signing in..." : "Sign In"}</span>
          </button>
        </form>

        <p className="mt-5 border-t border-[#E5EEF4] pt-4 text-center text-xs text-[#5E7688]">
          New to Kamal Medical Store?{" "}
          <Link
            to="/register"
            className="font-semibold text-[#159ED1] hover:underline"
          >
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
