// The spring-work boots ("Federwerk-Stiefel"), the reward for waking all six quarters - the rules, without the game
// (tests/boots.test.mjs). What they do in the game: boots_game.js.
//
// They are fetched in the clock room of the Great Clock Tower once the city is free: a use on the gear work that
// stands in the middle of the room (like the sky heart at its altar), as often as a pair is lost. Worn on the feet they give one more jump in the air and take away part of the harm of a fall. They have no
// durability, so they never wear out.

export const BOOTS = "mcfs:federwerk_stiefel";
export const TOLD = "uw:boots";    // on the player: was told once where the boots wait

export const WORK = "mcfs:gear";   // the block the gear work in the clock room is made of (and many other things in the city)

/** Is this block part of the gear work in the middle of the clock room? stage: where one stands there
 *  (landmarks.js builds it: a column of three at 0/0 and a plate of 3 x 3 on top). */
export function isWork(x, y, z, stage) {
  if (y === stage + 3) return Math.abs(x) <= 1 && Math.abs(z) <= 1;
  return x === 0 && z === 0 && y >= stage && y <= stage + 2;
}

export const JUMP_UP = 0.5;        // upward push of the jump in the air (a jump from the ground is about 0.42)
export const JUMP_FORWARD = 0.45;  // push in the direction the player looks, flat
export const RISING = 0.3;         // faster upwards than this: the jump from the ground has only just begun
export const FALL_KEPT = 0.5;      // part of the harm of a fall that still arrives

/**
 * What a press of the jump key means for somebody in these boots.
 *   "ground" - an ordinary jump (or nothing): the jump in the air is free again
 *   "air"    - the second jump
 *   null     - nothing: no boots, already used, or a state in which the key means something else
 * With an elytra the same key press opens the wings (the game does that itself): the push comes on top of it, as a
 * start from the spot ("Federstart"). Somebody who already glides gets the one push of this flight as well.
 * s: { wearing, onGround, vy, used, gliding, inWater, flying, riding, climbing, sleeping }
 */
export function press(s) {
  if (!s.wearing) return null;
  if (s.onGround || s.climbing) return "ground";
  if (s.inWater || s.flying || s.riding || s.sleeping) return null;
  if (s.used) return null;
  if (s.vy > RISING) return null; // the key press that started the jump from the ground arrives when the player is already in the air
  return "air";
}

/** The push of the second jump: flat part along the view (never straight up or down), and how strong upwards. */
export function push(view) {
  const len = Math.hypot(view?.x ?? 0, view?.z ?? 0);
  if (!(len > 0.05)) return { x: 0, z: 0, up: JUMP_UP };
  return { x: (view.x / len) * JUMP_FORWARD, z: (view.z / len) * JUMP_FORWARD, up: JUMP_UP };
}

/** The second jump is free again once the player stands, swims, climbs, rides or flies. */
export const landed = (s) => !!(s.onGround || s.inWater || s.climbing || s.riding || s.flying);

/** Harm of a fall in the boots. */
export const softened = (damage, kept = FALL_KEPT) => Math.max(0, damage * kept);
