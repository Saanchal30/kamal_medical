import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  RefreshCw,
  Server,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { extractApiErrorMessage } from "../services/api";
import { fetchHealth, type HealthResponse } from "../services/health";

type CheckState =
  | { status: "loading"; data: null; error: null }
  | { status: "ok"; data: HealthResponse; error: null }
  | { status: "error"; data: null; error: string };

export function HomePage() {
  const [health, setHealth] = useState<CheckState>({
    status: "loading",
    data: null,
    error: null,
  });

  const runHealthCheck = useCallback(async () => {
    setHealth({ status: "loading", data: null, error: null });
    try {
      const data = await fetchHealth();
      setHealth({ status: "ok", data, error: null });
    } catch (err) {
      setHealth({
        status: "error",
        data: null,
        error: extractApiErrorMessage(err),
      });
    }
  }, []);

  useEffect(() => {
    void runHealthCheck();
  }, [runHealthCheck]);

  const stackCards = [
    {
      icon: Server,
      title: "Backend API",
      description: "Node.js + Express + TypeScript with Helmet, CORS, and cookie-parser.",
    },
    {
      icon: Database,
      title: "Database Layer",
      description: "MongoDB connected via Mongoose with startup health verification.",
    },
    {
      icon: ShieldCheck,
      title: "Safety Foundations",
      description: "Zod environment validation, 404 handler, and centralized JSON errors.",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm sm:p-10">
        <div className="max-w-2xl space-y-4">
          <span className="inline-block rounded-full border border-[#CBE2F0] bg-[#EDF6FB] px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#159ED1]">
            Trusted Healthcare Platform
          </span>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#173B56] sm:text-4xl">
            Kamal Medical Store
          </h1>
          <p className="text-sm leading-relaxed text-[#4F6779] sm:text-base">
            Browse our pharmacy catalogue or sign in to manage medicines and
            categories via the Express + MongoDB backend.
          </p>
          <div className="pt-1">
            <Link
              to="/shop"
              className="inline-flex items-center gap-2 rounded-lg bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6]"
            >
              <span>Browse Pharmacy Catalogue</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[#DCE8F0] bg-white p-6 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Activity className="h-5 w-5 text-[#159ED1]" />
            <div>
              <h2 className="text-lg font-bold text-[#173B56]">
                System Health Check
              </h2>
              <p className="text-xs text-[#5E7688]">
                Live status from <code>GET /api/health</code> via Axios
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void runHealthCheck()}
            disabled={health.status === "loading"}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE8F0] bg-[#F4F8FA] px-3.5 py-2 text-xs font-semibold text-[#173B56] transition-colors hover:border-[#159ED1] hover:text-[#159ED1] disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${health.status === "loading" ? "animate-spin" : ""}`}
            />
            <span>Recheck</span>
          </button>
        </div>

        {health.status === "loading" && (
          <div className="rounded-xl border border-[#E5EEF4] bg-[#F4F8FA] px-4 py-4 text-sm text-[#4F6779]">
            Checking Express API and MongoDB connection...
          </div>
        )}

        {health.status === "error" && (
          <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
            <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Backend health check failed</p>
              <p className="mt-0.5 text-xs text-red-700">{health.error}</p>
            </div>
          </div>
        )}

        {health.status === "ok" && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5 rounded-xl border border-[#36B879]/30 bg-[#EBF7F0] px-4 py-3 text-sm font-semibold text-[#237A50]">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-[#36B879]" />
              <span>API and MongoDB are connected and healthy.</span>
            </div>

            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-3.5">
                <p className="font-medium text-[#5E7688]">API Service</p>
                <p className="mt-1 font-semibold text-[#173B56]">
                  {health.data.service}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-3.5">
                <p className="font-medium text-[#5E7688]">Environment</p>
                <p className="mt-1 font-semibold uppercase text-[#173B56]">
                  {health.data.environment}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-3.5">
                <p className="font-medium text-[#5E7688]">MongoDB State</p>
                <p className="mt-1 font-semibold capitalize text-[#237A50]">
                  {health.data.database.state}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5EEF4] bg-[#F4F8FA] p-3.5">
                <p className="font-medium text-[#5E7688]">API Uptime</p>
                <p className="mt-1 font-semibold text-[#173B56]">
                  {health.data.uptimeSeconds}s
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {stackCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="rounded-xl border border-[#DCE8F0] bg-white p-5"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-[#EDF6FB] text-[#159ED1]">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-sm font-bold text-[#173B56]">{card.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[#4F6779]">
                {card.description}
              </p>
            </div>
          );
        })}
      </section>
    </div>
  );
}
