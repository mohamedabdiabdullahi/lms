import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const STATUSES = ["draft", "published", "archived"];
const emptyForm = { title: "", body: "", target_id: "", status: "draft" };

export default function InstructorAnnouncements() {
  const { token } = useAuth();
  const [announcements, setAnnouncements] = useState(null);
  const [courses, setCourses] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.myAnnouncements(token).then((d) => setAnnouncements(d.announcements));

  useEffect(() => {
    load();
    adminApi.myCourses(token).then((d) => setCourses(d.courses));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const courseTitle = (id) => courses.find((c) => c.id === id)?.title || `Course #${id}`;

  const openCreate = () => {
    setForm({ ...emptyForm, target_id: courses[0]?.id || "" });
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (a) => {
    setForm({ title: a.title, body: a.body, target_id: a.target_id, status: a.status });
    setError("");
    setModal({ mode: "edit", announcement: a });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (modal.mode === "create") {
        await adminApi.createAnnouncement(token, { title: form.title, body: form.body, target_type: "course", target_id: form.target_id, status: form.status });
      } else {
        await adminApi.updateAnnouncement(token, modal.announcement.id, { title: form.title, body: form.body, status: form.status });
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this announcement?")) return;
    try {
      await adminApi.deleteAnnouncement(token, id);
      load();
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Announcements</h1>
          <p className="mt-1 text-sm text-slate-500">Post updates to students enrolled in your courses.</p>
        </div>
        <Button onClick={openCreate} disabled={courses.length === 0}>+ New announcement</Button>
      </div>

      <div className="mt-4"><ErrorBanner message={error} /></div>

      <Card>
        <Table
          rows={announcements}
          columns={[
            { key: "title", header: "Title" },
            { key: "course", header: "Course", render: (r) => courseTitle(r.target_id) },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            {
              key: "actions",
              header: "",
              render: (r) => (
                <div className="flex gap-2">
                  <Button variant="secondary" onClick={() => openEdit(r)}>Edit</Button>
                  <Button variant="danger" onClick={() => handleDelete(r.id)}>Delete</Button>
                </div>
              ),
            },
          ]}
          empty="No announcements yet."
        />
      </Card>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === "create" ? "New announcement" : "Edit announcement"}>
        <ErrorBanner message={error} />
        {modal && (
          <form onSubmit={handleSubmit} className="space-y-4">
            {modal.mode === "create" && (
              <Field label="Course">
                <select required className={inputClass} value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })}>
                  {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                </select>
              </Field>
            )}
            <Field label="Title">
              <input required className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Message">
              <textarea required rows={4} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
