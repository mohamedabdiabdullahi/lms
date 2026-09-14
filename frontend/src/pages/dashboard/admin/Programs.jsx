import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const STATUSES = ["draft", "published", "archived"];
const emptyForm = { name: "", description: "", status: "draft" };

export default function Programs() {
  const { token } = useAuth();
  const [programs, setPrograms] = useState(null);
  const [modal, setModal] = useState(null); // null | { mode: "create" | "edit", program? }
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listPrograms(token, { limit: 100 }).then((d) => setPrograms(d.programs));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openCreate = () => {
    setForm(emptyForm);
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (program) => {
    setForm({ name: program.name, description: program.description || "", status: program.status });
    setError("");
    setModal({ mode: "edit", program });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (modal.mode === "create") {
        await adminApi.createProgram(token, form);
      } else {
        await adminApi.updateProgram(token, modal.program.id, form);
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
          <h1 className="text-2xl font-extrabold text-slate-900">Programs</h1>
          <p className="mt-1 text-sm text-slate-500">Every status — draft, published, archived.</p>
        </div>
        <Button onClick={openCreate}>+ New program</Button>
      </div>

      <Card className="mt-6">
        <Table
          rows={programs}
          columns={[
            { key: "name", header: "Name" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            { key: "course_count", header: "Courses" },
            { key: "slug", header: "Slug" },
            {
              key: "graduation",
              header: "",
              render: (r) => (
                <Link
                  to={`/dashboard/admin/programs/${r.id}/graduation`}
                  onClick={(e) => e.stopPropagation()}
                  className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Graduation →
                </Link>
              ),
            },
          ]}
          onRowClick={openEdit}
        />
      </Card>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === "create" ? "New program" : "Edit program"}>
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Name">
            <input
              required
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </Field>
          <Field label="Description">
            <textarea
              rows={3}
              className={inputClass}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </Field>
          <Field label="Status">
            <select
              className={inputClass}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              {STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
