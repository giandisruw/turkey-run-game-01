// The game's rules and state, with no drawing and no browser in it: the turkey, the
// farmer who chases it, the obstacles and pickups of three stages, the thrown carving
// knives, the oven and steam, spawning, collisions, score, lives and stages. step()
// advances one fixed step and returns what happened as bit flags, so the caller can
// react (sounds, announcements) without the world knowing about screens or sound.
// Nothing here allocates after createWorld returns.

import { ESCAPE_METRES, FARMER, FIELD, LIVES, PICKUP, POOL, PX_PER_METRE, STAGES, TURKEY } from './config.js';

export const KIND_FENCE = 0;
export const KIND_BALE = 1;
export const KIND_CRATE = 2;
export const KIND_OVEN = 3;
export const KIND_VENT = 4;
export const KIND_PIN = 5;
export const KIND_FORK = 6;

export const PICK_CORN = 0;
export const PICK_PIE = 1;
export const PICK_FEATHER = 2;

export const EVENT_HIT = 1;
export const EVENT_PICKUP = 2;
export const EVENT_CAUGHT = 4;
export const EVENT_OVER = 8;
export const EVENT_ESCAPED = 16;
export const EVENT_STAGE = 32;
export const EVENT_THROW = 64;
export const EVENT_SPOTTED = 128;
export const EVENT_HIDDEN = 256;
export const EVENT_DASH = 512;

const START_X = 200;
const WORLD_END_X = START_X + ESCAPE_METRES * PX_PER_METRE + 900;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

function obstacleHeight(kind) {
  if (kind === KIND_FENCE) return 54;
  if (kind === KIND_BALE) return 80;
  if (kind === KIND_CRATE) return 56;
  if (kind === KIND_OVEN) return 118;
  if (kind === KIND_VENT) return 18;
  if (kind === KIND_PIN) return 18;
  return 62; // pitchfork
}

function obstacleWidth(kind) {
  if (kind === KIND_FENCE) return 28;
  if (kind === KIND_BALE) return 96;
  if (kind === KIND_CRATE) return 74;
  if (kind === KIND_OVEN) return 140;
  if (kind === KIND_VENT) return 72;
  if (kind === KIND_PIN) return 46;
  return 22; // pitchfork
}

/** Solid blocks the turkey must jump over or onto; hazards hurt on touch. */
function isSolid(kind) {
  return kind === KIND_FENCE || kind === KIND_BALE || kind === KIND_CRATE || kind === KIND_OVEN;
}

