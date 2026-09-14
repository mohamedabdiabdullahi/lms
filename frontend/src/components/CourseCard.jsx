import { Link } from "react-router-dom";
import { fileUrl } from "../lib/adminApi";

export default function CourseCard({ course }) {
  const programName = course.program?.name;

  return (
    <Link
      to={`/courses/${course.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-1 hover:border-accent-300 hover:shadow-lg hover:shadow-accent-900/5"
    >
      {course.thumbnail ? (
        <img src={fileUrl(course.thumbnail)} alt="" className="h-40 w-full object-cover" />
      ) : (
        <div className="flex h-40 w-full items-center justify-center bg-gradient-to-br from-brand-100 to-accent-100 text-4xl">
          🎓
        </div>
      )}

      <div className="flex flex-1 flex-col p-6">
        {programName && (
          <span className="inline-flex w-fit items-center rounded-full bg-accent-50 px-3 py-1 text-xs font-semibold text-accent-700">
            {programName}
          </span>
        )}
        <h3 className="mt-4 text-lg font-semibold text-slate-900 group-hover:text-brand-700">
          {course.title}
        </h3>
        <p className="mt-2 flex-1 text-sm text-slate-500">{course.description}</p>
        <div className="mt-5 flex items-center justify-between text-sm">
          <span className="text-slate-400">
            {course.estimated_hours ? `${course.estimated_hours}h` : "Self-paced"}
          </span>
          <span className="font-semibold text-brand-600 group-hover:translate-x-0.5 transition-transform">
            View course →
          </span>
        </div>
      </div>
    </Link>
  );
}
