import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { createSfx } from './audio/sfx.ts';
import { createVoice } from './audio/voice.ts';
import { createStore } from './game/storage.ts';
import { parseChallenge } from './share/challenge.ts';
import { refreshFor } from './update.ts';
import './styles.css';

// Where the player came in, kept for a reload at the door.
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
  let had = workers.controller !== null;
  const refresh = () => {
    const to = refreshFor({ replaced, adult: session.adult, hidden: document.hidden, busy: session.busy });
    // The address is "/" by now: a duel link is opened again as it came, or its duel would be lost.
    if (to === 'entry' && entry !== location.href) location.replace(entry);
    else if (to) location.reload();
  };
  workers.addEventListener('controllerchange', () => {
    replaced = had;
    had = true;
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
