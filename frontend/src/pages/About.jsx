import PageHeader from "../components/PageHeader";

const values = [
  {
    title: "Practical first",
    description: "Every course is built around real projects, not just theory.",
  },
  {
    title: "Clear progress",
    description: "Learners always know what's next and how far they've come.",
  },
  {
    title: "Open access",
    description: "Learning shouldn't be gated behind confusing pricing or paywalls.",
  },
];

export default function About() {
  return (
    <>
      <PageHeader
        eyebrow="About"
        title="Building a better way to learn online"
        description="EduCore is a learning management platform focused on structured programs, practical courses, and honest progress tracking."
      />

      <section className="mx-auto max-w-4xl px-5 py-16">
        <p className="text-slate-600">
          This site is the provisional public front-end for the EduCore
          learning platform. It's the starting point — next we're building
          out the learner and admin dashboard so programs, courses, and
          enrollments can be managed directly, and this content will connect
          to real, published data.
        </p>

        <div className="mt-12 grid gap-6 sm:grid-cols-3">
          {values.map((v) => (
            <div key={v.title} className="rounded-2xl border border-slate-200 p-6">
              <h3 className="font-semibold text-slate-900">{v.title}</h3>
              <p className="mt-2 text-sm text-slate-500">{v.description}</p>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
