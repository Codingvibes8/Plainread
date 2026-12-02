import { describe, expect, it } from 'vitest';
import { ROUNDS, choose, currentOptions, initCalibration, skipRest } from '../src/lib/calibration';

const noSwap = ROUNDS.map(() => false);

describe('calibration', () => {
  it('has six rounds in the specified order', () => {
    expect(ROUNDS.map((r) => r.id)).toEqual(['font', 'size', 'spacing', 'line-height', 'theme-1', 'theme-2']);
  });
  it('builds each round on earlier choices', () => {
    let s = initCalibration(noSwap);
    s = choose(s, 1); // atkinson
    s = choose(s, 1); // 22px
    const [a, b] = currentOptions(s);
    expect(a.font).toBe('atkinson');
    expect(b.size).toBe(22);
  });
  it('respects swapped display order', () => {
    const s = initCalibration(ROUNDS.map(() => true));
    expect(currentOptions(s)[0].font).toBe('atkinson');
    expect(choose(s, 0).profile.font).toBe('atkinson');
  });
  it('"about the same" takes a middle value', () => {
    let s = choose(initCalibration(noSwap), 'same');
    s = choose(s, 'same');
    expect(s.profile.size).toBe(20);
  });
  it('compares the round 5 winner against mist', () => {
    let s = initCalibration(noSwap);
    for (let i = 0; i < 4; i++) s = choose(s, 0);
    s = choose(s, 1); // paper
    const [a, b] = currentOptions(s);
    expect([a.theme, b.theme]).toEqual(['paper', 'mist']);
    s = choose(s, 1);
    expect(s.done).toBe(true);
    expect(s.profile.theme).toBe('mist');
  });
  it('can skip the rest', () => {
    expect(skipRest(initCalibration(noSwap)).done).toBe(true);
  });
});
