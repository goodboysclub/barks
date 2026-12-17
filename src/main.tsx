import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { createSfx } from './audio/sfx.ts';
import { createVoice } from './audio/voice.ts';
import { createStore } from './game/storage.ts';
import { parseChallenge } from './share/challenge.ts';
import './styles.css';

const challenge = parseChallenge(location.pathname, location.search);
// One route: the duel is kept in memory and the address goes back to "/".
if (location.pathname !== '/' || location.search) history.replaceState(null, '', '/');

// Both stay silent until the 18+ tap, which also says whether to play with sound.
const sfx = createSfx();
const voice = createVoice();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App
      store={createStore(() => window.localStorage)}
      sfx={sfx}
      voice={voice}
      session={{ adult: false }}
      languages={navigator.languages ?? [navigator.language]}
      challenge={challenge}
    />
  </StrictMode>,
);

// A new version waits for the next launch, so it never lands mid-round.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
