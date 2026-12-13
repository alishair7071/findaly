import { Plus } from 'lucide-react';

const QUESTIONS = [
  [
    'Where does Findaly look?',
    "On the customer pages of your competitors, in job posts on Ashby, Greenhouse and Lever, in posts on Reddit and Hacker News, and on the open web. Olostep finds and reads these pages live for every search.",
  ],
  [
    'How do I know the proof is real?',
    'Findaly compares every quote with the text of the page. If the words are not there, the company is not shown. You also get the link, so you can check it yourself.',
  ],
  [
    'Does it guess email addresses?',
    'No. It shows only what is published, with a link to the page. If there is no public email, it shows the contact page or LinkedIn instead.',
  ],
  ['Does it send messages for me?', 'Never. It writes a message when you ask. You change what you want and send it from your own account.'],
  [
    'What if my product has no website?',
    'Choose “No website” and describe what you sell and who needs it. This also works for physical products.',
  ],
  [
    'Do I need an account?',
    'No. Without one, your results stay for a day. With an account, every search stays saved and you can see who replied.',
  ],
] as const;

export function Questions() {
  return (
    <section className="wrap grid gap-x-12 gap-y-8 py-20 sm:py-28 lg:grid-cols-[2fr_3fr]">
      <h2 className="title">Good questions</h2>
      <div className="divide-y divide-line border-y border-line">
        {QUESTIONS.map(([question, answer]) => (
          <details key={question} className="group">
            <summary className="flex min-h-16 list-none items-center justify-between gap-4 py-4 text-lg font-semibold hover:text-brand [&::-webkit-details-marker]:hidden">
              {question}
              <Plus className="size-5 shrink-0 text-brand transition-transform group-open:rotate-45" aria-hidden />
            </summary>
            <p className="max-w-prose pb-6 text-soft">{answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
