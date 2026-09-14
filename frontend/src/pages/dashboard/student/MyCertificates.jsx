import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Card } from "../../../components/dashboard/ui";

export default function MyCertificates() {
  const { token } = useAuth();
  const [certificates, setCertificates] = useState(null);

  useEffect(() => {
    adminApi.myCertificates(token).then((d) => setCertificates(d.certificates));
  }, [token]);

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-slate-900">My certificates</h1>
      <p className="mt-1 text-sm text-slate-500">Issued once you've completed every required course in a program.</p>

      {certificates === null ? (
        <p className="mt-6 text-sm text-slate-400">Loading...</p>
      ) : certificates.length === 0 ? (
        <Card className="mt-6 p-10 text-center text-sm text-slate-400">
          No certificates yet — finish every required lesson in a program to become eligible.
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {certificates.map((c) => (
            <Card key={c.id} className="overflow-hidden border-brand-200">
              <div className="bg-gradient-to-br from-brand-600 to-brand-800 p-6 text-white">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-100">Certificate of completion</p>
                <h2 className="mt-2 text-lg font-extrabold">{c.program?.name}</h2>
              </div>
              <div className="p-5 text-sm">
                <p className="text-slate-500">Certificate number</p>
                <p className="font-mono font-semibold text-slate-800">{c.certificate_number}</p>
                <p className="mt-3 text-slate-500">Issued {new Date(c.issued_date).toLocaleDateString()}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
