import { Link } from '../lib/navigation';

export function Footer() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-8 text-soft">
        <p>
          <span className="font-bold text-ink">Findaly</span> finds your next customers, with proof.
        </p>
        <nav aria-label="More" className="flex flex-wrap gap-x-6 [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center [&>a:hover]:text-brand">
          <Link to="/s/demo">Example</Link>
          <a href="https://github.com/alishair7071/findaly" target="_blank" rel="noreferrer">
            Code on GitHub
          </a>
          <a href="https://www.olostep.com" target="_blank" rel="noreferrer">
            Web data by Olostep
          </a>
        </nav>
      </div>
    </footer>
  );
}
