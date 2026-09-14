import { useEffect, useState } from "react";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, Table, inputClass } from "../../../components/dashboard/ui";

const STATUSES = ["active", "inactive", "suspended"];
const emptyForm = { first_name: "", last_name: "", email: "", password: "", role_id: "", status: "active" };

export default function Users() {
  const { token } = useAuth();
  const [users, setUsers] = useState(null);
  const [roles, setRoles] = useState([]);
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listUsers(token, { limit: 100 }).then((d) => setUsers(d.users));

  useEffect(() => {
    load();
    adminApi.listRoles(token).then((d) => setRoles(d.roles));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const openCreate = () => {
    setForm({ ...emptyForm, role_id: roles[0]?.id || "" });
    setError("");
    setModal({ mode: "create" });
  };

  const openEdit = (user) => {
    const role = roles.find((r) => r.name === user.role);
    setForm({ first_name: user.first_name, last_name: user.last_name, email: user.email, password: "", role_id: role?.id || "", status: user.status });
    setError("");
    setModal({ mode: "edit", user });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      if (modal.mode === "create") {
        const { password, ...rest } = form;
        await adminApi.createUser(token, { ...rest, password });
      } else {
        const { password, ...rest } = form;
        await adminApi.updateUser(token, modal.user.id, rest);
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
          <h1 className="text-2xl font-extrabold text-slate-900">Users</h1>
          <p className="mt-1 text-sm text-slate-500">Admins, instructors, and students in one place.</p>
        </div>
        <Button onClick={openCreate}>+ New user</Button>
      </div>

      <Card className="mt-6">
        <Table
          rows={users}
          columns={[
            { key: "name", header: "Name", render: (r) => `${r.first_name} ${r.last_name}` },
            { key: "email", header: "Email" },
            { key: "role", header: "Role" },
            { key: "status", header: "Status", render: (r) => <Badge status={r.status} /> },
          ]}
          onRowClick={openEdit}
        />
      </Card>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.mode === "create" ? "New user" : "Edit user"}>
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First name">
              <input required className={inputClass} value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
            </Field>
            <Field label="Last name">
              <input required className={inputClass} value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
            </Field>
          </div>
          <Field label="Email">
            <input required type="email" className={inputClass} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </Field>
          {modal?.mode === "create" && (
            <Field label="Password">
              <input required type="password" minLength={8} className={inputClass} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
            </Field>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Role">
              <select required className={inputClass} value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })}>
                {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </Field>
            <Field label="Status">
              <select className={inputClass} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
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
