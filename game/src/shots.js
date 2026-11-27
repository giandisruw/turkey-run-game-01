// The screenshot scenes behind ?shot=start|play|kitchen|end. Each one plays the real
// rules forward from a fresh world, steered by a simple autopilot (always run right, jump
// the obstacle ahead, dash when the farmer closes in), so the frame is what a real run
// looks like and the same seed always gives the same frame. In shot mode a caught turkey
// gets its lives back and keeps running, so the end scene always reaches the forest gate.

import { FIELD, STEP, TURKEY } from './config.js';
import { EVENT_OVER, KIND_BALE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 6;
const PLAY_SECONDS = 8;
const KITCHEN_METRES = 780;
const END_LIMIT_SECONDS = 900;

/** How far ahead, in pixels, the autopilot looks for something to jump over. */
const LOOKAHEAD = 190;

/** The nearest solid obstacle or hazard ahead of the turkey, or null. */
function obstacleAhead(state) {
  const t = state.turkey;
  let best = null;
  for (const o of state.obstacles) {
    if (!o.active) continue;
    const dx = o.x - (t.x + t.width);
    if (dx < -10 || dx > LOOKAHEAD) continue;
    if (best === null || o.x < best.x) best = o;
  }
  return best;
}

/** Steer the turkey: run right, jump what is ahead, dash when the farmer is close. */
function autopilot(state) {
  const t = state.turkey;
  const farmerGap = t.x - state.farmer.x;
  const obstacle = obstacleAhead(state);
  const jump = t.onGround && obstacle !== null && obstacle.x - (t.x + t.width) < 130;
  const dash = t.dashCooldown <= 0 && farmerGap < 220;
  // Hide in a bale when the farmer is right behind us and one is close.
  let hide = false;
  if (farmerGap < 160) {
    for (const o of state.obstacles) {
      if (!o.active || o.kind !== KIND_BALE) continue;
      if (t.x + t.width > o.x - 6 && t.x < o.x + o.width + 6) {
        hide = true;
        break;
      }
    }
  }
  return { move: hide ? 0 : 1, jump, dash, hide };
}

/**
 * Set `world` to the named scene (start, play, kitchen or end; any other name is start)
 * and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.state.shotMode = true;
  world.reset();
  if (name !== 'play' && name !== 'kitchen' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / STEP; i += 1) world.step(STEP, 0, false, false, false, true);
    // The farmer lurks just behind the turkey in the title frame.
    world.state.farmer.x = world.state.turkey.x - 170;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let i = 0; i < PLAY_SECONDS / STEP; i += 1) {
      const a = autopilot(world.state);
      if (world.step(STEP, a.move, a.jump, a.dash, a.hide) & EVENT_OVER) break;
    }
    // Never frame the turkey mid-blink after a hit.
    world.state.turkey.invulnerable = 0;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  if (name === 'kitchen') {
    for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
      const a = autopilot(world.state);
      const events = world.step(STEP, a.move, a.jump, a.dash, a.hide);
      if (events & EVENT_OVER) break;
      if (world.state.metres >= KITCHEN_METRES) {
        // A little more time inside the kitchen so the oven and steam are in frame.
        for (let j = 0; j < 1.2 / STEP; j += 1) {
          const b = autopilot(world.state);
          if (world.step(STEP, b.move, b.jump, b.dash, b.hide) & EVENT_OVER) break;
        }
        break;
      }
    }
    // Never frame the turkey mid-blink after a hit.
    world.state.turkey.invulnerable = 0;
    return { screen: SCREEN_PLAY, best: world.state.score };
  }
  // End: play until the turkey escapes through the forest gate.
  for (let i = 0; i < END_LIMIT_SECONDS / STEP; i += 1) {
    const a = autopilot(world.state);
    if (world.step(STEP, a.move, a.jump, a.dash, a.hide) & EVENT_OVER) break;
  }
  return { screen: SCREEN_OVER, best: world.state.score };
}
