// Name tags hung on 3D stages, kept from covering each other: a name too long for the gap to its neighbour is cut short, and whoever has
// the shorter name keeps all of it.
interface Placed { el: HTMLElement; x: number; y: number }
const names = new WeakMap<HTMLElement, { text: string; wide: number }>();
export function keepApart(tags: Placed[]) {
  const all = tags.flatMap((t) => {
    const el = t.el.querySelector<HTMLElement>('.avatar-name');
    if (!el || !t.el.offsetWidth) return [];
    const text = el.textContent + el.className, had = names.get(el);
    if (had?.text === text) return [{ ...t, el, wide: had.wide }];
    // As wide as it would like to be, measured once per name.
    el.style.maxWidth = '';
    const wide = el.offsetWidth;
    names.set(el, { text, wide });
    return [{ ...t, el, wide }];
  }).sort((a, b) => a.x - b.x);
  all.forEach((t, i) => {
    let room = Infinity;
    for (let k = 0; k < all.length; k++) {
      const o = all[k];
      if (k === i || Math.abs(o.y - t.y) > 20) continue;
      const gap = Math.abs(o.x - t.x) - 4;
      room = Math.min(room, Math.max(gap, 2 * gap - o.wide));
    }
    const max = room < t.wide ? `${Math.max(34, Math.floor(room))}px` : '';
    if (t.el.style.maxWidth !== max) t.el.style.maxWidth = max;
  });
}
