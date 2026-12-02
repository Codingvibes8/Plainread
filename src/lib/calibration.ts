import { DEFAULT_PROFILE, updateProfile, type Profile } from './profile';

/**
 * Guided calibration: six rounds of side-by-side comparisons. Each round's
 * variants are built on top of the choices made so far, so by round six the
 * reader is comparing backgrounds in the font, size and spacing they picked.
 */

export type Choice = 0 | 1 | 'same';

export type Round = {
  id: string;
  title: string;
  /** Plain question shown above the two samples. */
  question: string;
  variants: (current: Profile) => [Partial<Profile>, Partial<Profile>];
  /** What "About the same" means for this round. */
  same: (current: Profile) => Partial<Profile>;
};

export const SAMPLE_TEXT = [
  'The river was low that summer, and the old stepping stones showed again for the first time in years. Children crossed them in the mornings, counting each stone out loud.',
  'By August the town had started to talk about rain. Farmers watched the sky, shopkeepers watched the farmers, and the river kept its own slow pace through the middle of it all.',
];

const mid = (a: number, b: number) => (a + b) / 2;

export const ROUNDS: Round[] = [
  {
    id: 'font',
    title: 'Font',
    question: 'Which one is easier to read?',
    variants: () => [{ font: 'lexend' }, { font: 'atkinson' }],
    same: (c) => ({ font: c.font }),
  },
  {
    id: 'size',
    title: 'Text size',
    question: 'Which size feels more comfortable?',
    variants: () => [{ size: 18 }, { size: 22 }],
    same: () => ({ size: 20 }),
  },
  {
    id: 'spacing',
    title: 'Letter and word spacing',
    question: 'Which spacing is easier to follow?',
    variants: () => [
      { letterSpacing: 0.01, wordSpacing: 0.06 },
      { letterSpacing: 0.08, wordSpacing: 0.3 },
    ],
    same: () => ({ letterSpacing: mid(0.01, 0.08), wordSpacing: mid(0.06, 0.3) }),
  },
  {
    id: 'line-height',
    title: 'Line spacing',
    question: 'Which line spacing is easier to read?',
    variants: () => [{ lineHeight: 1.5 }, { lineHeight: 2 }],
    same: () => ({ lineHeight: 1.75 }),
  },
  {
    id: 'theme-1',
    title: 'Background',
    question: 'Which background is easier on your eyes?',
    variants: () => [{ theme: 'plain' }, { theme: 'paper' }],
    same: (c) => ({ theme: c.theme }),
  },
  {
    id: 'theme-2',
    title: 'Background, one more',
    question: 'Which background is easier on your eyes?',
    variants: (c) => [{ theme: c.theme === 'mist' ? 'plain' : c.theme }, { theme: 'mist' }],
    same: (c) => ({ theme: c.theme }),
  },
];

export type CalibrationState = {
  round: number;
  profile: Profile;
  /** For each round, true means variant 1 is shown first. */
  swapped: boolean[];
  done: boolean;
};

export function randomOrder(random: () => number = Math.random): boolean[] {
  return ROUNDS.map(() => random() < 0.5);
}

export function initCalibration(swapped: boolean[], start: Profile = DEFAULT_PROFILE): CalibrationState {
  return { round: 0, profile: { ...start }, swapped, done: false };
}

/** The two variants for the current round, in display order, as full profiles. */
export function currentOptions(state: CalibrationState): [Profile, Profile] {
  const round = ROUNDS[state.round];
  if (!round) return [state.profile, state.profile];
  const [a, b] = round.variants(state.profile).map((patch) => updateProfile(state.profile, patch)) as [
    Profile,
    Profile,
  ];
  return state.swapped[state.round] ? [b, a] : [a, b];
}

export function choose(state: CalibrationState, choice: Choice): CalibrationState {
  const round = ROUNDS[state.round];
  if (!round || state.done) return state;
  let profile: Profile;
  if (choice === 'same') {
    profile = updateProfile(state.profile, round.same(state.profile));
  } else {
    profile = currentOptions(state)[choice];
  }
  const next = state.round + 1;
  return { ...state, profile, round: next, done: next >= ROUNDS.length };
}

export function skipRest(state: CalibrationState): CalibrationState {
  return { ...state, done: true };
}
