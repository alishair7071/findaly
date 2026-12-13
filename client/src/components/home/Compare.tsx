import type { ReactNode } from 'react';

/** The same company as a lead list shows it, and as Findaly shows it. */
export function Compare() {
  return (
    <section className="border-y border-line bg-white py-20 sm:py-28">
      <div className="wrap">
        <h2 className="title max-w-3xl">A name is not a reason to write</h2>
        <p className="mt-5 max-w-xl text-lg text-soft">
          A lead list tells you that a company exists. Findaly shows you why it may need you now.
        </p>
        <div className="mt-12 grid items-stretch gap-5 lg:grid-cols-[2fr_3fr]">
          <div className="rounded-2xl border border-line bg-page p-6 sm:p-8">
            <h3 className="text-lg font-bold text-soft">A normal lead list</h3>
            <dl className="mt-6 divide-y divide-line">
              {[
                ['Company', 'Credal'],
                ['Website', 'credal.ai'],
                ['Industry', 'Software'],
              ].map(([label, value]) => (
                <Row key={label} label={label}>
                  {value}
                </Row>
              ))}
              <Row label="Why now?">
                <span className="text-soft">It does not say</span>
              </Row>
            </dl>
          </div>
          <div className="rounded-2xl border-2 border-brand bg-white p-6 shadow-lift sm:p-8">
            <h3 className="text-lg font-bold text-brand">Findaly</h3>
            <dl className="mt-6 divide-y divide-line">
              <Row label="Company">Credal, credal.ai</Row>
              <Row label="Why now?">It scrapes over 6M URLs a month for user agents, so it needs web data at scale.</Row>
              <Row label="Proof">
                <span className="text-lg leading-relaxed">
                  <mark className="marker marker-scroll">
                    We scrape more than 6M URLs a month for our users&rsquo; agents without any web scraping code.
                  </mark>
                </span>
                <span className="mt-1.5 block text-sm font-normal text-soft">
                  From{' '}
                  <a
                    href="https://firecrawl.dev/customers"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-brand underline"
                  >
                    firecrawl.dev/customers
                  </a>
                </span>
              </Row>
              <Row label="Write to">Ravin Thambapillai, Co-Founder &amp; CEO</Row>
            </dl>
          </div>
        </div>
      </div>
    </section>
  );
}

const Row = ({ label, children }: { label?: string; children: ReactNode }) => (
  <div className="grid gap-x-5 gap-y-1 py-3.5 sm:grid-cols-[6rem_1fr]">
    <dt className="text-soft">{label}</dt>
    <dd className="font-medium">{children}</dd>
  </div>
);
