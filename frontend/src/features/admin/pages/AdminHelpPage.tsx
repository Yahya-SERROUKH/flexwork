import { card, muted } from "../components/styles";
import { FAQ } from "../faq";

export function AdminHelpPage() {
  return (
    <main className="min-h-screen bg-[#f7f8fb] text-[#1b2a4a]">
      <div className="grid max-w-[1320px] grid-cols-1 gap-6 px-4 py-7 sm:px-8">
        <div>
          <h1 className="text-[32px] leading-tight font-bold tracking-tight">Aide</h1>
          <p className={muted}>Les réponses aux questions les plus fréquentes.</p>
        </div>
        {FAQ.map(({ title, items }) => (
          <section key={title} className={card}>
            <h2 className="text-xl font-bold">{title}</h2>
            <div className="divide-y divide-[#dfe4ee]">
              {items.map(({ question, answer }) => (
                <details key={question} open={question === FAQ[0].items[0].question}>
                  <summary className="cursor-pointer py-3 font-bold">{question}</summary>
                  <p className={`${muted} pb-4`}>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  );
}
