import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="rounded-2xl border border-[#DCE8F0] bg-white p-10 text-center shadow-sm">
      <p className="text-xs font-bold uppercase tracking-wider text-[#159ED1]">
        404
      </p>
      <h1 className="mt-2 text-2xl font-bold text-[#173B56]">Page not found</h1>
      <p className="mt-2 text-sm text-[#4F6779]">
        The route you requested does not exist in the Kamal Medical MERN client.
      </p>
      <Link
        to="/"
        className="mt-6 inline-block rounded-lg bg-[#159ED1] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1189B6]"
      >
        Back to Home
      </Link>
    </div>
  );
}
