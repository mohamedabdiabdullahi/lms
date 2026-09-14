export default function PageHeader({ eyebrow, title, description }) {
  return (
    <section className="border-b border-slate-200 bg-slate-50">
      <div className="mx-auto max-w-6xl px-5 py-16">
        {eyebrow && (
          <span className="text-xs font-semibold uppercase tracking-wide text-brand-600">
            {eyebrow}
          </span>
        )}
        <h1 className="mt-2 text-3xl font-extrabold text-slate-900 sm:text-4xl">{title}</h1>
        {description && <p className="mt-3 max-w-2xl text-slate-500">{description}</p>}
      </div>
    </section>
  );
}
