"use client";

import { MessageCircle } from "lucide-react";
import { buildWhatsAppUrl } from "@/lib/format";

export function FloatingWhatsApp({
  whatsappNumber,
  storeName,
}: {
  whatsappNumber: string;
  storeName: string;
}) {
  const url = buildWhatsAppUrl(
    whatsappNumber,
    `Hello ${storeName}, I need assistance with medicines or an order.`
  );
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-[#36B879] px-4 py-3 text-sm font-semibold text-white shadow-lg transition-colors hover:bg-[#2DA168]"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="hidden sm:inline">WhatsApp Help</span>
    </a>
  );
}
