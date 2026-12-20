import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { UserPlus } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { extractApiErrorMessage } from "../services/api";

export function RegisterPage() {
  const { register, isAuthenticated, isLoading } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/account" replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (new TextEncoder().encode(password).length > 72) {
      setError("Password must not exceed 72 UTF-8 bytes.");
      return;
    }

    setSubmitting(true);
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim() || null,
        password,
      });
      navigate("/account", { replace: true });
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
            New Customer
          </span>
          <h1 className="mt-2 text-2xl font-bold text-[#173B56]">
            Create Account
          </h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            Register to manage your profile and pharmacy orders.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="register-name"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Full Name *
            </label>
            <input
              id="register-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter your full name"
              className="w-full rounded-lg border border-[#DCE8F0] px-3.5 py-2.5 text-sm text-[#263746] focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Email Address *
            </label>
            <input
              id="register-email"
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
              htmlFor="register-phone"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Mobile Number (Optional)
            </label>
            <input
              id="register-phone"
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98XXXXXXXX"
              className="w-full rounded-lg border border-[#DCE8F0] px-3.5 py-2.5 text-sm text-[#263746] focus:border-[#159ED1] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="mb-1 block text-xs font-semibold text-[#173B56]"
            >
              Password * (8–72 characters)
            </label>
            <input
              id="register-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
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
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#36B879] py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#2CA168] disabled:opacity-60"
          >
            <UserPlus className="h-4 w-4" />
            <span>{submitting ? "Creating account..." : "Create Account"}</span>
          </button>
        </form>

        <p className="mt-5 border-t border-[#E5EEF4] pt-4 text-center text-xs text-[#5E7688]">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-semibold text-[#159ED1] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
