import { Link } from "react-router-dom";
import { Boxes, ClipboardList, Package, Settings, ShieldCheck, Tag } from "lucide-react";
import { useAuth } from "../hooks/useAuth";

export function AdminPage() {
  const { user } = useAuth();

  return (
    <div className="rounded-2xl border border-[#DCE8F0] bg-white p-8 shadow-sm space-y-5">
      <div className="flex items-center gap-2.5 text-[#159ED1]">
        <ShieldCheck className="h-6 w-6" />
        <span className="text-xs font-bold uppercase tracking-wider">
          Admin Route Guard Verified
        </span>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-[#173B56]">
          Kamal Medical Admin Portal
        </h1>
        <p className="mt-1 text-sm text-[#4F6779]">
          Signed in as <strong>{user?.name}</strong> ({user?.email}) with role{" "}
          <code>{user?.role}</code>.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Link
          to="/admin/orders"
          className="inline-flex items-center gap-2 rounded-lg bg-[#36B879] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#2CA36A]"
        >
          <ClipboardList className="h-4 w-4" />
          <span>Manage Orders</span>
        </Link>
        <Link
          to="/admin/inventory"
          className="inline-flex items-center gap-2 rounded-lg bg-[#173B56] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#159ED1]"
        >
          <Boxes className="h-4 w-4" />
          <span>Manage Inventory</span>
        </Link>
        <Link
          to="/admin/products"
          className="inline-flex items-center gap-2 rounded-lg bg-[#159ED1] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6]"
        >
          <Package className="h-4 w-4" />
          <span>Manage Products</span>
        </Link>
        <Link
          to="/admin/categories"
          className="inline-flex items-center gap-2 rounded-lg border border-[#DCE8F0] px-4 py-2.5 text-xs font-semibold text-[#173B56] hover:border-[#159ED1]"
        >
          <Tag className="h-4 w-4" />
          <span>Manage Categories</span>
        </Link>
        <Link
          to="/admin/settings"
          className="inline-flex items-center gap-2 rounded-lg border border-[#DCE8F0] px-4 py-2.5 text-xs font-semibold text-[#173B56] hover:border-[#159ED1]"
        >
          <Settings className="h-4 w-4" />
          <span>Store Settings</span>
        </Link>
      </div>
    </div>
  );
}
