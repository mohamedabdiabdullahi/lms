import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

export default function CohortDetail() {
  const { token } = useAuth();
  const { id } = useParams();
  const [cohort, setCohort] = useState(undefined);
  const [courses, setCourses] = useState([]);
  const [users, setUsers] = useState([]);
  const [courseModal, setCourseModal] = useState(false);
  const [memberModal, setMemberModal] = useState(false);
  const [courseId, setCourseId] = useState("");
  const [userId, setUserId] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.getCohort(token, id).then((d) => setCohort(d.cohort));

  useEffect(() => {
    load();
    adminApi.listCourses(token, { limit: 100 }).then((d) => setCourses(d.courses));
    adminApi.listUsers(token, { limit: 100 }).then((d) => setUsers(d.users));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, id]);

  const attachedCourseIds = new Set((cohort?.courses || []).map((c) => c.course_id));
  const memberUserIds = new Set((cohort?.members || []).map((m) => m.user_id));

  const handleAddCourse = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.addCourseToCohort(token, id, { course_id: courseId });
      setCourseModal(false);
      setCourseId("");
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddMember = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.addMemberToCohort(token, id, { user_id: userId });
      setMemberModal(false);
      setUserId("");
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (cohort === undefined) return <p className="text-sm text-slate-400">Loading...</p>;
  if (cohort === null) return <p className="text-sm text-slate-400">Cohort not found.</p>;

  return (
    <div>
      <Link to="/dashboard/admin/cohorts" className="text-sm font-semibold text-brand-600">← Back to cohorts</Link>
      <div className="mt-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{cohort.name}</h1>
          <p className="mt-1 text-sm text-slate-500">{cohort.code} · {cohort.program?.name}</p>
        </div>
        <Badge status={cohort.status} />
      </div>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-bold text-slate-900">Courses in this cohort</h2>
        <Button variant="secondary" onClick={() => { setCourseId(""); setError(""); setCourseModal(true); }}>+ Attach course</Button>
      </div>
      <Card className="mt-3">
        <Table
          rows={cohort.courses}
          columns={[
            { key: "course", header: "Course", render: (r) => r.course?.title },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
          ]}
          empty="No courses attached yet."
        />
      </Card>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="font-bold text-slate-900">Members</h2>
        <Button variant="secondary" onClick={() => { setUserId(""); setError(""); setMemberModal(true); }}>+ Add member</Button>
      </div>
      <Card className="mt-3">
        <Table
          rows={cohort.members}
          columns={[
            { key: "user", header: "Name", render: (r) => `${r.user?.first_name} ${r.user?.last_name}` },
            { key: "email", header: "Email", render: (r) => r.user?.email },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
          ]}
          empty="No members yet."
        />
      </Card>

      <Modal open={courseModal} onClose={() => setCourseModal(false)} title="Attach course">
        <ErrorBanner message={error} />
        <form onSubmit={handleAddCourse} className="space-y-4">
          <Field label="Course">
            <select required className={inputClass} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              <option value="">Select a course</option>
              {courses.filter((c) => !attachedCourseIds.has(c.id)).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setCourseModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Attach"}</Button>
          </div>
        </form>
      </Modal>

      <Modal open={memberModal} onClose={() => setMemberModal(false)} title="Add member">
        <ErrorBanner message={error} />
        <form onSubmit={handleAddMember} className="space-y-4">
          <Field label="User">
            <select required className={inputClass} value={userId} onChange={(e) => setUserId(e.target.value)}>
              <option value="">Select a user</option>
              {users.filter((u) => !memberUserIds.has(u.id)).map((u) => (
                <option key={u.id} value={u.id}>{u.first_name} {u.last_name} ({u.email})</option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setMemberModal(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Add"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
