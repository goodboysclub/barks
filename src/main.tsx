import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { createSfx } from './audio/sfx.ts';
import { createVoice } from './audio/voice.ts';
import { createStore } from './game/storage.ts';
import { overHttps } from './links.ts';
import { parseChallenge } from './share/challenge.ts';
import { refreshFor, takeovers } from './update.ts';
import './styles.css';

const start = () => {
  // Where the player came in, kept for the reload that shows a new version.
  const entry = location.href;
  const challenge = parseChallenge(location.pathname, location.search);
  // One route: the duel is kept in memory and the address goes back to "/".
  if (location.pathname !== '/' || location.search) history.replaceState(null, '', '/');

  // Both stay silent until the 18+ tap, which also says whether to play with sound.
  const sfx = createSfx();
  const voice = createVoice();
  // Memory only: every fresh launch asks for the 18+ tap again.
  const session = { adult: false, busy: false };

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App
        store={createStore(() => window.localStorage)}
        sfx={sfx}
        voice={voice}
        session={session}
        languages={navigator.languages ?? [navigator.language]}
        challenge={challenge}
      />
    </StrictMode>,
  );

  // A new version takes over as soon as it is downloaded, and the page reloads itself to show it:
  // at once while the player is still at the door, otherwise once he is back on the home screen and leaves the app.
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    const workers = navigator.serviceWorker;
    // Nothing to reload on the very first visit, when the first worker takes the page.
    let replaced = false;
    const taken = takeovers(workers.controller !== null);
    const refresh = () => {
      if (!refreshFor({ replaced, adult: session.adult, hidden: document.hidden, busy: session.busy })) return;
      // The address is "/" by now: a duel link is opened again as it came, or its duel would be lost.
      if (entry !== location.href) location.replace(entry);
      else location.reload();
    };
    workers.addEventListener('controllerchange', () => {
      replaced = taken();
      refresh();
    });
    window.addEventListener('load', () => {
      workers.register('/sw.js').then((registration) => {
        // An app left open, or brought back from the background, looks for a new version too.
        document.addEventListener('visibilitychange', () => {
          if (document.hidden) refresh();
          else registration.update().catch(() => undefined);
        });
      }).catch(() => undefined);
    });
  }
};

// Opened over plain http, the page goes to the same address over https and starts there.
const secure = overHttps(location.href);
if (secure) location.replace(secure);
else start();
