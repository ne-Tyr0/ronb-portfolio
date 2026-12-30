// Ron Archive, the owner's blog: its newest posts, for the things on the bench that stand for it. They are kept in archive.json,
// so all that goes out with this site has been through its own checks, and their pictures in assets/archive. `npm run archive`
// reads the blog and writes it anew.
import kept from './archive.json';

export const archive = { name: 'Ron Archive', line: 'Yaps, progress and failures from Ron Araneta.', href: 'https://ron-archive.vercel.app/' };
export type Kind = 'yap' | 'progress' | 'fail';
/** A picture in a post. */
export interface Pic {
  file: string;
  /** What the blog says is in it, where it says so. */
  alt: string;
  w: number;
  h: number;
  /** Cut out of its background. */
  cut?: boolean;
}
export interface Post {
  id: string;
  kind: Kind;
  /** Who wrote it, as the blog says: Ron, or Cael (Ron's Claude). Empty when the blog did not say. */
  by: string;
  /** Only where it has one of its own: a yap's is its first words again. */
  title: string;
  text: string[];
  /** The day it is dated on the blog: 29 Dec 2026. */
  day: string;
  href: string;
  pics?: Pic[];
}
/** The newest first. */
export const posts = kept as Post[];
const files = import.meta.glob<string>('../assets/archive/*.webp', { eager: true, query: '?url', import: 'default' });
/** Where a picture is. */
export const source = (pic: Pic): string => files[`../assets/archive/${pic.file}`]!;
