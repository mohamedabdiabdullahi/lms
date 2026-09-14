import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Table } from "../../../components/dashboard/ui";

export default function ProgramGraduation() {
  const { token } = useAuth();
  const { id: programId } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => adminApi.listProgramGraduation(token, programId).then(setData).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, programId]);

  const handleApprove = async (userId) => {
    setBusyId(userId);
    setError("");
    try {
      await adminApi.approveGraduation(token, userId, programId);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  if (data === null) return <p className="text-sm text-slate-400">Loading...</p>;

  return (
    <div>
      <Link to="/dashboard/admin/programs" className="text-sm font-semibold text-brand-600">← Back to programs</Link>
      <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{data.program?.name} — graduation</h1>
      <p className="mt-1 text-sm text-slate-500">
        Completion is every required lesson, across every published course in this program, marked complete.
      </p>

      <div className="mt-4"><ErrorBanner message={error} /></div>

      <Card className="mt-2">
        <Table
          rows={data.participants}
          keyField="user_id"
          columns={[
            { key: "user", header: "Participant", render: (r) => `${r.user?.first_name} ${r.user?.last_name}` },
            { key: "email", header: "Email", render: (r) => r.user?.email },
            {
              key: "progress",
              header: "Progress",
              render: (r) => (
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${r.completion_percent}%` }} />
                  </div>
                  <span className="text-xs text-slate-500">{r.completion_percent}%</span>
                </div>
              ),
            },
            { key: "status", header: "Status", render: (r) => <Badge status={r.certificate ? "graduated" : r.eligible ? "active" : r.status} /> },
            {
              key: "actions",
              header: "",
              render: (r) =>
                r.certificate ? (
                  <span className="text-xs font-mono text-slate-400">{r.certificate.certificate_number}</span>
                ) : r.eligible ? (
                  <Button disabled={busyId === r.user_id} onClick={() => handleApprove(r.user_id)}>
                    {busyId === r.user_id ? "Issuing..." : "Approve & issue certificate"}
                  </Button>
                ) : (
                  <span className="text-xs text-slate-400">Not eligible yet</span>
                ),
            },
          ]}
          empty="No one is enrolled in this program's courses yet."
        />
      </Card>
    </div>
  );
}
