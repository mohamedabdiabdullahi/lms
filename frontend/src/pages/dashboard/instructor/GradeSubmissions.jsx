import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi, fileUrl } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, Modal, inputClass } from "../../../components/dashboard/ui";

export default function GradeSubmissions() {
  const { token } = useAuth();
  const { id: assignmentId } = useParams();
  const [submissions, setSubmissions] = useState(null);
  const [grading, setGrading] = useState(null);
  const [form, setForm] = useState({ score: "", feedback: "" });
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = () => adminApi.listSubmissions(token, assignmentId).then((d) => setSubmissions(d.submissions)).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, assignmentId]);

  const openGrade = (submission) => {
    setForm({ score: submission.score || "", feedback: submission.feedback || "" });
    setError("");
    setGrading(submission);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.gradeSubmission(token, grading.id, {
        score: form.score ? Number(form.score) : null,
        feedback: form.feedback,
        status: "reviewed",
      });
      setGrading(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (submissions === null) return <p className="text-sm text-slate-400">Loading...</p>;

  return (
    <div>
      <h1 className="text-2xl font-extrabold text-slate-900">Grade submissions</h1>
      <p className="mt-1 text-sm text-slate-500">Review student work and leave a score and feedback.</p>

      <div className="mt-4"><ErrorBanner message={error} /></div>

      {submissions.length === 0 ? (
        <Card className="p-10 text-center text-sm text-slate-400">No submissions yet.</Card>
      ) : (
        <div className="space-y-4">
          {submissions.map((s) => (
            <Card key={s.id} className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-semibold text-slate-900">{s.user?.first_name} {s.user?.last_name}</p>
                  <p className="text-xs text-slate-400">{s.user?.email} · submitted {new Date(s.submitted_at).toLocaleString()}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Badge status={s.status} />
                  <Button variant="secondary" onClick={() => openGrade(s)}>{s.status === "reviewed" ? "Re-grade" : "Grade"}</Button>
                </div>
              </div>
              {s.submission_text && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-slate-50 p-3 text-sm text-slate-700">{s.submission_text}</p>}
              {s.file_url && <a href={fileUrl(s.file_url)} target="_blank" rel="noreferrer" className="mt-3 inline-block text-sm font-semibold text-brand-600">View submitted file →</a>}
              {s.status === "reviewed" && (
                <div className="mt-3 rounded-lg bg-success-50 p-3 text-sm">
                  <p className="font-semibold text-success-600">Score: {s.score ?? "—"}</p>
                  {s.feedback && <p className="mt-1 text-slate-600">{s.feedback}</p>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={!!grading} onClose={() => setGrading(null)} title="Grade submission">
        <ErrorBanner message={error} />
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Score">
            <input type="number" min="0" className={inputClass} value={form.score} onChange={(e) => setForm({ ...form, score: e.target.value })} />
          </Field>
          <Field label="Feedback">
            <textarea rows={4} className={inputClass} value={form.feedback} onChange={(e) => setForm({ ...form, feedback: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={() => setGrading(null)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Submit grade"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
