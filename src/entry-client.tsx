// Browser entry. If the server already rendered the page, React "hydrates" it (keeps the HTML
// and attaches events); in `npm run dev` there is no server HTML and the page is rendered here.
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { hydrateCache, type QueryResult } from './lib/ssr';
import './styles.css';

const root = document.getElementById('root')!;
// Data the server used for this page (a JSON array of [key, result] pairs).
const raw = document.getElementById('kezin-data')?.textContent?.trim() ?? '';
if (raw.startsWith('[')) {
  try {
    hydrateCache(JSON.parse(raw) as [string, QueryResult][]);
  } catch {
    /* no server data: the page loads it itself */
  }
}

const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

if (root.hasChildNodes()) {
  hydrateRoot(root, app, {
    onRecoverableError: (error) => console.error('[hydration]', error),
  });
}
else createRoot(root).render(app);
