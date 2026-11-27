// Every tuning number and colour for Gobble Dash in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on
// the screen size. The world scrolls sideways: 10 pixels are one metre, and the turkey must
// cover 1000 metres, farmyard to barn to kitchen, to escape into the woods.

export const FIELD = { width: 1280, height: 720, groundY: 640 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Pixels per metre of escape distance. */
export const PX_PER_METRE = 10;

/** Escape goal, in metres: reaching it ends the run with the turkey free. */
export const ESCAPE_METRES = 1000;

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'gobble-dash.best';

export const TURKEY = {
  width: 62,
  height: 54,
  runSpeed: 345,
  dashSpeed: 640,
  dashTime: 0.35,
  dashCooldown: 2.5,
  jumpVelocity: 860,
  gravity: 2500,
  /** Seconds of flashing safety after a hit or a catch. */
  invulnerable: 2,
};

export const FARMER = {
  width: 58,
  height: 96,
  /** Base chase speed; the farmer is slower than a running turkey but never stops. */
  baseSpeed: 262,
  speedPerStage: 18,
  /** How fast he closes in while the turkey dawdles, hides or walks backwards. */
  huntSpeed: 430,
  /** Gap (px) under which the turkey counts as SPOTTED. */
  spotGap: 300,
  /** How far behind he is pushed after catching the turkey. */
  catchPushback: 460,
  /** Seconds he searches a hay bale the turkey hid behind before giving up. */
  searchTime: 2.4,
  /** Seconds between thrown carving knives when he is close enough to throw. */
  throwInterval: 2.4,
  throwRange: 720,
};

export const LIVES = 3;

/** Stages by distance, in metres: the farmyard, the barn, then the kitchen. */
export const STAGES = [
  { name: 'FARMYARD', from: 0, to: 350, bonus: 0 },
  { name: 'THE BARN', from: 350, to: 700, bonus: 100 },
  { name: 'THE KITCHEN', from: 700, to: 1000, bonus: 200 },
];

export const PICKUP = {
  cornPoints: 10,
  piePoints: 25,
  featherPoints: 50,
  cornSize: 26,
  pieSize: 30,
};

/** How many obstacles, pickups, knives and particles can exist at once; pools are allocated once. */
export const POOL = { obstacle: 48, pickup: 40, knife: 12, particle: 120 };

export const PALETTE = {
  backdrop: '#1d120b',
  // Farmyard sky: late-afternoon gold over a warm horizon.
  skyTop: '#f6a93c',
  skyMid: '#f7c65c',
  skyLow: '#fbe3a1',
  sun: '#fff3c4',
  cloud: '#fff6dd',
  hillFar: '#c98a3d',
  hillNear: '#a86f2e',
  ground: '#7c4a21',
  groundTop: '#9c6a33',
  grass: '#c98d3f',
  // Barn interior.
  barnWall: '#6e3f1d',
  barnPlank: '#7d4a24',
  barnBeam: '#4e2c12',
  hay: '#e8b64c',
  hayDark: '#c9962f',
  // Kitchen.
  kitchenWall: '#e8d9b8',
  kitchenTile: '#d9c49a',
  kitchenFloor: '#8a5a30',
  counter: '#a9713f',
  ovenBody: '#3d3a38',
  ovenGlow: '#ff7a1a',
  ovenHot: '#ffd23e',
  // Characters.
  turkeyBody: '#8a5230',
  turkeyWing: '#6e3f1d',
  turkeyTail: ['#a0522d', '#d2691e', '#e8a33c', '#c96a1e'],
  turkeyHead: '#e8e2d4',
  turkeyBeak: '#f2a93b',
  turkeyWattle: '#e5534b',
  turkeyLeg: '#e8a33c',
  farmerShirt: '#b8452f',
  farmerOveralls: '#3a5a8c',
  farmerSkin: '#e8b98a',
  farmerHat: '#e8c95c',
  farmerHatBand: '#7a4a26',
  knifeBlade: '#d7dce3',
  knifeHandle: '#5a3a22',
  corn: '#f2c94c',
  cornHusk: '#7fb069',
  pie: '#d2691e',
  feather: '#fff3c4',
  // Interface.
  panel: '#2b1a0e',
  panelEdge: '#e8a33c',
  text: '#fff6dd',
  muted: '#d9b98a',
  danger: '#ff5a3c',
  safe: '#7fb069',
  hudBar: '#3a2412',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
