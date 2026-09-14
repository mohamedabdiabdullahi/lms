import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, StatCard, Table } from "../../../components/dashboard/ui";

export default function MyLearning() {
  const { token, user } = useAuth();
  const [enrollments, setEnrollments] = useState(null);
  const [programProgress, setProgramProgress] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = () => adminApi.myEnrollments(token).then((d) => setEnrollments(d.enrollments));

  useEffect(() => {
    load();
    adminApi.announcementFeed(token).then((d) => setAnnouncements(d.announcements));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!enrollments) return;
    const programs = [...new Map(enrollments.filter((e) => e.course?.program?.slug).map((e) => [e.course.program.slug, e.course.program])).values()];
    Promise.all(
      programs.map((p) =>
        adminApi
          .myProgramGraduation(token, p.slug)
          .then((d) => ({ program: p, ...d }))
          .catch(() => null)
      )
    ).then((results) => setProgramProgress(results.filter(Boolean)));
  }, [enrollments, token]);

  const active = enrollments?.filter((e) => e.status === "active").length ?? "…";
  const completed = enrollments?.filter((e) => e.status === "completed").length ?? "…";

  const handleWithdraw = async (id) => {
    setBusyId(id);
    setError("");
    try {
      await adminApi.withdraw(token, id);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Welcome back, {user?.first_name}</h1>
          <p className="mt-1 text-sm text-slate-500">Your enrollments and progress.</p>
        </div>
        <Link to="/courses">
          <Button variant="secondary">Browse courses</Button>
        </Link>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Total enrollments" value={enrollments?.length ?? "…"} />
        <StatCard label="Active" value={active} />
        <StatCard label="Completed" value={completed} />
      </div>

      {announcements.length > 0 && (
        <div className="mt-6 space-y-3">
          {announcements.slice(0, 3).map((a) => (
            <div key={a.id} className="rounded-xl border border-accent-200 bg-accent-50 p-4">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-900">{a.title}</p>
                <span className="text-xs text-slate-400">{new Date(a.published_at).toLocaleDateString()}</span>
              </div>
              <p className="mt-1 text-sm text-slate-600">{a.body}</p>
            </div>
          ))}
        </div>
      )}

      {programProgress.length > 0 && (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {programProgress.map(({ program, graduation, certificate }) => (
            <Card key={program.slug} className="p-5">
              <div className="flex items-center justify-between">
                <p className="font-semibold text-slate-900">{program.name}</p>
                {certificate ? (
                  <Link to="/dashboard/student/certificates" className="text-xs font-semibold text-success-600">🎓 Certified</Link>
                ) : graduation.eligible ? (
                  <span className="text-xs font-semibold text-accent-600">Ready to graduate</span>
                ) : null}
              </div>
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-brand-600" style={{ width: `${graduation.completion_percent}%` }} />
              </div>
              <p className="mt-1.5 text-xs text-slate-400">{graduation.completion_percent}% of required content complete</p>
            </Card>
          ))}
        </div>
      )}

      <div className="mt-6">
        <ErrorBanner message={error} />
      </div>

      <Card>
        <Table
          rows={enrollments}
          columns={[
            {
              key: "course",
              header: "Course",
              render: (r) =>
                r.course?.slug ? (
                  <Link to={`/dashboard/student/courses/${r.course.slug}`} className="font-semibold text-brand-600 hover:text-brand-700">
                    {r.course.title}
                  </Link>
                ) : (
                  r.course?.title
                ),
            },
            { key: "program", header: "Program", render: (r) => r.course?.program?.name || "—" },
            { key: "cohort", header: "Cohort", render: (r) => r.cohort?.name || "—" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            {
              key: "actions",
              header: "",
              render: (r) =>
                r.status === "active" ? (
                  <Button variant="danger" disabled={busyId === r.id} onClick={() => handleWithdraw(r.id)}>
                    {busyId === r.id ? "Withdrawing..." : "Withdraw"}
                  </Button>
                ) : null,
            },
          ]}
          empty="You're not enrolled in anything yet — browse courses to get started."
        />
      </Card>
    </div>
  );
}
