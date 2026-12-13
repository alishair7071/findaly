import type { Run } from '../../types';
import { Steps } from '../Steps';

/** How Findaly understood the product, and what it did with that. */
export function ProductTab({ run: { product, steps } }: { run: Run }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-2">
      {product && (
        <section className="card space-y-5 p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-bold">What you sell</h2>
            <p className="mt-1 text-soft">{product.summary}</p>
          </div>
          {product.customerTypes.length > 0 && (
            <div>
              <h2 className="text-xl font-bold">Who needs it most</h2>
              <ul className="mt-1 divide-y divide-line">
                {product.customerTypes.map(({ name, why }) => (
                  <li key={name} className="py-2.5">
                    <span className="block font-semibold first-letter:uppercase">{name}</span>
                    <span className="text-soft">{why}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {product.existingCustomers.length > 0 && (
            <div>
              <h2 className="text-xl font-bold">Already your customers</h2>
              <p className="mt-1 text-soft">Findaly left these out: {product.existingCustomers.join(', ')}</p>
            </div>
          )}
        </section>
      )}
      <section className="card p-5 sm:p-6">
        <h2 className="mb-4 text-xl font-bold">What Findaly did</h2>
        <Steps steps={steps} />
      </section>
    </div>
  );
}
