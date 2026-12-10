"use client";

import React, { useState } from "react";
import { formatDateIndia } from "@/lib/format";
import type { AuditLogRecord, UserRecord } from "@/lib/types";

export function AdminProfileClient({
  admin,
  auditLogs,
}: {
  admin: UserRecord;
  auditLogs: AuditLogRecord[];
}) {
  const [name, setName] = useState(admin.name);
  const [phone, setPhone] = useState(admin.phone || "");
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passMsg, setPassMsg] = useState<string | null>(null);
  const [passErr, setPassErr] = useState<string | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    const res = await fetch("/api/auth/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, phone }),
    });
    if (res.ok) setProfileMsg("Profile updated.");
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    setPassErr(null);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "change",
        currentPassword,
        newPassword,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setPassErr(data.error || "Unable to update password.");
    } else {
      setPassMsg(data.message);
      setCurrentPassword("");
      setNewPassword("");
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <form
          onSubmit={handleSaveProfile}
          className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4 text-xs"
        >
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            Administrator Profile
          </h2>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Email (Read-Only)
            </label>
            <input
              disabled
              value={admin.email}
              className="w-full rounded border border-[#DCE8F0] bg-[#F8FAFC] px-3 py-2 text-[#647B8C]"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Display Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Phone
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          {profileMsg && (
            <p className="font-semibold text-[#36B879]">{profileMsg}</p>
          )}
          <button
            type="submit"
            className="rounded bg-[#159ED1] px-5 py-2 font-semibold text-white"
          >
            Update Profile
          </button>
        </form>

        <form
          onSubmit={handleChangePassword}
          className="rounded-xl border border-[#E2E8F0] bg-white p-6 space-y-4 text-xs"
        >
          <h2 className="font-heading text-base font-bold text-[#173B56]">
            Change Password
          </h2>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              Current Password
            </label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-[#173B56]">
              New Password (min 8 characters)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded border border-[#DCE8F0] px-3 py-2"
            />
          </div>
          {passErr && <p className="font-semibold text-red-600">{passErr}</p>}
          {passMsg && <p className="font-semibold text-[#36B879]">{passMsg}</p>}
          <button
            type="submit"
            className="rounded bg-[#173B56] px-5 py-2 font-semibold text-white"
          >
            Change Password
          </button>
        </form>
      </div>

      {/* Audit Logs */}
      <div className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="mb-4 font-heading text-base font-bold text-[#173B56]">
          Security &amp; Admin Audit Logs ({auditLogs.length})
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-xs text-[#647B8C]">No audit events logged yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E2E8F0] text-[#647B8C]">
                <tr>
                  <th className="py-2 pr-3">Timestamp</th>
                  <th className="py-2 pr-3">Admin</th>
                  <th className="py-2 pr-3">Action</th>
                  <th className="py-2 pr-3">Entity</th>
                  <th className="py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EDF2F7]">
                {auditLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2 pr-3 text-[#647B8C]">
                      {formatDateIndia(l.createdAt)}
                    </td>
                    <td className="py-2 pr-3 font-medium text-[#173B56]">
                      {l.adminUserName}
                    </td>
                    <td className="py-2 pr-3 font-semibold text-[#159ED1]">
                      {l.action}
                    </td>
                    <td className="py-2 pr-3">
                      {l.entityType} {l.entityId ? `(${l.entityId})` : ""}
                    </td>
                    <td className="py-2 text-[#4F6779]">{l.details || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
