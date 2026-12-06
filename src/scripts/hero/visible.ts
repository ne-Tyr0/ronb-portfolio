// Shared by the hero effects: pause drawing while the hero is off screen.
export function whileVisible(el: HTMLElement, onChange: (visible: boolean) => void): () => void {
  const io = new IntersectionObserver(([entry]) => onChange(entry?.isIntersecting ?? true));
  io.observe(el);
  return () => io.disconnect();
}
