import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../lib/api";
import { samplePrograms, sampleCourses } from "../data/sample";
import ProgramCard from "../components/ProgramCard";
import CourseCard from "../components/CourseCard";

const features = [
  {
    title: "Structured programs",
    description: "Follow curated learning paths built from real course sequences.",
    icon: "🎯",
  },
  {
    title: "Track your progress",
    description: "See exactly where you stand across every course you take.",
    icon: "📈",
  },
  {
    title: "Learn from practitioners",
    description: "Courses are built and reviewed by working instructors.",
    icon: "🧑‍🏫",
  },
  {
    title: "Flexible & self-paced",
    description: "Study on your schedule, from any device, at your own speed.",
    icon: "⏱️",
  },
];

const stats = [
  { value: "20+", label: "Courses in development" },
  { value: "5", label: "Learning programs" },
  { value: "100%", label: "Practical, project-based" },
];

export default function Home() {
  const [programs, setPrograms] = useState(samplePrograms);
  const [courses, setCourses] = useState(sampleCourses);

  useEffect(() => {
    api
      .listPrograms({ limit: 3 })
      .then((data) => {
        if (data.programs?.length) setPrograms(data.programs);
      })
      .catch(() => {});

    api
      .listCourses({ limit: 3 })
      .then((data) => {
        if (data.courses?.length) setCourses(data.courses);
      })
      .catch(() => {});
  }, []);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-brand-950">
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #818cf8 0, transparent 40%), radial-gradient(circle at 80% 0%, #f59e0b 0, transparent 35%)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-5 py-24 sm:py-32">
          <span className="inline-flex items-center rounded-full bg-white/10 px-4 py-1.5 text-xs font-semibold text-brand-100 ring-1 ring-white/20">
            Now enrolling — new cohorts opening soon
          </span>
          <h1 className="mt-6 max-w-2xl text-4xl font-extrabold leading-tight text-white sm:text-5xl">
            Learn skills that move your career forward.
          </h1>
          <p className="mt-5 max-w-xl text-lg text-brand-100/80">
            EduCore brings structured programs, hands-on courses, and progress
            tracking into one place — built for learners who want results,
            not just certificates.
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <Link
              to="/register"
              className="rounded-lg bg-accent-500 px-6 py-3 text-sm font-semibold text-brand-950 shadow-lg shadow-accent-500/30 transition hover:bg-accent-400"
            >
              Start learning free
            </Link>
            <Link
              to="/programs"
              className="rounded-lg border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Browse programs
            </Link>
          </div>

          <dl className="mt-16 grid max-w-lg grid-cols-3 gap-6 border-t border-white/10 pt-8">
            {stats.map((s) => (
              <div key={s.label}>
                <dt className="text-2xl font-extrabold text-white">{s.value}</dt>
                <dd className="mt-1 text-xs text-brand-100/70">{s.label}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="max-w-xl">
          <h2 className="text-3xl font-extrabold text-slate-900">
            Everything you need to actually finish what you start
          </h2>
          <p className="mt-3 text-slate-500">
            A simple, focused learning experience — no clutter, just programs,
            courses, and clear progress.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <div key={f.title} className="rounded-2xl border border-slate-200 p-6">
              <span className="text-2xl">{f.icon}</span>
              <h3 className="mt-4 font-semibold text-slate-900">{f.title}</h3>
              <p className="mt-2 text-sm text-slate-500">{f.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Featured programs */}
      <section className="bg-slate-50 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="flex items-end justify-between">
            <h2 className="text-2xl font-extrabold text-slate-900">Featured programs</h2>
            <Link to="/programs" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
              View all →
            </Link>
          </div>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </div>
        </div>
      </section>

      {/* Featured courses */}
      <section className="mx-auto max-w-6xl px-5 py-20">
        <div className="flex items-end justify-between">
          <h2 className="text-2xl font-extrabold text-slate-900">Popular courses</h2>
          <Link to="/courses" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            View all →
          </Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <CourseCard key={c.id} course={c} />
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="flex flex-col items-center gap-6 rounded-3xl bg-brand-600 px-8 py-14 text-center sm:px-16">
          <h2 className="text-3xl font-extrabold text-white">
            Ready to start your learning journey?
          </h2>
          <p className="max-w-md text-brand-100/90">
            Create a free account and enroll in your first program today.
          </p>
          <Link
            to="/register"
            className="rounded-lg bg-white px-6 py-3 text-sm font-semibold text-brand-700 transition hover:bg-brand-50"
          >
            Create free account
          </Link>
        </div>
      </section>
    </>
  );
}
