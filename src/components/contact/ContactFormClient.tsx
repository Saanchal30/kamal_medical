"use client";

import React, { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

export function ContactFormClient() {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone, email, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to submit your enquiry.");
      } else {
        setSent(true);
        setName("");
        setPhone("");
        setEmail("");
        setSubject("");
        setMessage("");
      }
    } catch {
      setError("Network error while sending message.");
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <div className="rounded-xl border border-[#36B879]/40 bg-[#EBF7F0] p-6 text-center">
        <CheckCircle2 className="mx-auto mb-2 h-10 w-10 text-[#36B879]" />
        <h3 className="font-heading text-lg font-bold text-[#173B56]">
          Enquiry Sent Successfully
        </h3>
        <p className="mt-1 text-sm text-[#4F6779]">
          Thank you for contacting Kamal Medical Store. Our team will get back
          to you shortly.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="mt-4 rounded-md bg-[#173B56] px-4 py-2 text-xs font-semibold text-white"
        >
          Send Another Message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#173B56]">
            Your Name *
          </label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter full name"
            className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#173B56]">
            Mobile Number *
          </label>
          <input
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="+91 98XXXXXXXX"
            className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#173B56]">
            Email (Optional)
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-[#173B56]">
            Subject *
          </label>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Medicine availability, order query..."
            className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
          />
        </div>
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-[#173B56]">
          Message *
        </label>
        <textarea
          required
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="How can Kamal Medical Store assist you?"
          className="w-full rounded-md border border-[#DCE8F0] px-3.5 py-2.5 text-sm focus:border-[#159ED1] focus:outline-none"
        />
      </div>

      {error && (
        <p className="rounded bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="inline-flex items-center gap-2 rounded-md bg-[#159ED1] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#1189B6] disabled:opacity-50"
      >
        <Send className="h-4 w-4" />
        <span>{submitting ? "Sending..." : "Send Enquiry"}</span>
      </button>
    </form>
  );
}
