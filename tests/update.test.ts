import { describe, expect, it } from 'vitest';
import { refreshFor, takeovers } from '../src/update.ts';

const at = (moment: Partial<Parameters<typeof refreshFor>[0]>) =>
  refreshFor({ replaced: true, adult: true, hidden: false, busy: false, ...moment });

describe('a new version reaching an open page', () => {
  it('reloads nothing on a first visit, when the first worker takes the page', () => {
    for (const adult of [false, true]) for (const hidden of [false, true]) for (const busy of [false, true]) {
      expect(refreshFor({ replaced: false, adult, hidden, busy })).toBe(false);
    }
  });

  it('reloads at once at the 18+ door', () => {
    expect(at({ adult: false })).toBe(true);
    expect(at({ adult: false, hidden: true })).toBe(true);
  });

  it('never reloads during a level, the challenge or a result, even with the app in the background', () => {
    expect(at({ busy: true })).toBe(false);
    expect(at({ busy: true, hidden: true })).toBe(false);
  });

  it('never reloads under the player’s fingers on the home screen', () => {
    expect(at({})).toBe(false);
  });

  it('reloads once the player is on the home screen and the app goes to the background', () => {
    expect(at({ hidden: true })).toBe(true);
  });
});

describe('the workers that take the page', () => {
  it('a first visit: the first worker replaces nothing, the next one does', () => {
    const taken = takeovers(false);
    expect(taken()).toBe(false);
    expect(taken()).toBe(true);
    expect(taken()).toBe(true);
  });

  it('a page already served by a worker: the first takeover is a new version', () => {
    expect(takeovers(true)()).toBe(true);
  });
});
