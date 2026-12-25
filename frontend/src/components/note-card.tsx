/** The white card for things the commentator or Drona says. */
export function NoteCard({ title, extra, className = "", children }: { title: string; extra?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={`shrink-0 rounded-[22px] bg-white px-[18px] py-3.5 ${className}`}>
      <div className="flex items-center gap-2">
        <h2 className="text-[0.82rem] font-extrabold text-clay uppercase">{title}</h2>
        {extra}
      </div>
      <div className="mt-1 text-[1.3rem] leading-[1.35] font-bold">{children}</div>
    </section>
  );
}
