import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, Field, FileUploadField, Modal, inputClass } from "../../../components/dashboard/ui";

const CONTENT_TYPES = ["video", "document", "link", "text"];

function emptyOptions(type) {
  return type === "true_false"
    ? [{ option_text: "True", is_correct: true }, { option_text: "False", is_correct: false }]
    : [{ option_text: "", is_correct: true }, { option_text: "", is_correct: false }];
}

function QuestionModal({ open, onClose, onSave, saving, error, initial }) {
  const [form, setForm] = useState({ question_text: "", question_type: "multiple_choice", points: 1, options: emptyOptions("multiple_choice") });

  useEffect(() => {
    if (open) {
      setForm(
        initial
          ? { question_text: initial.question_text, question_type: initial.question_type, points: initial.points, options: initial.options.map((o) => ({ option_text: o.option_text, is_correct: o.is_correct })) }
          : { question_text: "", question_type: "multiple_choice", points: 1, options: emptyOptions("multiple_choice") }
      );
    }
  }, [open, initial]);

  const setType = (question_type) => {
    setForm((f) => ({ ...f, question_type, options: initial && initial.question_type === question_type ? f.options : emptyOptions(question_type) }));
  };

  const setOptionText = (i, text) => {
    setForm((f) => ({ ...f, options: f.options.map((o, idx) => (idx === i ? { ...o, option_text: text } : o)) }));
  };

  const setCorrect = (i) => {
    setForm((f) => ({ ...f, options: f.options.map((o, idx) => ({ ...o, is_correct: idx === i })) }));
  };

  const addOption = () => setForm((f) => ({ ...f, options: [...f.options, { option_text: "", is_correct: false }] }));
  const removeOption = (i) => setForm((f) => ({ ...f, options: f.options.filter((_, idx) => idx !== i) }));

  return (
    <Modal open={open} onClose={onClose} title={initial ? "Edit question" : "New question"} wide>
      <ErrorBanner message={error} />
      <form onSubmit={(e) => { e.preventDefault(); onSave(form); }} className="space-y-4">
        <Field label="Question">
          <textarea required rows={2} className={inputClass} value={form.question_text} onChange={(e) => setForm({ ...form, question_text: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Type">
            <select className={inputClass} value={form.question_type} onChange={(e) => setType(e.target.value)} disabled={!!initial}>
              <option value="multiple_choice">Multiple choice</option>
              <option value="true_false">True / False</option>
            </select>
          </Field>
          <Field label="Points">
            <input type="number" min="0" className={inputClass} value={form.points} onChange={(e) => setForm({ ...form, points: e.target.value })} />
          </Field>
        </div>

        <Field label="Options — select the correct one">
          <div className="space-y-2">
            {form.options.map((o, i) => (
              <div key={i} className="flex items-center gap-2">
                <input type="radio" name="correct" checked={o.is_correct} onChange={() => setCorrect(i)} />
                <input
                  required
                  className={inputClass}
                  value={o.option_text}
                  disabled={form.question_type === "true_false"}
                  onChange={(e) => setOptionText(i, e.target.value)}
                />
                {form.question_type === "multiple_choice" && form.options.length > 2 && (
                  <button type="button" onClick={() => removeOption(i)} className="text-slate-400 hover:text-red-600">✕</button>
                )}
              </div>
            ))}
          </div>
          {form.question_type === "multiple_choice" && (
            <button type="button" onClick={addOption} className="mt-2 text-xs font-semibold text-brand-600">+ Add option</button>
          )}
        </Field>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
        </div>
      </form>
    </Modal>
  );
}

export default function CourseContent() {
  const { token } = useAuth();
  const { id: courseId } = useParams();
  const navigate = useNavigate();
  const [units, setUnits] = useState(null);
  const [expanded, setExpanded] = useState(new Set());
  const [error, setError] = useState("");
  const [modal, setModal] = useState(null); // {type, mode, parentId, item}
  const [questionModal, setQuestionModal] = useState(null); // {mode, quizId, item}
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({});

  const load = () => adminApi.listCourseContent(token, courseId).then((d) => setUnits(d.units)).catch((e) => setError(e.message));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, courseId]);

  const toggle = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const openModal = (type, mode, parentId, item) => {
    setError("");
    if (type === "unit") setForm(item ? { title: item.title, description: item.description || "", sort_order: item.sort_order } : { title: "", description: "", sort_order: 0 });
    if (type === "topic") setForm(item ? { title: item.title, description: item.description || "", sort_order: item.sort_order, is_required: item.is_required } : { title: "", description: "", sort_order: 0, is_required: true });
    if (type === "content") setForm(item ? { title: item.title, content_type: item.content_type, body: item.body || "", external_url: item.external_url || "", file_url: item.file_url || "", duration_seconds: item.duration_seconds || "" } : { title: "", content_type: "video", body: "", external_url: "", file_url: "", duration_seconds: "" });
    if (type === "assignment") setForm(item ? { title: item.title, instructions: item.instructions || "", max_score: item.max_score || "", model_answer: item.model_answer || "" } : { title: "", instructions: "", max_score: "", model_answer: "" });
    if (type === "quiz") setForm(item ? { title: item.title, description: item.description || "", passing_score: item.passing_score, max_attempts: item.max_attempts || "", time_limit_minutes: item.time_limit_minutes || "" } : { title: "", description: "", passing_score: 70, max_attempts: "", time_limit_minutes: "" });
    setModal({ type, mode, parentId, item });
  };

  const handleDelete = async (type, id) => {
    if (!window.confirm("Delete this? This cannot be undone.")) return;
    try {
      if (type === "unit") await adminApi.deleteUnit(token, id);
      if (type === "topic") await adminApi.deleteTopic(token, id);
      if (type === "content") await adminApi.deleteContent(token, id);
      if (type === "assignment") await adminApi.deleteAssignment(token, id);
      if (type === "quiz") await adminApi.deleteQuiz(token, id);
      if (type === "question") await adminApi.deleteQuestion(token, id);
      load();
    } catch (e) {
      setError(e.message);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const { type, mode, parentId, item } = modal;
      if (type === "unit") {
        mode === "create" ? await adminApi.createUnit(token, courseId, form) : await adminApi.updateUnit(token, item.id, form);
      } else if (type === "topic") {
        mode === "create" ? await adminApi.createTopic(token, parentId, form) : await adminApi.updateTopic(token, item.id, form);
      } else if (type === "content") {
        mode === "create" ? await adminApi.createContent(token, parentId, form) : await adminApi.updateContent(token, item.id, form);
      } else if (type === "assignment") {
        const payload = { ...form, max_score: form.max_score ? Number(form.max_score) : null };
        mode === "create" ? await adminApi.createAssignment(token, parentId, payload) : await adminApi.updateAssignment(token, item.id, payload);
      } else if (type === "quiz") {
        const payload = {
          ...form,
          passing_score: Number(form.passing_score),
          max_attempts: form.max_attempts ? Number(form.max_attempts) : null,
          time_limit_minutes: form.time_limit_minutes ? Number(form.time_limit_minutes) : null,
        };
        mode === "create" ? await adminApi.createQuiz(token, parentId, payload) : await adminApi.updateQuiz(token, item.id, payload);
      }
      setModal(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveQuestion = async (questionForm) => {
    setSaving(true);
    setError("");
    try {
      const payload = { ...questionForm, points: Number(questionForm.points) };
      if (questionModal.mode === "create") {
        await adminApi.createQuestion(token, questionModal.quizId, payload);
      } else {
        await adminApi.updateQuestion(token, questionModal.item.id, payload);
      }
      setQuestionModal(null);
      load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (units === null) return <p className="text-sm text-slate-400">Loading...</p>;

  return (
    <div>
      <Link to="/dashboard/instructor/courses" className="text-sm font-semibold text-brand-600">← Back to my courses</Link>
      <div className="mt-3 flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-slate-900">Course content</h1>
        <Button onClick={() => openModal("unit", "create")}>+ Add unit</Button>
      </div>

      <div className="mt-4"><ErrorBanner message={error} /></div>

      {units.length === 0 && (
        <Card className="p-10 text-center text-sm text-slate-400">No units yet — add one to start building this course.</Card>
      )}

      <div className="space-y-4">
        {units.map((unit) => (
          <Card key={unit.id} className="overflow-hidden">
            <div className="flex items-center justify-between gap-3 p-4">
              <button onClick={() => toggle(unit.id)} className="flex flex-1 items-center gap-3 text-left">
                <span className="text-slate-400">{expanded.has(unit.id) ? "▾" : "▸"}</span>
                <span className="font-semibold text-slate-900">{unit.title}</span>
                <Badge status={unit.status} />
              </button>
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => openModal("unit", "edit", null, unit)}>Edit</Button>
                <Button variant="secondary" onClick={() => openModal("topic", "create", unit.id)}>+ Topic</Button>
                <Button variant="danger" onClick={() => handleDelete("unit", unit.id)}>Delete</Button>
              </div>
            </div>

            {expanded.has(unit.id) && (
              <div className="space-y-3 border-t border-slate-100 bg-slate-50 p-4">
                {unit.topics.length === 0 && <p className="text-sm text-slate-400">No topics yet.</p>}
                {unit.topics.map((topic) => (
                  <div key={topic.id} className="rounded-xl border border-slate-200 bg-white p-4">
                    <div className="flex items-center justify-between gap-3">
                      <button onClick={() => toggle(`t-${topic.id}`)} className="flex flex-1 items-center gap-3 text-left">
                        <span className="text-slate-400">{expanded.has(`t-${topic.id}`) ? "▾" : "▸"}</span>
                        <span className="font-medium text-slate-800">{topic.title}</span>
                        <Badge status={topic.status} />
                      </button>
                      <div className="flex gap-2">
                        <Button variant="secondary" onClick={() => openModal("topic", "edit", unit.id, topic)}>Edit</Button>
                        <Button variant="danger" onClick={() => handleDelete("topic", topic.id)}>Delete</Button>
                      </div>
                    </div>

                    {expanded.has(`t-${topic.id}`) && (
                      <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Lessons</h4>
                            <Button variant="ghost" onClick={() => openModal("content", "create", topic.id)}>+ Add lesson</Button>
                          </div>
                          <ul className="mt-2 space-y-2">
                            {topic.contents.map((c) => (
                              <li key={c.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                                <span>{c.title} <span className="text-slate-400">({c.content_type})</span></span>
                                <div className="flex gap-2">
                                  <Button variant="ghost" onClick={() => openModal("content", "edit", topic.id, c)}>Edit</Button>
                                  <Button variant="danger" onClick={() => handleDelete("content", c.id)}>Delete</Button>
                                </div>
                              </li>
                            ))}
                            {topic.contents.length === 0 && <p className="text-xs text-slate-400">No lessons yet.</p>}
                          </ul>
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Assignments</h4>
                            <Button variant="ghost" onClick={() => openModal("assignment", "create", topic.id)}>+ Add assignment</Button>
                          </div>
                          <ul className="mt-2 space-y-2">
                            {topic.assignments.map((a) => (
                              <li key={a.id} className="flex items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-sm">
                                <span>{a.title} {a.max_score && <span className="text-slate-400">/ {a.max_score} pts</span>}</span>
                                <div className="flex gap-2">
                                  <Button variant="ghost" onClick={() => navigate(`/dashboard/instructor/assignments/${a.id}/submissions`)}>Submissions</Button>
                                  <Button variant="ghost" onClick={() => openModal("assignment", "edit", topic.id, a)}>Edit</Button>
                                  <Button variant="danger" onClick={() => handleDelete("assignment", a.id)}>Delete</Button>
                                </div>
                              </li>
                            ))}
                            {topic.assignments.length === 0 && <p className="text-xs text-slate-400">No assignments yet.</p>}
                          </ul>
                        </div>

                        <div>
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">Quizzes</h4>
                            <Button variant="ghost" onClick={() => openModal("quiz", "create", topic.id)}>+ Add quiz</Button>
                          </div>
                          <div className="mt-2 space-y-3">
                            {topic.quizzes.map((q) => (
                              <div key={q.id} className="rounded-lg border border-slate-100 p-3">
                                <div className="flex items-center justify-between">
                                  <span className="text-sm font-medium">{q.title} <span className="text-slate-400">— pass {q.passing_score}%{q.max_attempts ? `, ${q.max_attempts} attempts` : ""}</span></span>
                                  <div className="flex gap-2">
                                    <Button variant="ghost" onClick={() => openModal("quiz", "edit", topic.id, q)}>Edit</Button>
                                    <Button variant="danger" onClick={() => handleDelete("quiz", q.id)}>Delete</Button>
                                  </div>
                                </div>
                                <ul className="mt-2 space-y-1.5">
                                  {q.questions.map((question) => (
                                    <li key={question.id} className="flex items-center justify-between rounded-md bg-slate-50 px-2.5 py-1.5 text-xs">
                                      <span>{question.question_text}</span>
                                      <div className="flex gap-2">
                                        <button type="button" className="text-brand-600" onClick={() => setQuestionModal({ mode: "edit", quizId: q.id, item: question })}>Edit</button>
                                        <button type="button" className="text-red-600" onClick={() => handleDelete("question", question.id)}>Delete</button>
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                                <button
                                  type="button"
                                  className="mt-2 text-xs font-semibold text-brand-600"
                                  onClick={() => { setError(""); setQuestionModal({ mode: "create", quizId: q.id, item: null }); }}
                                >
                                  + Add question
                                </button>
                              </div>
                            ))}
                            {topic.quizzes.length === 0 && <p className="text-xs text-slate-400">No quizzes yet.</p>}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        ))}
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal ? `${modal.mode === "create" ? "New" : "Edit"} ${modal.type}` : ""} wide={modal?.type === "assignment" || modal?.type === "content"}>
        <ErrorBanner message={error} />
        {modal && (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Field label="Title">
              <input required className={inputClass} value={form.title || ""} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>

            {(modal.type === "unit" || modal.type === "topic" || modal.type === "quiz") && (
              <Field label="Description">
                <textarea rows={3} className={inputClass} value={form.description || ""} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
            )}

            {modal.type === "content" && (
              <>
                <Field label="Type">
                  <select className={inputClass} value={form.content_type} onChange={(e) => setForm({ ...form, content_type: e.target.value })}>
                    {CONTENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </Field>
                {form.content_type === "video" && (
                  <>
                    <Field label="Video file">
                      <FileUploadField value={form.file_url} onChange={(url) => setForm({ ...form, file_url: url })} accept="video/*" />
                    </Field>
                    <Field label="Or an external URL (e.g. YouTube)">
                      <input className={inputClass} value={form.external_url} onChange={(e) => setForm({ ...form, external_url: e.target.value })} placeholder="https://..." />
                    </Field>
                  </>
                )}
                {form.content_type === "link" && (
                  <Field label="URL">
                    <input className={inputClass} value={form.external_url} onChange={(e) => setForm({ ...form, external_url: e.target.value })} placeholder="https://..." />
                  </Field>
                )}
                {form.content_type === "document" && (
                  <>
                    <Field label="Document file">
                      <FileUploadField value={form.file_url} onChange={(url) => setForm({ ...form, file_url: url })} accept=".pdf,.doc,.docx,.ppt,.pptx,.txt" />
                    </Field>
                    <Field label="Or paste content directly">
                      <textarea rows={4} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                    </Field>
                  </>
                )}
                {form.content_type === "text" && (
                  <Field label="Content">
                    <textarea rows={4} className={inputClass} value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })} />
                  </Field>
                )}
                <Field label="Duration (seconds, optional)">
                  <input type="number" min="0" className={inputClass} value={form.duration_seconds} onChange={(e) => setForm({ ...form, duration_seconds: e.target.value })} />
                </Field>
              </>
            )}

            {modal.type === "assignment" && (
              <>
                <Field label="Instructions">
                  <textarea rows={4} className={inputClass} value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} />
                </Field>
                <Field label="Max score">
                  <input type="number" min="0" className={inputClass} value={form.max_score} onChange={(e) => setForm({ ...form, max_score: e.target.value })} />
                </Field>
                <Field label="Model answer (instructor only, never shown to students)">
                  <textarea rows={3} className={inputClass} value={form.model_answer} onChange={(e) => setForm({ ...form, model_answer: e.target.value })} />
                </Field>
              </>
            )}

            {modal.type === "quiz" && (
              <div className="grid grid-cols-3 gap-4">
                <Field label="Passing score (%)">
                  <input type="number" min="0" max="100" className={inputClass} value={form.passing_score} onChange={(e) => setForm({ ...form, passing_score: e.target.value })} />
                </Field>
                <Field label="Max attempts">
                  <input type="number" min="1" placeholder="Unlimited" className={inputClass} value={form.max_attempts} onChange={(e) => setForm({ ...form, max_attempts: e.target.value })} />
                </Field>
                <Field label="Time limit (min)">
                  <input type="number" min="1" placeholder="None" className={inputClass} value={form.time_limit_minutes} onChange={(e) => setForm({ ...form, time_limit_minutes: e.target.value })} />
                </Field>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-2">
              <Button type="button" variant="secondary" onClick={() => setModal(null)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save"}</Button>
            </div>
          </form>
        )}
      </Modal>

      <QuestionModal
        open={!!questionModal}
        onClose={() => setQuestionModal(null)}
        onSave={handleSaveQuestion}
        saving={saving}
        error={error}
        initial={questionModal?.item}
      />
    </div>
  );
}
