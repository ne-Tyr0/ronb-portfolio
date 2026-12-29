// ORBIT, the owner's game for a terminal (their orbitalis_Minigame.py), line for line: what it asks, what it prints, how it waits,
// how it scores and how it sorts. Only the terminal under it is ours (desktop.ts). It was checked against the Python itself,
// the same keys to both (DESIGN.md "Bench: the laptop's screen is a real one").
export interface Terminal {
  print(text?: string): void;
  clear(): void;
  /** One key, without Enter. */
  getch(): Promise<string>;
  /** A line, after what it asks; number: what is wanted is one. */
  input(ask: string, number?: boolean): Promise<string>;
  sleep(seconds: number): Promise<void>;
  /** In seconds. */
  now(): number;
}
interface Mission { body: string; altitude: number; hint: boolean }
interface Run { name: string; score: number; time: number }

const G = 6.6743e-11;
const MAX_ATTEMPTS = 3;
const BODIES: Record<string, { mass: number; radius: number }> = {
  Earth: { mass: 5.972e24, radius: 6.371e6 },
  Moon: { mass: 7.342e22, radius: 1.737e6 },
  Mars: { mass: 6.417e23, radius: 3.389e6 },
  Venus: { mass: 4.867e24, radius: 6.052e6 },
};
const MISSIONS: Mission[] = [
  { body: 'Earth', altitude: 400, hint: true },
  { body: 'Moon', altitude: 100, hint: true },
  { body: 'Mars', altitude: 250, hint: true },
  { body: 'Venus', altitude: 300, hint: false },
];
const LINE = '='.repeat(42);

/** As Python writes a number to so many places: what lies just between two goes to the even one. */
export function fixed(x: number, places: number): string {
  const k = 10 ** places;
  if (Number.isInteger(x * 2 ** (places + 1)) && Math.abs(x * k) % 1 === 0.5) return (even(x * k) / k).toFixed(places);
  return x.toFixed(places);
}
const even = (x: number): number => (Math.abs(x) % 1 === 0.5 ? 2 * Math.round(x / 2) : Math.round(x));
/** What Python's float() takes; anything else is not a number. */
const float = (s: string): number => (/^[+-]?(\d+(_\d+)*\.?(\d+(_\d+)*)?|\.\d+(_\d+)*)(e[+-]?\d+(_\d+)*)?$/i.test(s) ? Number(s.replaceAll('_', '')) : NaN);
const centre = (s: string, wide: number): string => {
  const pad = Math.max(0, wide - s.length);
  const left = Math.floor(pad / 2) + (pad & wide & 1);
  return ' '.repeat(left) + s + ' '.repeat(pad - left);
};
const spaced = (s: string): string => [...s].join(' ');
const fold = (s: string): string => s.toLowerCase().replaceAll('ß', 'ss');

