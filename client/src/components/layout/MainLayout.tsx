import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Cross, LogOut, Shield, ShoppingCart, User } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { useCart } from "../../hooks/useCart";

interface MainLayoutProps {
  children: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const { user, isAuthenticated, isAdmin, isLoading, logout } = useAuth();
  const { cartCount, toastMessage } = useCart();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F4F8FA] text-[#263746]">
      <header className="border-b border-[#DCE8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#159ED1] text-white">
              <Cross className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold text-[#173B56]">
                Kamal Medical Store
              </span>
              <span className="block text-xs text-[#5E7688]">
                MERN Platform
              </span>
            </div>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 text-xs font-semibold">
            <Link
              to="/shop"
              className="rounded-lg px-3 py-2 text-[#173B56] transition-colors hover:bg-[#F4F8FA] hover:text-[#159ED1]"
            >
              Shop
            </Link>

            <Link
              to="/cart"
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] transition-colors hover:border-[#159ED1] hover:text-[#159ED1]"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              <span>Cart</span>
              {cartCount > 0 && (
                <span className="rounded-full bg-[#159ED1] px-1.5 py-0.5 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </Link>

            {!isLoading && !isAuthenticated && (
              <>
                <Link
                  to="/login"
                  className="rounded-lg border border-[#DCE8F0] px-3.5 py-2 text-[#173B56] transition-colors hover:border-[#159ED1] hover:text-[#159ED1]"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="rounded-lg bg-[#159ED1] px-3.5 py-2 text-white transition-colors hover:bg-[#1189B6]"
                >
                  Register
                </Link>
              </>
            )}

            {!isLoading && isAuthenticated && user && (
              <>
                <Link
                  to="/orders"
                  className="rounded-lg px-3 py-2 text-[#173B56] transition-colors hover:bg-[#F4F8FA] hover:text-[#159ED1]"
                >
                  My Orders
                </Link>
                <Link
                  to="/account"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] bg-[#F4F8FA] px-3 py-2 text-[#173B56] hover:border-[#159ED1]"
                >
                  <User className="h-3.5 w-3.5 text-[#159ED1]" />
                  <span>{user.name}</span>
                </Link>
                {isAdmin && (
                  <>
                    <Link
                      to="/admin/orders"
                      className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      Orders
                    </Link>
                    <Link
                      to="/admin/inventory"
                      className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      Inventory
                    </Link>
                    <Link
                      to="/admin/products"
                      className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      Products
                    </Link>
                    <Link
                      to="/admin/categories"
                      className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      Categories
                    </Link>
                    <Link
                      to="/admin/settings"
                      className="rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#173B56] hover:border-[#159ED1] hover:text-[#159ED1]"
                    >
                      Settings
                    </Link>
                    <Link
                      to="/admin"
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#173B56] px-3 py-2 text-white hover:bg-[#159ED1]"
                    >
                      <Shield className="h-3.5 w-3.5" />
                      <span>Admin</span>
                    </Link>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#DCE8F0] px-3 py-2 text-[#5E7688] hover:border-red-200 hover:text-red-600"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {toastMessage && (
        <div className="fixed bottom-4 right-4 z-50 rounded-xl bg-[#173B56] px-4 py-2.5 text-xs font-semibold text-white shadow-lg">
          {toastMessage}
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        {children}
      </main>

      <footer className="border-t border-[#DCE8F0] bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-[#5E7688] sm:flex-row sm:px-6">
          <span>Kamal Medical Store</span>
          <span>React + Vite • Express + TypeScript • MongoDB + Mongoose</span>
        </div>
      </footer>
    </div>
  );
}