export function createWorld(random) {
  const turkey = {
    x: START_X, y: FIELD.groundY - TURKEY.height, width: TURKEY.width, height: TURKEY.height,
    vx: 0, vy: 0, onGround: true, facing: 1, hiding: false, hidden: false,
    invulnerable: 0, dashTime: 0, dashCooldown: 0, runPhase: 0, prevBottom: 0,
  };
  const farmer = {
    x: START_X - 420, y: FIELD.groundY - FARMER.height, width: FARMER.width, height: FARMER.height,
    mode: 'chase', timer: 0, throwTimer: 2, stepPhase: 0, searching: false,
  };
  const obstacles = [];
  for (let i = 0; i < POOL.obstacle; i += 1) {
    obstacles.push({ active: false, kind: KIND_FENCE, x: 0, y: 0, width: 0, height: 0, phase: 0, speed: 0, vx: 0 });
  }
  const pickups = [];
  for (let i = 0; i < POOL.pickup; i += 1) {
    pickups.push({ active: false, kind: PICK_CORN, x: 0, y: 0, width: 0, height: 0, bob: 0 });
  }
  const knives = [];
  for (let i = 0; i < POOL.knife; i += 1) {
    knives.push({ active: false, x: 0, y: 0, width: 16, height: 34, vx: 0, vy: 0, stuck: 0 });
  }
  const particles = [];
  for (let i = 0; i < POOL.particle; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 4, color: '#ffffff' });
  }

  const state = {
    turkey, farmer, obstacles, pickups, knives, particles,
    time: 0, score: 0, bonus: 0, lives: LIVES, metres: 0, stageIndex: 0,
    stageBanner: 0, alert: null, alertTimer: 0, over: false, overReason: null,
    nextSpawnX: START_X + 900, nextPickupX: START_X + 620, escaped: false,
    /** Set by the screenshot stager: a caught turkey gets its lives back and keeps running. */
    shotMode: false,
  };

  function burst(x, y, color, count, speed) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const angle = random() * Math.PI * 2;
      const v = speed * (0.4 + random() * 0.8);
      p.vx = Math.cos(angle) * v;
      p.vy = Math.sin(angle) * v - 120;
      p.maxLife = 0.5 + random() * 0.5;
      p.life = p.maxLife;
      p.size = 3 + random() * 5;
      p.color = color;
      made += 1;
    }
  }

  function freeObstacle() {
    for (const o of obstacles) if (!o.active) return o;
    return null;
  }

  function freePickup() {
    for (const p of pickups) if (!p.active) return p;
    return null;
  }

  function freeKnife() {
    for (const k of knives) if (!k.active) return k;
    return null;
  }

  function stageFor(metres) {
    for (let i = STAGES.length - 1; i >= 0; i -= 1) if (metres >= STAGES[i].from) return i;
    return 0;
  }

  function spawnObstacleAt(x, stage) {
    const o = freeObstacle();
    if (!o) return;
    const roll = random();
    let kind;
    if (stage === 0) kind = roll < 0.3 ? KIND_FENCE : roll < 0.62 ? KIND_BALE : roll < 0.9 ? KIND_CRATE : KIND_FENCE;
    else if (stage === 1) kind = roll < 0.26 ? KIND_FENCE : roll < 0.5 ? KIND_BALE : roll < 0.72 ? KIND_CRATE : KIND_FORK;
    else kind = roll < 0.3 ? KIND_OVEN : roll < 0.58 ? KIND_VENT : roll < 0.82 ? KIND_PIN : KIND_CRATE;
    o.active = true;
    o.kind = kind;
    o.width = obstacleWidth(kind);
    o.height = obstacleHeight(kind);
    o.x = x;
    o.y = FIELD.groundY - o.height;
    o.phase = random() * 10;
    o.speed = kind === KIND_PIN ? 250 + stage * 40 : 0;
    o.vx = kind === KIND_PIN ? -o.speed : 0;
  }

  function spawnPickupAt(x, y, kind) {
    const p = freePickup();
    if (!p) return;
    p.active = true;
    p.kind = kind;
    p.width = kind === PICK_CORN ? PICKUP.cornSize : PICKUP.pieSize;
    p.height = p.width;
    p.x = x;
    p.y = y;
    p.bob = random() * Math.PI * 2;
  }

  function spawnPickupRun(x) {
    const roll = random();
    if (roll < 0.55) {
      // A row of three corn cobs to run through.
      for (let i = 0; i < 3; i += 1) spawnPickupAt(x + i * 46, FIELD.groundY - 30, PICK_CORN);
    } else if (roll < 0.8) {
      // Corn arcing over a jump: low, high, low.
      spawnPickupAt(x, FIELD.groundY - 30, PICK_CORN);
      spawnPickupAt(x + 52, FIELD.groundY - 130, PICK_CORN);
      spawnPickupAt(x + 104, FIELD.groundY - 30, PICK_CORN);
    } else if (roll < 0.93) {
      spawnPickupAt(x, FIELD.groundY - 110, PICK_PIE);
    } else {
      spawnPickupAt(x, FIELD.groundY - 190, PICK_FEATHER);
    }
  }

  function reset() {
    turkey.x = START_X;
    turkey.y = FIELD.groundY - TURKEY.height;
    turkey.vx = 0;
    turkey.vy = 0;
    turkey.onGround = true;
    turkey.facing = 1;
    turkey.hiding = false;
    turkey.hidden = false;
    turkey.invulnerable = 0;
    turkey.dashTime = 0;
    turkey.dashCooldown = 0;
    turkey.runPhase = 0;
    farmer.x = START_X - 420;
    farmer.mode = 'chase';
    farmer.timer = 0;
    farmer.throwTimer = 2;
    farmer.searching = false;
    for (const o of obstacles) o.active = false;
    for (const p of pickups) p.active = false;
    for (const k of knives) k.active = false;
    for (const p of particles) p.active = false;
    state.time = 0;
    state.score = 0;
    state.bonus = 0;
    state.lives = LIVES;
    state.metres = 0;
    state.stageIndex = 0;
    state.stageBanner = 0;
    state.alert = null;
    state.alertTimer = 0;
    state.over = false;
    state.overReason = null;
    state.escaped = false;
    state.nextSpawnX = START_X + 900;
    state.nextPickupX = START_X + 620;
    // A first fence and some corn so the opening frame already tells the story.
    spawnObstacleAt(START_X + 900, 0);
    spawnPickupAt(START_X + 480, FIELD.groundY - 30, PICK_CORN);
    spawnPickupAt(START_X + 530, FIELD.groundY - 30, PICK_CORN);
  }

  function hurtTurkey(events) {
    if (turkey.invulnerable > 0 || state.over) return events;
    state.lives -= 1;
    turkey.invulnerable = TURKEY.invulnerable;
    burst(turkey.x + turkey.width / 2, turkey.y + 20, '#fff3c4', 16, 260);
    burst(turkey.x + turkey.width / 2, turkey.y + 20, '#e5534b', 8, 200);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      if (state.shotMode) {
        state.lives = LIVES;
      } else {
        state.over = true;
        state.overReason = 'caught';
        events |= EVENT_OVER;
      }
    }
    return events;
  }

  function throwKnife() {
    const k = freeKnife();
    if (!k) return;
    k.active = true;
    k.stuck = 0;
    k.x = farmer.x + farmer.width / 2;
    k.y = farmer.y + 20;
    const dx = turkey.x + turkey.width / 2 - k.x;
    const flight = Math.max(0.5, Math.min(1.4, Math.abs(dx) / 620));
    k.vx = dx / flight;
    k.vy = -260 - random() * 120;
    farmer.throwTimer = FARMER.throwInterval * (0.85 + random() * 0.3) * (1 - state.stageIndex * 0.08);
  }

  /**
   * One fixed step. `move` is -1, 0 or 1, `jump` and `dash` are one-shot presses,
   * `hideHeld` is true while the hide key is down. With `harmless` set (the title
   * screen's backdrop) time passes but nothing chases, throws or hurts the turkey.
   * Returns event bit flags.
   */
  function step(dt, move, jump, dash, hideHeld, harmless) {
    let events = 0;
    if (state.over) return events;
    state.time += dt;
    if (harmless) {
      // The title screen's living backdrop: clouds drift, particles fade, nothing else.
      for (const p of particles) {
        if (!p.active) continue;
        p.life -= dt;
        if (p.life <= 0) p.active = false;
      }
      return events;
    }

    // --- Turkey movement ---
    const wantDash = dash && turkey.dashCooldown <= 0 && turkey.dashTime <= 0;
    if (wantDash) {
      turkey.dashTime = TURKEY.dashTime;
      turkey.dashCooldown = TURKEY.dashCooldown;
      burst(turkey.x + turkey.width / 2, turkey.y + turkey.height - 6, '#d9b98a', 8, 140);
      events |= EVENT_DASH;
    }
    if (turkey.dashTime > 0) turkey.dashTime -= dt;
    if (turkey.dashCooldown > 0) turkey.dashCooldown -= dt;
    if (turkey.invulnerable > 0) turkey.invulnerable -= dt;

    const speed = turkey.dashTime > 0 ? TURKEY.dashSpeed : TURKEY.runSpeed;
    turkey.vx = move * speed;
    if (move !== 0) turkey.facing = move;
    turkey.prevBottom = turkey.y + turkey.height;
    turkey.x += turkey.vx * dt;
    turkey.x = Math.max(60, Math.min(WORLD_END_X, turkey.x));
    if (turkey.vx !== 0 && turkey.onGround) turkey.runPhase += dt * 11;

    if (jump && turkey.onGround && !turkey.hidden) {
      turkey.vy = -TURKEY.jumpVelocity;
      turkey.onGround = false;
    }
    turkey.vy += TURKEY.gravity * dt;
    turkey.y += turkey.vy * dt;

    // --- Hiding behind a hay bale ---
    turkey.hiding = hideHeld && turkey.onGround;
    turkey.hidden = false;
    if (turkey.hiding) {
      for (const o of obstacles) {
        if (!o.active || o.kind !== KIND_BALE) continue;
        if (turkey.x + turkey.width > o.x - 6 && turkey.x < o.x + o.width + 6) {
          turkey.hidden = true;
          break;
        }
      }
      if (turkey.hidden && state.alert !== 'hidden') {
        state.alert = 'hidden';
        state.alertTimer = 1.6;
        events |= EVENT_HIDDEN;
      }
    }

    // --- Solid obstacles: land on top, or get pushed back ---
    let landed = false;
    for (const o of obstacles) {
      if (!o.active || !isSolid(o.kind)) continue;
      if (!overlaps(turkey, o)) continue;
      const fallingOnto = turkey.vy >= 0 && turkey.prevBottom <= o.y + 14;
      if (fallingOnto) {
        turkey.y = o.y - turkey.height;
        turkey.vy = 0;
        turkey.onGround = true;
        landed = true;
      } else if (turkey.y + turkey.height > o.y + 14) {
        if (turkey.vx > 0) turkey.x = o.x - turkey.width;
        else if (turkey.vx < 0) turkey.x = o.x + o.width;
      }
    }
    if (turkey.y + turkey.height >= FIELD.groundY) {
      turkey.y = FIELD.groundY - turkey.height;
      turkey.vy = 0;
      turkey.onGround = true;
      landed = true;
    }
    if (!landed && turkey.vy !== 0) turkey.onGround = false;
    // Walking off a crate edge: fall.
    if (turkey.onGround && turkey.y + turkey.height < FIELD.groundY) {
      let supported = false;
      for (const o of obstacles) {
        if (!o.active || !isSolid(o.kind)) continue;
        if (turkey.x + turkey.width > o.x && turkey.x < o.x + o.width && Math.abs(turkey.y + turkey.height - o.y) < 2) {
          supported = true;
          break;
        }
      }
      if (!supported) turkey.onGround = false;
    }

    // --- Distance, score, stage ---
    const metres = Math.max(0, Math.floor((turkey.x - START_X) / PX_PER_METRE));
    if (metres > state.metres) state.metres = metres;
    const stage = stageFor(state.metres);
    if (stage !== state.stageIndex) {
      state.stageIndex = stage;
      state.bonus += STAGES[stage].bonus;
      state.stageBanner = 2.4;
      events |= EVENT_STAGE;
    }
    if (state.stageBanner > 0) state.stageBanner -= dt;
    state.score = state.metres + state.bonus;

    if (state.metres >= ESCAPE_METRES) {
      state.over = true;
      state.overReason = 'escaped';
      state.escaped = true;
      state.bonus += 500;
      state.score = state.metres + state.bonus;
      return events | EVENT_ESCAPED | EVENT_OVER;
    }

    // --- Spawning ahead of the turkey ---
    const spawnHorizon = turkey.x + 1500;
    while (state.nextSpawnX < spawnHorizon) {
      spawnObstacleAt(state.nextSpawnX, state.stageIndex);
      const gap = 210 + random() * 170 - state.stageIndex * 18;
      state.nextSpawnX += Math.max(180, gap);
    }
    while (state.nextPickupX < spawnHorizon) {
      spawnPickupRun(state.nextPickupX);
      state.nextPickupX += 420 + random() * 420;
    }

    // --- Rolling pins roll left; vents and ovens cycle their steam ---
    for (const o of obstacles) {
      if (!o.active) continue;
      if (o.kind === KIND_PIN) {
        o.x += o.vx * dt;
        if (o.x < turkey.x - 700) o.active = false;
      }
      o.phase += dt;
    }

    // --- Hazard touches: pitchfork, vent steam, oven blast, rolling pin ---
    if (!turkey.hidden) {
      for (const o of obstacles) {
        if (!o.active) continue;
        if (o.kind === KIND_FORK || o.kind === KIND_PIN) {
          if (overlaps(turkey, o)) events = hurtTurkey(events);
        } else if (o.kind === KIND_VENT) {
          // Steam is up for 1.2 s of every 3.4 s cycle.
          const cycle = o.phase % 3.4;
          if (cycle < 1.2) {
            const steam = { x: o.x + 6, y: o.y - 130, width: o.width - 12, height: 130 };
            if (overlaps(turkey, steam)) events = hurtTurkey(events);
          }
        } else if (o.kind === KIND_OVEN) {
          // The door swings open for 1.8 s of every 4.2 s cycle and blasts heat ahead of it.
          const cycle = o.phase % 4.2;
          if (cycle < 1.8) {
            const blast = { x: o.x + o.width, y: FIELD.groundY - 90, width: 130, height: 90 };
            if (overlaps(turkey, blast)) events = hurtTurkey(events);
          }
        }
      }
    }

    // --- Pickups ---
    for (const p of pickups) {
      if (!p.active) continue;
      p.bob += dt * 4;
      if (overlaps(turkey, p)) {
        p.active = false;
        if (p.kind === PICK_CORN) state.bonus += PICKUP.cornPoints;
        else if (p.kind === PICK_PIE) state.bonus += PICKUP.piePoints;
        else state.bonus += PICKUP.featherPoints;
        state.score = state.metres + state.bonus;
        burst(p.x + p.width / 2, p.y + p.height / 2, '#f2c94c', 8, 160);
        events |= EVENT_PICKUP;
      }
    }

    // --- The farmer: chase, search a hay bale, retreat, throw knives ---
    const gap = turkey.x - farmer.x;
    farmer.stepPhase += dt * (farmer.mode === 'chase' ? 9 : 4);
    if (farmer.mode === 'search') {
      farmer.timer -= dt;
      if (farmer.timer <= 0) {
        farmer.mode = 'chase';
        farmer.x -= FARMER.catchPushback * 0.75;
        farmer.searching = false;
      }
    } else if (farmer.mode === 'retreat') {
      farmer.timer -= dt;
      farmer.x -= FARMER.huntSpeed * dt;
      if (farmer.timer <= 0) farmer.mode = 'chase';
    } else {
      // Chase: he jogs to keep up when far behind, and hunts hard when the turkey dawdles.
      let speed = FARMER.baseSpeed + FARMER.speedPerStage * state.stageIndex;
      if (gap > 420) speed = 395;
      else if (turkey.hidden || move <= 0) speed = FARMER.huntSpeed;
      farmer.x += speed * dt;
      // He reaches a bale the turkey hides behind: stop and search it.
      if (turkey.hidden) {
        for (const o of obstacles) {
          if (!o.active || o.kind !== KIND_BALE) continue;
          if (farmer.x + farmer.width >= o.x - 10 && farmer.x < o.x + o.width) {
            farmer.mode = 'search';
            farmer.timer = FARMER.searchTime;
            farmer.searching = true;
            break;
          }
        }
      }
      // Close enough to throw a carving knife.
      if (gap < FARMER.throwRange && gap > 120) {
        farmer.throwTimer -= dt;
        if (farmer.throwTimer <= 0) {
          throwKnife();
          events |= EVENT_THROW;
        }
      }
    }

    // Caught: the farmer grabs the turkey.
    if (!turkey.hidden && turkey.invulnerable <= 0 && farmer.x + farmer.width - 8 >= turkey.x + 6) {
      state.lives -= 1;
      turkey.invulnerable = TURKEY.invulnerable;
      burst(turkey.x + turkey.width / 2, turkey.y + 20, '#fff3c4', 20, 300);
      turkey.x = Math.min(WORLD_END_X - 100, turkey.x + 320);
      farmer.x = turkey.x - FARMER.catchPushback;
      farmer.mode = 'retreat';
      farmer.timer = 0.8;
      events |= EVENT_CAUGHT;
      if (state.lives <= 0) {
        if (state.shotMode) {
          state.lives = LIVES;
        } else {
          state.over = true;
          state.overReason = 'caught';
          events |= EVENT_OVER;
        }
      }
    }

    // --- Spotted / hidden alerts ---
    if (state.alertTimer > 0) state.alertTimer -= dt;
    if (state.alertTimer <= 0) state.alert = null;
    if (!turkey.hidden && gap < FARMER.spotGap && state.alert !== 'spotted') {
      state.alert = 'spotted';
      state.alertTimer = 1.4;
      events |= EVENT_SPOTTED;
    }

    // --- Thrown knives fly, stick, and fade ---
    for (const k of knives) {
      if (!k.active) continue;
      if (k.stuck > 0) {
        k.stuck -= dt;
        if (k.stuck <= 0) k.active = false;
        continue;
      }
      k.vy += 1500 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      if (k.y + k.height >= FIELD.groundY) {
        k.y = FIELD.groundY - k.height;
        k.stuck = 1.2;
        k.vx = 0;
        k.vy = 0;
      }
      if (!turkey.hidden && turkey.invulnerable <= 0 && overlaps(turkey, k)) {
        k.active = false;
        events = hurtTurkey(events);
      }
      if (k.x < turkey.x - 800 || k.x > turkey.x + 1600) k.active = false;
    }

    // --- Particles ---
    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += 900 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // --- Cleanup behind the camera ---
    const behind = turkey.x - 700;
    for (const o of obstacles) if (o.active && o.x + o.width < behind) o.active = false;
    for (const p of pickups) if (p.active && p.x + p.width < behind) p.active = false;

    return events;
  }

  reset();
  return { state, reset, step };
}
