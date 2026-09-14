import { Link } from "react-router-dom";

export default function ProgramCard({ program }) {
  const courseCount = program.course_count ?? program.courseCount ?? 0;

  return (
    <Link
      to={`/programs/${program.slug}`}
      className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-6 transition hover:-translate-y-1 hover:border-brand-300 hover:shadow-lg hover:shadow-brand-900/5"
    >
      <span className="inline-flex w-fit items-center rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
        Program
      </span>
      <h3 className="mt-4 text-lg font-semibold text-slate-900 group-hover:text-brand-700">
        {program.name}
      </h3>
      <p className="mt-2 flex-1 text-sm text-slate-500">{program.description}</p>
      <div className="mt-5 flex items-center justify-between text-sm">
        <span className="text-slate-400">{courseCount} course{courseCount === 1 ? "" : "s"}</span>
        <span className="font-semibold text-brand-600 group-hover:translate-x-0.5 transition-transform">
          View program →
        </span>
      </div>
    </Link>
  );
}
