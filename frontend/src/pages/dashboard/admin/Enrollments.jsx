import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const STATUSES = ["active", "completed", "withdrawn"];

export default function Enrollments() {
  const { token } = useAuth();
  const [enrollments, setEnrollments] = useState(null);
  const [users, setUsers] = useState([]);
  const [courses, setCourses] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ user_id: "", course_id: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listEnrollments(token, { limit: 100 }).then((d) => setEnrollments(d.enrollments));

  useEffect(() => {
    load();
    adminApi.listUsers(token, { limit: 100 }).then((d) => setUsers(d.users));
    adminApi.listCourses(token, { limit: 100 }).then((d) => setCourses(d.courses));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.createEnrollment(token, form);
      setCreateOpen(false);
      setForm({ user_id: "", course_id: "" });
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (status) => {
    setSaving(true);
    setError("");
    try {
      await adminApi.updateEnrollment(token, editing.id, { status });
      setEditing(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Enrollments</h1>
          <p className="mt-1 text-sm text-slate-500">Enroll, reassign, or complete any user in any course.</p>
        </div>
        <Button onClick={() => { setForm({ user_id: "", course_id: "" }); setError(""); setCreateOpen(true); }}>+ New enrollment</Button>
      </div>

      <Card className="mt-6">
        <Table
          rows={enrollments}
          columns={[
            { key: "user", header: "Student", render: (r) => `${r.user?.first_name} ${r.user?.last_name}` },
            { key: "course", header: "Course", render: (r) => r.course?.title },
            { key: "cohort", header: "Cohort", render: (r) => r.cohort?.name || "—" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
          ]}
          onRowClick={(row) => { setEditing(row); setError(""); }}
        />
      </Card>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="New enrollment">
        <ErrorBanner message={error} />
        <form onSubmit={handleCreate} className="space-y-4">
          <Field label="Student">
            <select required className={inputClass} value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
              <option value="">Select a user</option>
              {users.map((u) => <option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.email})</option>)}
            </select>
          </Field>
          <Field label="Course">
            <select required className={inputClass} value={form.course_id} onChange={(e) => setForm({ ...form, course_id: e.target.value })}>
              <option value="">Select a course</option>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Enroll"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={!!editing} onClose={() => setEditing(null)} title="Update enrollment">
        <ErrorBanner message={error} />
        {editing && (
          <>
            <p className="text-sm text-slate-600">
              {editing.user?.first_name} {editing.user?.last_name} — <span className="font-semibold">{editing.course?.title}</span>
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {STATUSES.map((s) => (
                <Button key={s} variant={s === editing.status ? "primary" : "secondary"} disabled={saving} onClick={() => handleStatusChange(s)}>
                  {s}
                </Button>
              ))}
            </div>
          </>
        )}
      </Modal>
    </div>
  );
}
