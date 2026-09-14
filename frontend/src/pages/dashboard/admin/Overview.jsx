import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { StatCard } from "../../../components/dashboard/ui";

export default function Overview() {
  const { token } = useAuth();
  const [stats, setStats] = useState(null);

  useEffect(() => {
    Promise.all([
      adminApi.listPrograms(token, { limit: 1 }),
      adminApi.listCourses(token, { limit: 1 }),
      adminApi.listCohorts(token, { limit: 1 }),
      adminApi.listEnrollments(token, { limit: 1 }),
      adminApi.listUsers(token, { limit: 1 }),
    ]).then(([programs, courses, cohorts, enrollments, users]) => {
      setStats({
        programs: programs.total,
        courses: courses.total,
        cohorts: cohorts.total,
        enrollments: enrollments.total,
        users: users.total,
      });
    });
  }, [token]);

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-slate-900">Overview</h1>
      <p className="mt-1 text-sm text-slate-500">A snapshot of the whole system.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="Programs" value={stats?.programs ?? "…"} />
        <StatCard label="Courses" value={stats?.courses ?? "…"} />
        <StatCard label="Cohorts" value={stats?.cohorts ?? "…"} />
        <StatCard label="Enrollments" value={stats?.enrollments ?? "…"} />
        <StatCard label="Users" value={stats?.users ?? "…"} />
      </div>
    </div>
  );
}
