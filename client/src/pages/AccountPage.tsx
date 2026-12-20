import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { KeyRound, LogOut, Shield, User } from "lucide-react";
import { useAuth } from "../hooks/useAuth";
import { extractApiErrorMessage } from "../services/api";

export function AccountPage() {
  const { user, isAdmin, updateProfile, changePassword, logout } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [address, setAddress] = useState(user?.address ?? "");
  const [city, setCity] = useState(user?.city ?? "");
  const [state, setState] = useState(user?.state ?? "");
  const [pincode, setPincode] = useState(user?.pincode ?? "");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [profileErr, setProfileErr] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<string | null>(null);
  const [passwordErr, setPasswordErr] = useState<string | null>(null);

  if (!user) return null;

  const handleProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    setProfileErr(null);
    setProfileSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        phone: phone.trim() || null,
        address: address.trim() || null,
        city: city.trim() || null,
        state: state.trim() || null,
        pincode: pincode.trim() || null,
      });
      setProfileMsg("Profile updated successfully.");
    } catch (err) {
      setProfileErr(extractApiErrorMessage(err));
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordMsg(null);
    setPasswordErr(null);

    if (new TextEncoder().encode(newPassword).length > 72) {
      setPasswordErr("New password must not exceed 72 UTF-8 bytes.");
      return;
    }

    setPasswordSaving(true);
    try {
      const msg = await changePassword({ currentPassword, newPassword });
      setPasswordMsg(msg);
      setCurrentPassword("");
      setNewPassword("");
    } catch (err) {
      setPasswordErr(extractApiErrorMessage(err));
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-[#159ED1]">
            {user.role} • {user.status}
          </span>
          <h1 className="mt-1 text-2xl font-bold text-[#173B56]">
            Welcome, {user.name}
          </h1>
          <p className="text-xs text-[#5E7688]">{user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdmin && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#173B56] px-4 py-2 text-xs font-semibold text-white hover:bg-[#159ED1]"
            >
              <Shield className="h-3.5 w-3.5" />
              <span>Admin Area</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] px-4 py-2 text-xs font-semibold text-[#173B56] hover:bg-[#F4F8FA]"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleProfileSubmit}
          className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-[#173B56]">
            <User className="h-4.5 w-4.5 text-[#159ED1]" />
            <span>Profile &amp; Delivery Address</span>
          </h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Full Name *
              </label>
              <input
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Mobile Number
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                Street Address
              </label>
              <textarea
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                City
              </label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                State
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1 block font-semibold text-[#173B56]">
                PIN Code
              </label>
              <input
                type="text"
                value={pincode}
                onChange={(e) => setPincode(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {profileErr && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
              {profileErr}
            </p>
          )}
          {profileMsg && (
            <p className="rounded bg-[#EBF7F0] px-3 py-2 text-xs text-[#237A50]">
              {profileMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={profileSaving}
            className="rounded-lg bg-[#159ED1] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#1189B6] disabled:opacity-60"
          >
            {profileSaving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        <form
          onSubmit={handlePasswordSubmit}
          className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-[#173B56]">
            <KeyRound className="h-4.5 w-4.5 text-[#159ED1]" />
            <span>Change Password</span>
          </h2>

          <div className="space-y-3 text-xs">
            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                Current Password
              </label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-[#173B56]">
                New Password (8–72 characters)
              </label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full rounded-lg border border-[#DCE8F0] px-3 py-2 text-sm"
              />
            </div>
          </div>

          {passwordErr && (
            <p className="rounded bg-red-50 px-3 py-2 text-xs text-red-700">
              {passwordErr}
            </p>
          )}
          {passwordMsg && (
            <p className="rounded bg-[#EBF7F0] px-3 py-2 text-xs text-[#237A50]">
              {passwordMsg}
            </p>
          )}

          <button
            type="submit"
            disabled={passwordSaving}
            className="rounded-lg bg-[#173B56] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#159ED1] disabled:opacity-60"
          >
            {passwordSaving ? "Updating..." : "Update Password"}
          </button>
        </form>
      </div>
    </div>
  );
}
