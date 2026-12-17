import { describe, expect, it } from 'vitest';
import { refreshFor } from '../src/update.ts';

const at = (moment: Partial<Parameters<typeof refreshFor>[0]>) =>
  refreshFor({ replaced: true, adult: true, hidden: false, busy: false, ...moment });

describe('a new version reaching an open page', () => {
  it('reloads nothing on a first visit, when the first worker takes the page', () => {
    for (const adult of [false, true]) for (const hidden of [false, true]) for (const busy of [false, true]) {
      expect(refreshFor({ replaced: false, adult, hidden, busy })).toBeNull();
    }
  });

  it('reloads at once at the 18+ door, where the player came in: a duel link keeps its duel', () => {
    expect(at({ adult: false })).toBe('entry');
    expect(at({ adult: false, hidden: true })).toBe('entry');
  });

  it('never reloads during a level, the challenge or a result, even with the app in the background', () => {
    expect(at({ busy: true })).toBeNull();
    expect(at({ busy: true, hidden: true })).toBeNull();
  });

  it('never reloads under the player’s fingers on the home screen', () => {
    expect(at({})).toBeNull();
  });

  it('reloads once the player is on the home screen and the app goes to the background', () => {
    expect(at({ hidden: true })).toBe('home');
  });
});
