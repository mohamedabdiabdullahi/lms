import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../lib/api";
import { samplePrograms, sampleCourses } from "../data/sample";
import CourseCard from "../components/CourseCard";
import { Loader, EmptyState } from "../components/states";

export default function ProgramDetail() {
  const { slug } = useParams();
  const [program, setProgram] = useState(undefined);

  useEffect(() => {
    setProgram(undefined);
    api
      .getProgram(slug)
      .then((data) => setProgram(data.program))
      .catch(() => {
        const fallback = samplePrograms.find((p) => p.slug === slug);
        setProgram(
          fallback
            ? { ...fallback, courses: sampleCourses.filter((c) => c.program?.name === fallback.name) }
            : null
        );
      });
  }, [slug]);

  if (program === undefined) return <Loader label="Loading program..." />;

  if (program === null) {
    return (
      <div className="mx-auto max-w-3xl px-5 py-20">
        <EmptyState title="Program not found" description="It may have been unpublished or moved." />
        <div className="mt-6 text-center">
          <Link to="/programs" className="text-sm font-semibold text-brand-600">← Back to programs</Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto max-w-6xl px-5 py-16">
          <Link to="/programs" className="text-sm font-semibold text-brand-600">← Back to programs</Link>
          <h1 className="mt-4 text-3xl font-extrabold text-slate-900 sm:text-4xl">{program.name}</h1>
          <p className="mt-3 max-w-2xl text-slate-500">{program.description}</p>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="text-xl font-bold text-slate-900">Courses in this program</h2>
        {!program.courses?.length ? (
          <div className="mt-6">
            <EmptyState title="No courses published yet" description="Courses will appear here once added." />
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {program.courses.map((c) => (
              <CourseCard key={c.id ?? c.slug} course={c} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
