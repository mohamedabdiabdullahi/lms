import { useState } from "react";
import { adminApi, fileUrl } from "../../lib/adminApi";
import { useAuth } from "../../context/AuthContext";

const statusColors = {
  published: "bg-success-100 text-success-600",
  active: "bg-success-100 text-success-600",
  completed: "bg-success-100 text-success-600",
  draft: "bg-slate-100 text-slate-600",
  planned: "bg-slate-100 text-slate-600",
  inactive: "bg-slate-100 text-slate-600",
  archived: "bg-slate-100 text-slate-500",
  withdrawn: "bg-red-50 text-red-600",
  suspended: "bg-red-50 text-red-600",
};

export function Badge({ status }) {
  const cls = statusColors[status] || "bg-brand-50 text-brand-700";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${cls}`}>
      {status}
    </span>
  );
}

export function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white ${className}`}>{children}</div>
  );
}

export function StatCard({ label, value, hint }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-2 text-3xl font-extrabold text-slate-900">{value}</p>
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </Card>
  );
}

export function Button({ variant = "primary", className = "", ...props }) {
  const variants = {
    primary: "bg-brand-600 text-white hover:bg-brand-700 shadow-sm shadow-brand-600/30",
    secondary: "border border-slate-300 text-slate-700 hover:border-slate-400",
    danger: "border border-red-200 text-red-600 hover:bg-red-50",
    ghost: "text-brand-600 hover:text-brand-700",
  };
  return (
    <button
      className={`rounded-lg px-4 py-2 text-sm font-semibold transition disabled:opacity-60 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

export function Table({ columns, rows, keyField = "id", onRowClick, empty = "No records yet." }) {
  if (!rows) {
    return <div className="p-10 text-center text-sm text-slate-400">Loading...</div>;
  }
  if (rows.length === 0) {
    return <div className="p-10 text-center text-sm text-slate-400">{empty}</div>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-400">
            {columns.map((c) => (
              <th key={c.key} className="whitespace-nowrap px-5 py-3 font-semibold">
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr
              key={row[keyField]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={onRowClick ? "cursor-pointer hover:bg-slate-50" : ""}
            >
              {columns.map((c) => (
                <td key={c.key} className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                  {c.render ? c.render(row) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
      <div
        className={`max-h-[90vh] w-full overflow-y-auto rounded-2xl bg-white p-6 shadow-xl ${
          wide ? "max-w-2xl" : "max-w-md"
        }`}
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Field({ label, children }) {
  return (
    <div>
      <label className="text-sm font-medium text-slate-700">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100";

export function ErrorBanner({ message }) {
  if (!message) return null;
  return <p className="mb-4 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">{message}</p>;
}

// A file input that uploads immediately on selection and hands the caller
// back the stored URL — used anywhere a lesson or submission needs a real
// file instead of a pasted link (see middlewares/upload.js on the backend
// for the size/type limits this is subject to).
export function FileUploadField({ value, onChange, accept }) {
  const { token } = useAuth();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const data = await adminApi.uploadFile(token, file);
      onChange(data.url);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  return (
    <div>
      <div className="flex items-center gap-3">
        <label className="cursor-pointer rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:border-slate-400">
          {uploading ? "Uploading..." : value ? "Replace file" : "Upload file"}
          <input type="file" accept={accept} className="hidden" onChange={handleChange} disabled={uploading} />
        </label>
        {value && (
          <a href={fileUrl(value)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-600">
            View current file
          </a>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
    </div>
  );
}
