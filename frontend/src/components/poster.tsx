import { LanguagePicker } from "./language-picker";

/** The coloured top of an event screen, edge to edge, with rays like a wrestling poster. */
export function Poster({ title, note, className, children }: { title: string; note?: React.ReactNode; className: string; children: React.ReactNode }) {
  return (
    <section className={`relative -mx-4 shrink-0 rounded-b-[34px] px-4 pt-5 text-white ${className}`}>
      <div aria-hidden className="rays absolute inset-0 rounded-b-[34px]" />
      <header className="relative z-10 flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h1 className="headline">{title}</h1>
          {note}
        </div>
        <div className="text-ink">
          <LanguagePicker />
        </div>
      </header>
      <div className="relative">{children}</div>
    </section>
  );
}
