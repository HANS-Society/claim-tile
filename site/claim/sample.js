// The tile written out by hand (SPEC.md O14) plays its motion here, as mount.js will (N6, N8): on the running tile
// every 1.5 seconds the pulse and the next share of its fill, and on the last tile the burst every 3 seconds.
// No task changes this file.

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** N8: `a` when the tile has none or has `b`, `b` when it has `a`. With reduced motion nothing is set. */
function flip(tile, name) {
  if (reduced()) return;
  tile.setAttribute(name, tile.getAttribute(name) === 'a' ? 'b' : 'a');
}

/** N6: the shares a run of five settles, in turn, on the running tile's wrapper (the sample's loop goes round). */
const SHARES = ['0.2', '0.4', '0.6', '0.8'];
const wrapper = document.querySelector('#running .sample-col');
const running = wrapper.querySelector('.ct');
const burst = document.querySelector('#burst .ct');
let share = SHARES.indexOf(wrapper.style.getPropertyValue('--ct-done').trim());
setInterval(() => {
  share = (share + 1) % SHARES.length;
  wrapper.style.setProperty('--ct-done', SHARES[share]);
  flip(running, 'data-pulse');
}, 1500);
setInterval(() => flip(burst, 'data-burst'), 3000);
