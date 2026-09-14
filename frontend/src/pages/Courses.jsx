import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { sampleCourses } from "../data/sample";
import CourseCard from "../components/CourseCard";
import { Loader, EmptyState } from "../components/states";
import PageHeader from "../components/PageHeader";

export default function Courses() {
  const [courses, setCourses] = useState(null);
  const [usingSample, setUsingSample] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    api
      .listCourses(search ? { search } : {})
      .then((data) => {
        if (data.courses?.length) {
          setCourses(data.courses);
          setUsingSample(false);
        } else if (!search) {
          setCourses(sampleCourses);
          setUsingSample(true);
        } else {
          setCourses([]);
          setUsingSample(false);
        }
      })
      .catch(() => {
        setCourses(sampleCourses);
        setUsingSample(true);
      });
  }, [search]);

  return (
    <>
      <PageHeader
        eyebrow="Courses"
        title="Browse all courses"
        description="Hands-on, project-based courses you can take on their own or as part of a program."
      />

      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <input
            type="search"
            placeholder="Search courses..."
            defaultValue={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-sm rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
          {usingSample && (
            <p className="rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-700">
              Showing sample courses.
            </p>
          )}
        </div>

        {courses === null && <Loader label="Loading courses..." />}

        {courses?.length === 0 && (
          <EmptyState title="No courses found" description="Try a different search term." />
        )}

        {courses && courses.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <CourseCard key={c.id} course={c} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
