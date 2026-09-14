import { useEffect, useState } from "react";
import { api } from "../lib/api";
import { samplePrograms } from "../data/sample";
import ProgramCard from "../components/ProgramCard";
import { Loader, EmptyState } from "../components/states";
import PageHeader from "../components/PageHeader";

export default function Programs() {
  const [programs, setPrograms] = useState(null);
  const [usingSample, setUsingSample] = useState(false);

  useEffect(() => {
    api
      .listPrograms()
      .then((data) => {
        if (data.programs?.length) {
          setPrograms(data.programs);
        } else {
          setPrograms(samplePrograms);
          setUsingSample(true);
        }
      })
      .catch(() => {
        setPrograms(samplePrograms);
        setUsingSample(true);
      });
  }, []);

  return (
    <>
      <PageHeader
        eyebrow="Programs"
        title="Structured programs to guide your learning"
        description="Each program bundles a sequence of courses designed to take you from fundamentals to job-ready skills."
      />

      <section className="mx-auto max-w-6xl px-5 pb-20">
        {usingSample && (
          <p className="mb-6 rounded-lg bg-amber-50 px-4 py-2 text-sm text-amber-700">
            Showing sample programs — publish real programs from the dashboard to replace these.
          </p>
        )}

        {programs === null && <Loader label="Loading programs..." />}

        {programs?.length === 0 && (
          <EmptyState title="No programs published yet" description="Check back soon." />
        )}

        {programs && programs.length > 0 && (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.map((p) => (
              <ProgramCard key={p.id} program={p} />
            ))}
          </div>
        )}
      </section>
    </>
  );
}
