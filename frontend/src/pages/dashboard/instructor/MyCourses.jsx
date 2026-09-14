import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Card, StatCard, Table } from "../../../components/dashboard/ui";

export default function MyCourses() {
  const { token, user } = useAuth();
  const navigate = useNavigate();
  const [courses, setCourses] = useState(null);

  useEffect(() => {
    adminApi.myCourses(token).then((d) => setCourses(d.courses));
  }, [token]);

  const totalStudents = courses?.reduce((sum, c) => sum + (c.enrollment_count || 0), 0) ?? "…";
  const published = courses?.filter((c) => c.status === "published").length ?? "…";

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-slate-900">Welcome back, {user?.first_name}</h1>
      <p className="mt-1 text-sm text-slate-500">Courses you're assigned to teach.</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="My courses" value={courses?.length ?? "…"} />
        <StatCard label="Published" value={published} />
        <StatCard label="Total students" value={totalStudents} />
      </div>

      <Card className="mt-6">
        <Table
          rows={courses}
          columns={[
            { key: "title", header: "Course" },
            { key: "program", header: "Program", render: (r) => r.program?.name || "—" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            { key: "enrollment_count", header: "Students" },
            { key: "estimated_hours", header: "Duration", render: (r) => (r.estimated_hours ? `${r.estimated_hours}h` : "Self-paced") },
          ]}
          onRowClick={(row) => navigate(`/dashboard/instructor/courses/${row.id}/content`)}
          empty="No courses assigned to you yet — an admin can assign you as instructor on a course."
        />
      </Card>
    </div>
  );
}
