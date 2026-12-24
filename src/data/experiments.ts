// Experiments: creative posts (Instagram) and Claude skills (planned, open source); the web games are Ronsole's
// (ronsole.ts). No pieces supplied yet, so every item is a placeholder (AGENTS.md content rule). Links stay out until supplied; the page shows a placeholder line instead.
export interface Post {
  href?: string;
}
export interface Skill {
  name: string;
  description: string;
  state: string;
}

const TBD = '[PLACEHOLDER]';

export const instagram: string | undefined = undefined;
export const skillsRepo: string | undefined = undefined;

export const posts: Post[] = [{}, {}, {}];

export const skills: Skill[] = [
  { name: 'Blue-Sentinel', description: 'Defensive security skills for Claude: detection, hardening and response.', state: 'In progress, private for now' },
  { name: `${TBD} Skill name`, description: `${TBD} What the skill does and when Claude should use it.`, state: 'Planned, open source' },
];
