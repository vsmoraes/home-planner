// Exiting disclosures animate only when explicitly dismissed. Switching to
// another menu closes the old surface synchronously, avoiding double drawers.
const exits = new WeakMap<HTMLElement, Animation>();
export function cancelDismiss(surface: HTMLElement) {
  exits.get(surface)?.cancel();
  exits.delete(surface);
}
export function dismissWithMotion(surface: HTMLElement, close: () => void) {
  cancelDismiss(surface);
  if (
    surface.hidden ||
    matchMedia('(prefers-reduced-motion: reduce)').matches ||
    typeof surface.animate !== 'function'
  ) {
    close();
    return;
  }
  const motion = surface.animate(
    [
      { opacity: 1, scale: '1' },
      { opacity: 0, scale: '.96' },
    ],
    { duration: 170, easing: 'cubic-bezier(.4,0,1,1)' },
  );
  exits.set(surface, motion);
  motion.addEventListener(
    'finish',
    () => {
      if (exits.get(surface) !== motion) return;
      exits.delete(surface);
      close();
    },
    { once: true },
  );
}
