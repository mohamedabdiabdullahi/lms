import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const TARGET_TYPES = ["global", "program", "course", "cohort"];
const STATUSES = ["draft", "published", "archived"];
const emptyForm = { title: "", body: "", target_type: "global", target_id: "", status: "draft", expires_at: "" };

export default function Announcements() {
  const { token } = useAuth();
  const [announcements, setAnnouncements] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [courses, setCourses] = useState([]);
  const [cohorts, setCohorts] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listAllAnnouncements(token).then((d) => setAnnouncements(d.announcements));

  useEffect(() => {
    load();
    adminApi.listPrograms(token, { limit: 100 }).then((d) => setPrograms(d.programs));
    adminApi.listCourses(token, { limit: 100 }).then((d) => setCourses(d.courses));
    adminApi.listCohorts(token, { limit: 100 }).then((d) => setCohorts(d.cohorts));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const targetOptions = { program: programs, course: courses, cohort: cohorts };
  const targetLabel = (a) => {
    if (a.target_type === "global") return "Everyone";
    const list = targetOptions[a.target_type] || [];
    const match = list.find((t) => t.id === a.target_id);
    return match ? (match.name || match.title) : `${a.target_type} #${a.target_id}`;
  };

  const openCreate = () => {
    setForm(emptyForm);
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (a) => {
    setForm({ title: a.title, body: a.body, target_type: a.target_type, target_id: a.target_id || "", status: a.status, expires_at: a.expires_at ? a.expires_at.slice(0, 10) : "" });
    setError("");
    setModal({ mode: "edit", announcement: a });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (modal.mode === "create") {
        await adminApi.createAnnouncement(token, form);
      } else {
        const { title, body, status, expires_at } = form;
        await adminApi.updateAnnouncement(token, modal.announcement.id, { title, body, status, expires_at: expires_at || null });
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
          <p className="mt-1 text-sm text-slate-500">Post to everyone, a program, a course, or a cohort.</p>
        </div>
        <Button onClick={openCreate}>+ New announcement</Button>
      </div>

      <div className="mt-4"><ErrorBanner message={error} /></div>

      <Card>
        <Table
          rows={announcements}
          columns={[
            { key: "title", header: "Title" },
            { key: "target", header: "Audience", render: (r) => `${r.target_type === "global" ? "Everyone" : `${r.target_type}: ${targetLabel(r)}`}` },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            { key: "created_by_name", header: "Posted by" },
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

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === "create" ? "New announcement" : "Edit announcement"} wide>
        <ErrorBanner message={error} />
        {modal && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Title">
              <input required className={inputClass} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label="Message">
              <textarea required rows={4} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
            </Field>

            {modal.mode === "create" && (
              <div className="grid grid-cols-2 gap-4">
                <Field label="Audience">
                  <select className={inputClass} value={form.target_type} onChange={(e) => setForm({ ...form, target_type: e.target.value, target_id: "" })}>
                    {TARGET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
                {form.target_type !== "global" && (
                  <Field label={form.target_type === "program" ? "Program" : form.target_type === "course" ? "Course" : "Cohort"}>
                    <select required className={inputClass} value={form.target_id} onChange={(e) => setForm({ ...form, target_id: e.target.value })}>
                      <option value="">Select...</option>
                      {(targetOptions[form.target_type] || []).map((t) => (
                        <option key={t.id} value={t.id}>{t.name || t.title}</option>
                      ))}
                    </select>
                  </Field>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <Field label="Status">
                <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </Field>
              <Field label="Expires (optional)">
                <input type="date" className={inputClass} value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} />
              </Field>
            </div>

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
