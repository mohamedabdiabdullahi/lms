import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import { adminApi } from "../../../lib/adminApi";
import { Badge, Button, Card, ErrorBanner, FileUploadField, inputClass } from "../../../components/dashboard/ui";
import { fileUrl } from "../../../lib/adminApi";

function ContentItem({ content }) {
  return (
    <li className="rounded-lg border border-slate-100 px-3 py-2.5 text-sm">
      <p className="font-medium text-slate-800">{content.title}</p>
      {content.content_type === "video" || content.content_type === "document" ? (
        <>
          {content.file_url && (
            <a href={fileUrl(content.file_url)} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-600">
              Open file →
            </a>
          )}
          {content.external_url && (
            <a href={content.external_url} target="_blank" rel="noreferrer" className="ml-3 text-xs font-semibold text-brand-600">
              Open link →
            </a>
          )}
          {content.body && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-500">{content.body}</p>}
        </>
      ) : content.content_type === "link" ? (
        content.external_url && (
          <a href={content.external_url} target="_blank" rel="noreferrer" className="text-xs font-semibold text-brand-600">
            Open link →
          </a>
        )
      ) : (
        content.body && <p className="mt-1 whitespace-pre-wrap text-xs text-slate-500">{content.body}</p>
      )}
    </li>
  );
}

function AssignmentCard({ assignment, token, onSubmitted }) {
  const [text, setText] = useState(assignment.my_submission?.submission_text || "");
  const [fileUrlValue, setFileUrlValue] = useState(assignment.my_submission?.file_url || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const submission = assignment.my_submission;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await adminApi.submitAssignment(token, assignment.id, { submission_text: text, file_url: fileUrlValue });
      onSubmitted();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-100 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-800">{assignment.title}</p>
        {submission && <Badge status={submission.status} />}
      </div>
      {assignment.instructions && <p className="mt-1 text-xs text-slate-500">{assignment.instructions}</p>}

      {submission?.status === "reviewed" ? (
        <div className="mt-2 rounded-lg bg-success-50 p-2.5 text-xs">
          <p className="font-semibold text-success-600">Score: {submission.score ?? "—"}{assignment.max_score ? ` / ${assignment.max_score}` : ""}</p>
          {submission.feedback && <p className="mt-1 text-slate-600">{submission.feedback}</p>}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-2 space-y-2">
          <ErrorBanner message={error} />
          <textarea
            rows={3}
            className={inputClass}
            placeholder="Write your submission..."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <FileUploadField value={fileUrlValue} onChange={setFileUrlValue} />
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>{saving ? "Submitting..." : submission ? "Resubmit" : "Submit"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

function QuizCard({ quiz, token, onCompleted }) {
  const [answers, setAnswers] = useState({});
  const [result, setResult] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const attempts = quiz.my_attempts || [];
  const attemptsUsed = attempts.length;
  const attemptsRemaining = quiz.max_attempts ? quiz.max_attempts - attemptsUsed : null;
  const bestScore = attempts.length ? Math.max(...attempts.map((a) => Number(a.score))) : null;
  const canAttempt = quiz.max_attempts === null || attemptsRemaining > 0;

  const handleSelect = (questionId, optionId) => setAnswers((a) => ({ ...a, [questionId]: optionId }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (Object.keys(answers).length < quiz.questions.length) {
      setError("Answer every question before submitting.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = quiz.questions.map((q) => ({ question_id: q.id, selected_option_id: answers[q.id] }));
      const data = await adminApi.submitQuizAttempt(token, quiz.id, payload);
      setResult(data.attempt);
      onCompleted();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-lg border border-slate-100 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-800">{quiz.title}</p>
        {bestScore !== null && <Badge status={bestScore >= quiz.passing_score ? "completed" : "withdrawn"} />}
      </div>
      <p className="mt-1 text-xs text-slate-500">
        Pass at {quiz.passing_score}%{quiz.max_attempts ? ` · ${attemptsUsed}/${quiz.max_attempts} attempts used` : ""}
        {bestScore !== null && ` · best score ${bestScore}%`}
      </p>

      {result ? (
        <div className={`mt-3 rounded-lg p-3 text-sm ${result.passed ? "bg-success-50" : "bg-red-50"}`}>
          <p className={`font-semibold ${result.passed ? "text-success-600" : "text-red-600"}`}>
            {result.passed ? "Passed" : "Not passed"} — score {result.score}%
          </p>
          {canAttempt && (
            <button type="button" className="mt-2 text-xs font-semibold text-brand-600" onClick={() => { setResult(null); setAnswers({}); }}>
              Try again
            </button>
          )}
        </div>
      ) : !canAttempt ? (
        <p className="mt-2 text-xs text-slate-400">No attempts remaining.</p>
      ) : (
        <form onSubmit={handleSubmit} className="mt-3 space-y-3">
          <ErrorBanner message={error} />
          {quiz.questions.map((q) => (
            <div key={q.id}>
              <p className="text-xs font-medium text-slate-700">{q.question_text}</p>
              <div className="mt-1 space-y-1">
                {q.options.map((o) => (
                  <label key={o.id} className="flex items-center gap-2 text-xs text-slate-600">
                    <input type="radio" name={`q-${q.id}`} checked={answers[q.id] === o.id} onChange={() => handleSelect(q.id, o.id)} />
                    {o.option_text}
                  </label>
                ))}
              </div>
            </div>
          ))}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>{saving ? "Submitting..." : "Submit quiz"}</Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default function CourseLearn() {
  const { token } = useAuth();
  const { slug } = useParams();
  const [data, setData] = useState(undefined);
  const [error, setError] = useState("");
  const [busyTopic, setBusyTopic] = useState(null);

  const load = () =>
    adminApi
      .learn(token, slug)
      .then((d) => setData(d))
      .catch((e) => {
        setError(e.message);
        setData(null);
      });

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, slug]);

  const toggleComplete = async (topic) => {
    setBusyTopic(topic.id);
    try {
      await adminApi.updateTopicProgress(token, topic.id, !topic.my_progress?.completed_at);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyTopic(null);
    }
  };

  if (data === undefined) return <p className="text-sm text-slate-400">Loading...</p>;

  if (data === null) {
    return (
      <div>
        <Link to="/dashboard/student/learning" className="text-sm font-semibold text-brand-600">← Back to my learning</Link>
        <ErrorBanner message={error || "Unable to load this course."} />
      </div>
    );
  }

  return (
    <div>
      <Link to="/dashboard/student/learning" className="text-sm font-semibold text-brand-600">← Back to my learning</Link>
      <h1 className="mt-3 text-2xl font-extrabold text-slate-900">{data.course_title}</h1>

      <div className="mt-6 space-y-4">
        {data.units.length === 0 && (
          <Card className="p-10 text-center text-sm text-slate-400">No content published for this course yet.</Card>
        )}
        {data.units.map((unit) => (
          <Card key={unit.id} className="p-5">
            <h2 className="font-bold text-slate-900">{unit.title}</h2>
            <div className="mt-4 space-y-4">
              {unit.topics.map((topic) => {
                const completed = Boolean(topic.my_progress?.completed_at);
                return (
                  <div key={topic.id} className="rounded-xl border border-slate-200 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-800">{topic.title}</p>
                      <Button
                        variant={completed ? "primary" : "secondary"}
                        disabled={busyTopic === topic.id}
                        onClick={() => toggleComplete(topic)}
                      >
                        {completed ? "✓ Completed" : "Mark complete"}
                      </Button>
                    </div>

                    {topic.contents.length > 0 && (
                      <ul className="mt-3 space-y-2">
                        {topic.contents.map((c) => <ContentItem key={c.id} content={c} />)}
                      </ul>
                    )}

                    {topic.assignments.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {topic.assignments.map((a) => (
                          <AssignmentCard key={a.id} assignment={a} token={token} onSubmitted={load} />
                        ))}
                      </div>
                    )}

                    {topic.quizzes.length > 0 && (
                      <div className="mt-3 space-y-2">
                        {topic.quizzes.map((q) => (
                          <QuizCard key={q.id} quiz={q} token={token} onCompleted={load} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
