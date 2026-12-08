// Every tuning number and colour in one place. The pitch is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

/** Seconds the crowd celebrates a goal before the conceding team kicks off again. */
export const GOAL_CELEBRATION_SECONDS = 2.5;

export const PITCH = {
  left: 76,
  right: 1204,
  top: 76,
  bottom: 644,
  goalTop: 296,
  goalBottom: 424,
  goalDepth: 34,
};
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;

export const BALL = {
  radius: 9,
  /** Rolling resistance: the ball keeps this fraction of its speed each second. */
  keepPerSecond: 0.5,
  /** A pass is aimed at the pointer with this power, plus a little per pixel of distance. */
  passPower: 380,
  passPowerPerPixel: 0.35,
  passMaxPower: 660,
  shootPower: 720,
  /** After a kick nobody can trap the ball for this long, so it really travels. */
  freeSeconds: 0.28,
  /** Below this speed a player who touches the ball traps it and starts dribbling. */
  trapSpeed: 340,
  /** A goalkeeper can catch anything slower than this. */
  keeperCatchSpeed: 620,
};

export const PLAYER = {
  radius: 16,
  /** How close the ball must be for a player to dribble it. */
  controlRadius: 26,
  baseSpeed: 235,
  keeperSpeed: 205,
  sprintMultiplier: 1.35,
  /** Sprinting drains stamina this fast; walking it back is slower than draining it. */
  staminaDrainPerSecond: 20,
  staminaRecoverPerSecond: 12,
  /** At zero stamina a player runs at this fraction of full pace. */
  tiredSpeedFraction: 0.72,
  /** A defender inside this range lunges for the ball every tackleCheckSeconds. */
  tackleRange: 46,
  tackleCheckSeconds: 0.15,
  /** A lunge's chance to win the ball: higher from the front or the side. */
  tackleFrontChance: 0.55,
  tackleBehindChance: 0.25,
  /** Seconds a defender stumbles after a missed lunge, too slow to tackle. */
  stumbleSeconds: 0.5,
  /** Seconds a keeper holds the ball before distributing it up the pitch. */
  keeperHoldSeconds: 1.0,
  /** Seconds a pass or a shot takes to leave the foot: a defender who is
   * already tight can lunge and steal it mid-swing, so pass early. */
  passWindupSeconds: 0.22,
  shootWindupSeconds: 0.3,
};

/** The two sides. Home attacks the right-hand goal; away attacks the left. */
export const TEAMS = [
  {
    name: 'Harbour Blues',
    short: 'BLU',
    shirt: '#2f6fd0',
    shirtDark: '#1d4a94',
    shorts: '#e8ecf2',
    number: '#ffffff',
  },
  {
    name: 'Market Reds',
    short: 'RED',
    shirt: '#d23b2e',
    shirtDark: '#96241b',
    shorts: '#e8ecf2',
    number: '#ffffff',
  },
];

export const PALETTE = {
  backdrop: '#0c2416',
  stand: '#12351f',
  standEdge: '#0a1f12',
  grassLight: '#3d9e4f',
  grassDark: '#358a45',
  line: 'rgba(255, 255, 255, 0.92)',
  goalFrame: '#f4f6f8',
  goalNet: 'rgba(255, 255, 255, 0.45)',
  ball: '#f8fafc',
  ballMark: '#1f2937',
  panel: 'rgba(10, 26, 16, 0.88)',
  panelEdge: 'rgba(255, 255, 255, 0.25)',
  text: '#f2f5f0',
  muted: '#b9c8bc',
  gold: '#f2c94c',
  crowdA: '#e8b64c',
  crowdB: '#4fc3f7',
  crowdC: '#e5534b',
  crowdD: '#f2f2f2',
  crowdE: '#9b7ede',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'harbour-derby.best';
