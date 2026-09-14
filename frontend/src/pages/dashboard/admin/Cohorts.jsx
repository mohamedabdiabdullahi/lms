import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const STATUSES = ["planned", "active", "completed", "archived"];
const emptyForm = { name: "", code: "", program_id: "", status: "planned", start_date: "", end_date: "" };

export default function Cohorts() {
  const { token } = useAuth();
  const navigate = useNavigate();
  const [cohorts, setCohorts] = useState(null);
  const [programs, setPrograms] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listCohorts(token, { limit: 100 }).then((d) => setCohorts(d.cohorts));

  useEffect(() => {
    load();
    adminApi.listPrograms(token, { limit: 100 }).then((d) => setPrograms(d.programs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.createCohort(token, form);
      setModalOpen(false);
      setForm(emptyForm);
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
          <h1 className="text-2xl font-extrabold text-slate-900">Cohorts</h1>
          <p className="mt-1 text-sm text-slate-500">Groups of students running through a program together.</p>
        </div>
        <Button onClick={() => { setForm(emptyForm); setError(""); setModalOpen(true); }}>+ New cohort</Button>
      </div>

      <Card className="mt-6">
        <Table
          rows={cohorts}
          columns={[
            { key: "name", header: "Name" },
            { key: "code", header: "Code" },
            { key: "program", header: "Program", render: (r) => r.program?.name || "—" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
            { key: "member_count", header: "Members" },
            { key: "course_count", header: "Courses" },
          ]}
          onRowClick={(row) => navigate(`/dashboard/admin/cohorts/${row.id}`)}
        />
      </Card>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="New cohort">
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Name">
            <input required className={inputClass} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label="Code">
            <input required className={inputClass} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. WEBDEV-2026-B" />
          </Field>
          <Field label="Program">
            <select required className={inputClass} value={form.program_id} onChange={(e) => setForm({ ...form, program_id: e.target.value })}>
              <option value="">Select a program</option>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start date">
              <input type="date" className={inputClass} value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
            </Field>
            <Field label="End date">
              <input type="date" className={inputClass} value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
            </Field>
          </div>
          <Field label="Status">
            <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
