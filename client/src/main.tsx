import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { connect, messageOf } from './lib/api';
import { App } from './App';
import './index.css';

const root = createRoot(document.getElementById('root')!);

connect()
  .then(() =>
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    ),
  )
  .catch((error: unknown) => root.render(<p className="p-8 text-center">{messageOf(error)}</p>));
