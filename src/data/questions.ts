// Abante Minds' own questions, from the owner's videos of the app (level 3 of Decimals: add and subtract), for the one to try
// on its phone. The film opens on the first, so the app comes up where the film left it. Each is worked the way the app works it: from what is taken away up to the next whole number, then on.
export interface Question {
  ask: string;
  unit?: string;
  answer: string;
  /** What is taken away, the whole number after it, and what it is taken from. */
  from: number;
  stop: number;
  to: number;
  /** A nudge, not the answer. */
  hint: string;
  /** About how much it should be: what a miss is held up against. */
  about: string;
  /** Misses with a reason of their own. */
  slips?: Record<string, string>;
}
export const questions: Question[] = [
  {
    ask: 'A tank holds 18 L of water. 6.25 L is used for cooking and 5.875 L for washing. How much water is left?',
    unit: 'L',
    answer: '5.875',
    from: 12.125,
    stop: 13,
    to: 18,
    hint: 'First find how much was used in all.',
    about: 'About 12 L was used, so a little less than 6 L is left.',
    slips: { '11.75': 'That takes off the cooking. The washing used some too.', '12.125': 'That is how much was used. How much is left?' },
  },
  {
    ask: '7 − 2.35 = ?',
    answer: '4.65',
    from: 2.35,
    stop: 3,
    to: 7,
    hint: 'Fill the empty places with zeros: write 7 as 7.00.',
    about: 'It should be a little less than 5.',
    slips: { '5.35': 'The 2 came off, but the .35 has to come off too.', '4.75': 'Very close. Check the borrowing in the tenths.', '5.65': 'Very close. Check the borrowing from the 7.' },
  },
  {
    ask: 'A store has 20 kg of rice. It sells 9.5 kg in the morning and 2.375 kg in the afternoon. How many kilograms are left?',
    unit: 'kg',
    answer: '8.125',
    from: 11.875,
    stop: 12,
    to: 20,
    hint: 'First find how much was sold in all.',
    about: 'Almost 12 kg was sold, so a little more than 8 kg is left.',
    slips: { '10.5': 'That takes off the morning. The afternoon sold some too.', '11.875': 'That is how much was sold. How much is left?' },
  },
];
