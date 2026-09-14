import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { adminApi, fileUrl } from "../lib/adminApi";
import { sampleCourses } from "../data/sample";
import { Loader, EmptyState } from "../components/states";
import { useAuth } from "../context/AuthContext";

export default function CourseDetail() {
  const { slug } = useParams();
  const { user, token } = useAuth();
  const [course, setCourse] = useState(undefined);
  const [enrollState, setEnrollState] = useState("idle"); // idle | loading | done | error
  const [enrollError, setEnrollError] = useState("");

  useEffect(() => {
    setCourse(undefined);
    api
      .getCourse(slug)
      .then((data) => setCourse(data.course))
      .catch(() => {
        setCourse(sampleCourses.find((c) => c.slug === slug) ?? null);
      });
  }, [slug]);

  const handleEnroll = async () => {
    if (!course?.id) return;
    setEnrollState("loading");
    setEnrollError("");
    try {
      await adminApi.enroll(token, { course_id: course.id });
      setEnrollState("done");
    } catch (err) {
      setEnrollState("error");
      setEnrollError(err.message);
    }
  };

  if (course === undefined) return <Loader label="Loading course..." />;

  if (course === null) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <EmptyState title="Course not found" description="It may have been unpublished or moved." />
        <div className="mt-6 text-center">
          <Link to="/courses" className="text-sm font-semibold text-brand-600">← Back to courses</Link>
        </div>
      </div>
    );
  }

  const isSample = typeof course.id === "string" && course.id.startsWith("sample-");

  return (
    <section className="mx-auto max-w-3xl px-5 py-16">
      <Link to="/courses" className="text-sm font-semibold text-brand-600">← Back to courses</Link>

      {course.thumbnail ? (
        <img src={fileUrl(course.thumbnail)} alt="" className="mt-6 h-64 w-full rounded-2xl object-cover" />
      ) : (
        <div className="mt-6 flex h-40 w-full items-center justify-center rounded-2xl bg-gradient-to-br from-brand-100 to-accent-100 text-5xl">
          🎓
        </div>
      )}

      {course.program?.name && (
        <span className="mt-4 inline-flex w-fit items-center rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-700">
          {course.program.name}
        </span>
      )}

      <h1 className="mt-3 text-3xl font-extrabold text-slate-900 sm:text-4xl">{course.title}</h1>
      <p className="mt-4 text-slate-600">{course.description}</p>

      <dl className="mt-8 grid grid-cols-2 gap-6 rounded-2xl border border-slate-200 p-6 sm:grid-cols-3">
        <div>
          <dt className="text-xs uppercase tracking-wide text-slate-400">Duration</dt>
          <dd className="mt-1 font-semibold text-slate-800">
            {course.estimated_hours ? `${course.estimated_hours} hours` : "Self-paced"}
          </dd>
        </div>
        {course.instructor_id !== undefined && (
          <div>
            <dt className="text-xs uppercase tracking-wide text-slate-400">Format</dt>
            <dd className="mt-1 font-semibold text-slate-800">Online</dd>
          </div>
        )}
      </dl>

      {course.curriculum?.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-bold text-slate-900">Course content</h2>
          <p className="mt-1 text-sm text-slate-500">
            Enroll to unlock every video, lesson, quiz, and assignment below.
          </p>
          <div className="mt-4 space-y-3">
            {course.curriculum.map((unit) => (
              <div key={unit.id} className="rounded-xl border border-slate-200">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-800">
                  {unit.title}
                </div>
                <div className="divide-y divide-slate-100">
                  {unit.topics.map((topic) => (
                    <div key={topic.id} className="px-4 py-3">
                      <p className="text-sm font-medium text-slate-700">{topic.title}</p>
                      {topic.items.length > 0 && (
                        <ul className="mt-1.5 space-y-1">
                          {topic.items.map((item, i) => (
                            <li key={i} className="flex items-center gap-2 text-sm text-slate-500">
                              <span>{item.icon}</span>
                              {item.title}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {isSample ? (
        <Link
          to="/register"
          className="mt-10 inline-flex rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700"
        >
          Create an account to enroll
        </Link>
      ) : !user ? (
        <Link
          to="/register"
          className="mt-10 inline-flex rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700"
        >
          Create an account to enroll
        </Link>
      ) : user.role !== "PARTICIPANT" ? (
        <p className="mt-10 text-sm text-slate-500">
          Signed in as {user.role.toLowerCase()} — enrollment is for student accounts.
        </p>
      ) : enrollState === "done" ? (
        <p className="mt-10 rounded-lg bg-success-50 px-4 py-3 text-sm font-semibold text-success-600">
          You're enrolled! Find it under{" "}
          <Link to="/dashboard/student/learning" className="underline">My Learning</Link>.
        </p>
      ) : (
        <div className="mt-10">
          {enrollState === "error" && (
            <p className="mb-3 rounded-lg bg-red-50 px-4 py-2.5 text-sm text-red-600">{enrollError}</p>
          )}
          <button
            onClick={handleEnroll}
            disabled={enrollState === "loading"}
            className="rounded-lg bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-sm shadow-brand-600/30 transition hover:bg-brand-700 disabled:opacity-60"
          >
            {enrollState === "loading" ? "Enrolling..." : "Enroll now"}
          </button>
        </div>
      )}
    </section>
  );
}
