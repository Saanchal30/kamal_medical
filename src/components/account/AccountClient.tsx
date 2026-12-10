"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Package, Shield, User as UserIcon } from "lucide-react";
import { formatDateIndia, formatINR } from "@/lib/format";
import type { OrderRecord, UserRecord } from "@/lib/types";

export function AccountClient({
  initialUser,
  initialOrders,
}: {
  initialUser: UserRecord | null;
  initialOrders: OrderRecord[];
}) {
  const router = useRouter();
  const [user, setUser] = useState<UserRecord | null>(initialUser);
  const [mode, setMode] = useState<"login" | "register">("login");

  // Auth form
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Profile form
  const [profileName, setProfileName] = useState(initialUser?.name || "");
  const [profilePhone, setProfilePhone] = useState(initialUser?.phone || "");
  const [profileAddress, setProfileAddress] = useState(
    initialUser?.address || ""
  );
  const [profileCity, setProfileCity] = useState(initialUser?.city || "");
  const [profileState, setProfileState] = useState(initialUser?.state || "");
  const [profilePincode, setProfilePincode] = useState(
    initialUser?.pincode || ""
  );
  const [profileMessage, setProfileMessage] = useState<string | null>(null);
  const [profileSaving, setProfileSaving] = useState(false);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      const endpoint =
        mode === "login" ? "/api/auth/login" : "/api/auth/register";
      const payload =
        mode === "login" ? { email, password } : { name, email, phone, password };
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || "Authentication failed.");
      } else {
        router.refresh();
        window.location.reload();
      }
    } catch {
      setAuthError("Network error while signing in.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMessage(null);
    setProfileSaving(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: profileName,
          phone: profilePhone,
          address: profileAddress,
          city: profileCity,
          state: profileState,
          pincode: profilePincode,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setUser(data.user);
        setProfileMessage("Profile details updated.");
      } else {
        setProfileMessage(data.error || "Failed to update profile.");
      }
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.refresh();
    window.location.reload();
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-md px-4 py-12 sm:px-6">
        <div className="rounded-xl border border-[#DCE8F0] bg-white p-6 sm:p-8">
          <div className="mb-6 flex rounded-lg bg-[#F4F8FA] p-1">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setAuthError(null);
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold ${
                mode === "login"
                  ? "bg-white text-[#173B56] shadow-xs"
                  : "text-[#5E7688]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setAuthError(null);
              }}
              className={`flex-1 rounded-md py-2 text-xs font-semibold ${
                mode === "register"
                  ? "bg-white text-[#173B56] shadow-xs"
                  : "text-[#5E7688]"
              }`}
            >
              Create Account
            </button>
          </div>

          <h1 className="font-heading text-xl font-bold text-[#173B56]">
            {mode === "login"
              ? "Customer Account Sign In"
              : "Register for Kamal Medical Store"}
          </h1>
          <p className="mt-1 text-xs text-[#5E7688]">
            {mode === "login"
              ? "Access your saved address and order history."
              : "Create a customer account for faster checkout and order tracking."}
          </p>

          <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
            {mode === "register" && (
              <>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98XXXXXXXX"
                    className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
                  />
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                Password *
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
              />
            </div>

            {authError && (
              <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-md bg-[#159ED1] py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
            >
              {authLoading
                ? "Please wait..."
                : mode === "login"
                  ? "Sign In"
                  : "Create Account"}
            </button>
          </form>

          <div className="mt-5 border-t border-[#E8F0F5] pt-4 text-center text-xs text-[#5E7688]">
            Store owner?{" "}
            <Link
              href="/admin/login"
              className="font-semibold text-[#159ED1] hover:underline"
            >
              Sign in to Admin Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-[#E5EEF4] pb-5">
        <div>
          <h1 className="font-heading text-2xl font-bold text-[#173B56]">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-[#5E7688]">{user.email}</p>
        </div>

        <div className="flex items-center gap-3">
          {user.role === "ADMIN" && (
            <Link
              href="/admin"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#173B56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#159ED1]"
            >
              <Shield className="h-4 w-4" />
              <span>Open Admin Dashboard</span>
            </Link>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#DCE8F0] px-4 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Profile Form */}
        <section className="lg:col-span-5">
          <div className="rounded-xl border border-[#E5EEF4] bg-white p-6">
            <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-bold text-[#173B56]">
              <UserIcon className="h-5 w-5 text-[#159ED1]" />
              <span>Saved Profile &amp; Address</span>
            </h2>
            <form onSubmit={handleProfileSave} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Mobile Number
                </label>
                <input
                  type="tel"
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  Address
                </label>
                <textarea
                  rows={2}
                  value={profileAddress}
                  onChange={(e) => setProfileAddress(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                    City
                  </label>
                  <input
                    type="text"
                    value={profileCity}
                    onChange={(e) => setProfileCity(e.target.value)}
                    className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                    State
                  </label>
                  <input
                    type="text"
                    value={profileState}
                    onChange={(e) => setProfileState(e.target.value)}
                    className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#173B56]">
                  PIN Code
                </label>
                <input
                  type="text"
                  value={profilePincode}
                  onChange={(e) => setProfilePincode(e.target.value)}
                  className="w-full rounded-md border border-[#DCE8F0] px-3 py-2 text-sm"
                />
              </div>
              {profileMessage && (
                <p className="text-xs font-medium text-[#36B879]">
                  {profileMessage}
                </p>
              )}
              <button
                type="submit"
                disabled={profileSaving}
                className="rounded-md bg-[#159ED1] px-5 py-2 text-xs font-semibold text-white hover:bg-[#1189B6]"
              >
                {profileSaving ? "Saving..." : "Save Profile"}
              </button>
            </form>
          </div>
        </section>

        {/* Orders List */}
        <section id="orders" className="lg:col-span-7">
          <div className="rounded-xl border border-[#E5EEF4] bg-white p-6">
            <h2 className="mb-4 flex items-center gap-2 font-heading text-lg font-bold text-[#173B56]">
              <Package className="h-5 w-5 text-[#159ED1]" />
              <span>My Orders</span>
            </h2>

            {initialOrders.length === 0 ? (
              <div className="rounded-lg bg-[#F4F8FA] p-8 text-center">
                <p className="text-sm font-medium text-[#173B56]">
                  You have not placed any orders yet.
                </p>
                <Link
                  href="/shop"
                  className="mt-3 inline-block text-xs font-semibold text-[#159ED1] hover:underline"
                >
                  Start shopping
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {initialOrders.map((order) => (
                  <div
                    key={order.id}
                    className="rounded-lg border border-[#E5EEF4] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#EEF4F8] pb-2.5">
                      <div>
                        <Link
                          href={`/order-confirmation/${order.orderNumber}`}
                          className="font-heading text-sm font-bold text-[#159ED1] hover:underline"
                        >
                          #{order.orderNumber}
                        </Link>
                        <p className="text-xs text-[#5E7688]">
                          Placed on {formatDateIndia(order.createdAt)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#EDF6FB] px-2.5 py-0.5 text-[11px] font-semibold text-[#173B56]">
                          {order.orderStatus.replace(/_/g, " ")}
                        </span>
                        {order.requiresPrescription && (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 border border-amber-200">
                            Rx: {order.prescriptionStatus.replace(/_/g, " ")}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex items-center justify-between text-xs text-[#4F6779]">
                      <span>
                        {order.items?.length ?? 0} item(s) •{" "}
                        {order.paymentMethod.replace(/_/g, " ")}
                      </span>
                      <span className="text-sm font-bold text-[#173B56]">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
