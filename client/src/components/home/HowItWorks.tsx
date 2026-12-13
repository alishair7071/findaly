import { EXAMPLE } from '../../lib/example';

const STEPS = [
  {
    title: 'Learn your product',
    text: 'It reads your website, or your own words, and finds who you compete with.',
    result: `${EXAMPLE.competitors} competitors`,
  },
  {
    title: 'Search four sources',
    text: "Competitors' customer pages, job posts, public complaints and the open web, all at the same time.",
    result: `${EXAMPLE.found} possible customers`,
  },
  {
    title: 'Check the proof',
    text: 'Every quote must be on the page, word for word. Companies that do not fit are left out, with the reason.',
    result: `${EXAMPLE.kept} customers kept`,
  },
  {
    title: 'Find who to contact',
    text: 'The right person, and the email, phone or profile that the company publishes.',
    result: `${EXAMPLE.people} people, ${EXAMPLE.emails} emails`,
  },
  {
    title: 'Write the message',
    text: 'An email, a LinkedIn note or a public reply that starts from the proof.',
    result: 'You send it yourself',
  },
];

export function HowItWorks() {
  return (
    <section className="ruled bg-deep py-20 text-white sm:py-28">
      <div className="wrap">
        <h2 className="title max-w-3xl">From your website to a message worth sending</h2>
        <p className="mt-5 max-w-xl text-lg text-deep-soft">
          One search takes about 3 minutes. Olostep reads the live web, and Findaly decides what is worth your time. These
          are the results for {EXAMPLE.website}.
        </p>
        <ol className="mt-14 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map(({ title, text, result }, index) => (
            <li key={title} className="flex flex-col border-t border-deep-line pt-5">
              <span className="text-lg font-bold text-mark tabular-nums">{index + 1}</span>
              <h3 className="mt-3 text-xl font-bold">{title}</h3>
              <p className="mt-2 mb-5 text-deep-soft">{text}</p>
              <p className="mt-auto font-bold">
                <span className="marker py-0.5">{result}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
