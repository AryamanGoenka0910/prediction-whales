// One settings row: what it is on the left, its controls on the right
export function Section({ id, title, about, children }: { id: string; title: string; about?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="grid gap-x-12 gap-y-4 border-t border-line py-8 md:grid-cols-[15rem_minmax(0,1fr)]">
      <div>
        <h2 id={id} className="text-base font-semibold">{title}</h2>
        {about && <p className="mt-1 max-w-prose text-sm text-dim">{about}</p>}
      </div>
      <div className="min-w-0">{children}</div>
    </section>
  );
}
