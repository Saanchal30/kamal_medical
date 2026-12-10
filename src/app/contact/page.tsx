import { Clock, Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { getStoreSettings } from "@/lib/db/repositories";
import { buildWhatsAppUrl } from "@/lib/format";
import { ContactFormClient } from "@/components/contact/ContactFormClient";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const settings = await getStoreSettings();
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName}, I would like to enquire about a healthcare product or medicine.`
  );

  return (
    <div className="bg-white">
      <section className="border-b border-[#E5EEF4] bg-[#F4F8FA] py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <span className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
            Get in Touch
          </span>
          <h1 className="mt-1 font-heading text-3xl font-extrabold text-[#173B56]">
            Contact {settings.storeName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-[#4F6779]">
            Have a question about medicine availability, an order, or
            prescription verification? Reach out to us directly via WhatsApp,
            phone, or the enquiry form below.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Left: Store Info & WhatsApp */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl border border-[#E5EEF4] bg-white p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-[#173B56]">
                Store Information
              </h2>

              <div className="space-y-3.5 text-sm text-[#263746]">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-[#159ED1]" />
                  <div>
                    <p className="font-semibold text-[#173B56]">Store Address</p>
                    <p className="text-[#4F6779]">{settings.addressLine}</p>
                    <p className="text-[#4F6779]">{settings.cityStatePin}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-[#159ED1]" />
                  <div>
                    <p className="font-semibold text-[#173B56]">
                      Contact Number
                    </p>
                    <p className="text-[#4F6779]">{settings.phone}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="mt-0.5 h-5 w-5 shrink-0 text-[#159ED1]" />
                  <div>
                    <p className="font-semibold text-[#173B56]">Email</p>
                    <p className="text-[#4F6779]">{settings.email}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="mt-0.5 h-5 w-5 shrink-0 text-[#159ED1]" />
                  <div>
                    <p className="font-semibold text-[#173B56]">
                      Business Hours
                    </p>
                    <p className="text-[#4F6779]">{settings.businessHours}</p>
                  </div>
                </div>
              </div>

              <div className="pt-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-[#36B879] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#2CA168]"
                >
                  <MessageCircle className="h-5 w-5" />
                  <span>WhatsApp Enquiry ({settings.phone})</span>
                </a>
              </div>
            </div>

            {/* Google Maps Embed / Placeholder */}
            <div className="overflow-hidden rounded-xl border border-[#E5EEF4] bg-[#F4F8FA]">
              {settings.mapEmbedUrl ? (
                <iframe
                  title={`${settings.storeName} Location Map`}
                  src={settings.mapEmbedUrl}
                  className="h-64 w-full border-0"
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="flex h-60 flex-col items-center justify-center p-6 text-center">
                  <MapPin className="mb-2 h-8 w-8 text-[#159ED1]" />
                  <p className="font-heading text-sm font-bold text-[#173B56]">
                    Google Maps Location Embed Placeholder
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-[#5E7688]">
                    Add your store&apos;s Google Maps embed URL in the Admin
                    Dashboard under Store Information to display the live map
                    here.
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="lg:col-span-7">
            <div className="rounded-xl border border-[#E5EEF4] bg-white p-6 sm:p-8">
              <h2 className="mb-1 font-heading text-xl font-bold text-[#173B56]">
                Send an Enquiry
              </h2>
              <p className="mb-6 text-sm text-[#5E7688]">
                Fill out the form below and our store desk will respond promptly.
              </p>
              <ContactFormClient />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