export function orbitalVelocity(name: string, altitude: number): number {
  const body = BODIES[name]!;
  return Math.sqrt((G * body.mass) / (body.radius + altitude * 1000)) / 1000;
}
export function formatTime(seconds: number): string {
  const total = even(seconds * 100);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${two(Math.floor(total / 6000))}:${two(Math.floor((total % 6000) / 100))}.${two(total % 100)}`;
}
function result(difference: number): [string, number] {
  if (difference <= 2) return ['PERFECT ORBIT', 100];
  if (difference <= 5) return ['STABLE ORBIT', 75];
  if (difference <= 10) return ['UNSTABLE ORBIT', 40];
  return ['MISSION FAILED', 0];
}
function comesBefore(a: Run, b: Run): boolean {
  if (a.score !== b.score) return a.score > b.score;
  if (a.time !== b.time) return a.time < b.time;
  if (a.name !== b.name) return a.name < b.name;
  return true;
}
function merge(left: Run[], right: Run[]): Run[] {
  const merged: Run[] = [];
  let [i, j] = [0, 0];
  while (i < left.length && j < right.length) merged.push(comesBefore(left[i]!, right[j]!) ? left[i++]! : right[j++]!);
  return [...merged, ...left.slice(i), ...right.slice(j)];
}
export function mergeSort(records: Run[]): Run[] {
  if (records.length <= 1) return [...records];
  const middle = Math.floor(records.length / 2);
  return merge(mergeSort(records.slice(0, middle)), mergeSort(records.slice(middle)));
}

/** Plays until EXIT is chosen. The boards last as long as one run of it does, as they do in the Python. */
export async function orbit(t: Terminal): Promise<void> {
  const boards: Record<string, Run[]> = { 'Full Game': [], Earth: [], Moon: [], Mars: [], Venus: [] };
  const sorted: Record<string, Run[] | null> = {};
  const ranked = (name: string): Run[] => (sorted[name] ??= mergeSort(boards[name]!));
  const record = (board: string, name: string, score: number, time: number): void => {
    if (score === 0) return;
    boards[board]!.push({ name, score, time });
    sorted[board] = null;
  };
  const head = (title: string): void => {
    t.clear();
    t.print(LINE);
    t.print(title);
    t.print(LINE);
  };
  const anyKey = async (to = '\nPress any key to return...'): Promise<void> => {
    t.print(to);
    await t.getch();
  };
  const askName = async (): Promise<string> => {
    for (;;) {
      const name = (await t.input('Enter player name: ')).trim();
      if (name) return name;
      t.print('Name cannot be empty.');
    }
  };
  const readVelocity = async (): Promise<number> => {
    for (;;) {
      const v = float((await t.input('Enter launch velocity in km/s: ', true)).trim());
      if (Number.isFinite(v) && v > 0) return v;
      t.print('Please enter a positive number, such as 7.7.');
    }
  };

  const playMission = async (number: number, mission: Mission): Promise<[number, number]> => {
    const ideal = orbitalVelocity(mission.body, mission.altitude);
    t.print(LINE);
    t.print(`MISSION ${number} - ${mission.body.toUpperCase()}`);
    t.print(LINE);
    t.print(`Altitude above surface: ${mission.altitude} km`);
    t.print('Your spacecraft has three launch attempts.');
    if (mission.hint) t.print('Hint: circular orbital velocity depends on mass and distance.');
    const start = t.now();
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      t.print(`\nAttempt ${attempt} of ${MAX_ATTEMPTS}`);
      const velocity = await readVelocity();
      const difference = (Math.abs(velocity - ideal) / ideal) * 100;
      const [outcome, points] = result(difference);
      t.print('Calculating trajectory...');
      t.print(`Result: ${outcome}`);
      t.print(`Your velocity: ${fixed(velocity, 2)} km/s`);
      t.print(`Difference from ideal: ${fixed(difference, 1)}%`);
      if (points) {
        t.print(`Mission points: ${points}`);
        return [points, t.now() - start];
      }
      if (attempt < MAX_ATTEMPTS) t.print('Adjust your velocity and try again.');
    }
    t.print(`The ideal velocity was ${fixed(ideal, 2)} km/s.`);
    return [0, t.now() - start];
  };

  const playGame = async (): Promise<void> => {
    t.clear();
    const name = await askName();
    head(`Welcome, ${name}! Prepare for your orbital missions.`);
    await t.sleep(4);
    t.print('Scoring:');
    t.print('  0-2% difference    PERFECT ORBIT     +100');
    t.print('  >2-5% difference   STABLE ORBIT      +75');
    t.print('  >5-10% difference  UNSTABLE ORBIT    +40');
    t.print('  >10% difference    MISSION FAILED     0');
    t.print(LINE);
    t.print('\nget ready to launch!\n');
    await t.sleep(3);
    for (const n of ['3...', '2...', '1...']) {
      t.print(n);
      await t.sleep(1);
    }
    t.print('LIFTOFF!\n');
    await t.sleep(2);
    t.clear();
    let [score, total] = [0, 0];
    for (const [i, mission] of MISSIONS.entries()) {
      const [points, time] = await playMission(i + 1, mission);
      record(mission.body, name, points, time);
      score += points;
      total += time;
      t.print(`Current score: ${score}`);
    }
    record('Full Game', name, score, total);
    t.print(`\n${LINE}`);
    t.print('MISSION COMPLETE');
    t.print(`Final score: ${score}/${MISSIONS.length * 100}`);
    t.print(`Total time: ${formatTime(total)}`);
    t.print('Orbital velocity is higher when gravity is stronger or');
    t.print("when the spacecraft is closer to the body's center.");
    t.print(LINE);
    await anyKey();
  };
  const playSingle = async (i: number): Promise<void> => {
    const mission = MISSIONS[i]!;
    t.clear();
    const name = await askName();
    t.clear();
    const [points, time] = await playMission(i + 1, mission);
    record(mission.body, name, points, time);
    t.print(`Mission time: ${formatTime(time)}`);
    await anyKey();
  };
  const row = (r: Run): string => `SCORE: ${r.score} | ${formatTime(r.time)}`;
  const showBoard = async (board: string): Promise<void> => {
    head(centre(`${spaced(board.toUpperCase())}   ${spaced('LEADERBOARD')}`, 42));
    const all = ranked(board);
    if (!all.length) t.print('No records yet.');
    all.forEach((r, i) => t.print(`${i + 1}. ${r.name} | ${row(r)}`));
    await anyKey();
  };
  const search = async (): Promise<void> => {
    head('        S E A R C H   P L A Y E R');
    const name = await askName();
    t.print();
    let found = 0;
    for (const board of Object.keys(boards))
      ranked(board).forEach((r, i) => {
        if (fold(r.name) !== fold(name)) return;
        t.print(`${board}: Rank ${i + 1} | ${row(r)}`);
        found++;
      });
    if (!found) t.print(`No records found for ${name}.`);
    await anyKey();
  };
  const leaderboards = async (): Promise<void> => {
    for (;;) {
      head('          L E A D E R B O A R D S');
      t.print('[1] Full Game\n[2] Earth\n[3] Moon\n[4] Mars\n[5] Venus\n[6] Search Player\n[7] Back to Main Menu\n');
      const key = await t.getch();
      if (key === '7') return;
      if (key === '6') await search();
      const board = /^[1-5]$/.test(key) ? Object.keys(boards)[Number(key) - 1] : undefined;
      if (board) await showBoard(board);
    }
  };
  const playMenu = async (): Promise<void> => {
    for (;;) {
      head('            P L A Y   G A M E');
      t.print('[1] Full Game\n[2] Earth Mission\n[3] Moon Mission\n[4] Mars Mission\n[5] Venus Mission\n[6] Back to Main Menu\n');
      const key = await t.getch();
      if (key === '1') await playGame();
      else if (/^[2-5]$/.test(key)) await playSingle(Number(key) - 2);
      else if (key === '6') return;
    }
  };

  for (;;) {
    head('                 O R B I T');
    t.print('Pilot your spacecraft into stable orbits.');
    t.print('\n[1] INSTRUCTIONS\n[2] PLAY GAME\n[3] LEADERBOARD\n[4] EXIT\n');
    const key = await t.getch();
    if (key === '1') {
      t.clear();
      t.print('Instructions:\n');
      t.print('1. Each mission requires you to enter a launch velocity.');
      t.print('2. The goal is to achieve a stable orbit around the celestial body.');
      t.print('3. You have three attempts per mission.');
      t.print('4. Your score depends on how close your velocity is to the ideal orbital velocity.');
      await t.sleep(8);
      await anyKey('\nPress any key to return to the main menu...');
    } else if (key === '2') await playMenu();
    else if (key === '3') await leaderboards();
    else if (key === '4') {
      t.print('Exiting the game. Goodbye!');
      return;
    }
  }
}
