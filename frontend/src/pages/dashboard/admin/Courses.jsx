import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, FileUploadField, Modal, Table, inputClass } from "../../../components/dashboard/ui";
import { fileUrl } from "../../../lib/adminApi";

const STATUSES = ["draft", "published", "archived"];
const emptyForm = { title: "", description: "", status: "draft", program_id: "", instructor_id: "", estimated_hours: "", thumbnail: "" };

export default function Courses() {
  const { token } = useAuth();
  const [courses, setCourses] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [instructors, setInstructors] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listCourses(token, { limit: 100 }).then((d) => setCourses(d.courses));

  useEffect(() => {
    load();
    adminApi.listPrograms(token, { limit: 100 }).then((d) => setPrograms(d.programs));
    adminApi.listUsers(token, { role: "INSTRUCTOR", limit: 100 }).then((d) => setInstructors(d.users));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openCreate = () => {
    setForm(emptyForm);
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (course) => {
    setForm({
      title: course.title,
      description: course.description || "",
      status: course.status,
      program_id: course.program_id,
      instructor_id: course.instructor_id || "",
      estimated_hours: course.estimated_hours || "",
      thumbnail: course.thumbnail || "",
    });
    setError("");
    setModal({ mode: "edit", course });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const payload = {
      ...form,
      instructor_id: form.instructor_id || null,
      estimated_hours: form.estimated_hours ? Number(form.estimated_hours) : null,
    };
    try {
      if (modal.mode === "create") {
        await adminApi.createCourse(token, payload);
      } else {
        await adminApi.updateCourse(token, modal.course.id, payload);
      }
      setModal(null);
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
          <h1 className="text-2xl font-extrabold text-slate-900">Courses</h1>
          <p className="mt-1 text-sm text-slate-500">Assign an instructor and a program to each course.</p>
        </div>
        <Button onClick={openCreate}>+ New course</Button>
      </div>

      <Card className="mt-6">
        <Table
          rows={courses}
          columns={[
            {
              key: "thumbnail",
              header: "",
              render: (r) =>
                r.thumbnail ? (
                  <img src={fileUrl(r.thumbnail)} alt="" className="h-10 w-16 rounded-md object-cover" />
                ) : (
                  <div className="h-10 w-16 rounded-md bg-slate-100" />
                ),
            },
            { key: "title", header: "Title" },
            { key: "program", header: "Program", render: (r) => r.program?.name || "—" },
            { key: "instructor_name", header: "Instructor", render: (r) => r.instructor_name || "Unassigned" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
          ]}
          onRowClick={openEdit}
        />
      </Card>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === "create" ? "New course" : "Edit course"} wide>
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Title">
            <input required className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          </Field>
          <Field label="Description">
            <textarea rows={3} className={inputClass} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </Field>
          <Field label="Thumbnail">
            <div className="flex items-center gap-3">
              {form.thumbnail && <img src={fileUrl(form.thumbnail)} alt="" className="h-14 w-24 rounded-lg object-cover" />}
              <FileUploadField value={form.thumbnail} onChange={(url) => setForm({ ...form, thumbnail: url })} accept="image/*" />
            </div>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Program">
              <select required className={inputClass} value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })}>
                <option value="">Select a program</option>
                {programs.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field label="Instructor">
              <select className={inputClass} value={form.instructor_id} onChange={(e) => setForm({ ...form, instructor_id: e.target.value })}>
                <option value="">Unassigned</option>
                {instructors.map((i) => (
                  <option key={i.id} value={i.id}>{i.first_name} {i.last_name}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field label="Estimated hours">
              <input type="number" min="0" step="0.5" className={inputClass} value={form.estimated_hours} onChange={(e) => setForm({ ...form, estimated_hours: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
