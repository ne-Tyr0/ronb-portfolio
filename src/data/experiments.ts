// Experiments: three trays the owner named in Phase 0, creative posts (Instagram), web games and Claude
// skills (planned, open source). No pieces supplied yet, so every item is a placeholder (AGENTS.md content
// rule). Links stay out until supplied; the page shows a placeholder line instead.
export interface Post {
  href?: string;
}
export interface Game {
  title: string;
  href?: string;
}
export interface Skill {
  name: string;
  description: string;
}

const TBD = '[PLACEHOLDER]';

export const instagram: string | undefined = undefined;
export const skillsRepo: string | undefined = undefined;

export const posts: Post[] = [{}, {}, {}];

export const games: Game[] = [{ title: `${TBD} Game title` }, { title: `${TBD} Game title` }];

export const skills: Skill[] = [
  { name: TBD, description: `${TBD} What the skill does and when Claude should use it.` },
  { name: TBD, description: `${TBD} What the skill does and when Claude should use it.` },
];
