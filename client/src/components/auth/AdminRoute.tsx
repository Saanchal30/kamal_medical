import type { ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";

export function AdminRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, isAdmin, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="rounded-xl border border-[#DCE8F0] bg-white p-8 text-center text-sm text-[#5E7688]">
        Verifying administrator access...
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-red-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#173B56]">Access Denied</h1>
        <p className="mt-2 text-sm text-[#4F6779]">
          This area is restricted to Kamal Medical Store administrators.
        </p>
        <Link
          to="/"
          className="mt-5 inline-block rounded-lg bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6]"
        >
          Return to Home
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
