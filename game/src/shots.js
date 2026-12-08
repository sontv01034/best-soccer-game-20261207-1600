// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real
// rules forward from a fresh match for a fixed stretch, steered by the same
// autopilot that drives the title screen, so the frame is what a short match
// really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL_AWAY,
  EVENT_GOAL_HOME,
} from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 3;
const PLAY_LIMIT_SECONDS = 50;
const GOAL_LIMIT_SECONDS = 115;
const END_LIMIT_SECONDS = 200;
/** After the goal that opens the play scene, run past the celebration and the
 * kick-off so the frame is live open play with the score on the board. */
const AFTER_GOAL_SECONDS = 4.5;

function simulate(match, seconds, until) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    const events = match.step(STEP, match.autopilot());
    if (until && until(events)) return events;
  }
  return 0;
}

/**
 * Set `match` to the named scene (start, play, goal or end; any other name is
 * start) and return the screen to draw over it and the best result to show.
 */
export function stageShot(name, match) {
  match.reset();
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    simulate(match, START_SECONDS);
    return { screen: SCREEN_TITLE, best: null };
  }
  if (name === 'end') {
    simulate(match, END_LIMIT_SECONDS, (events) => (events & EVENT_FULLTIME) !== 0);
    const state = match.state;
    return {
      screen: SCREEN_OVER,
      best: `${state.score[0] > state.score[1] ? 'Blues win' : state.score[1] > state.score[0] ? 'Reds win' : 'Draw'} ${state.score[0]}–${state.score[1]}`,
    };
  }
  // Play, or the goal that makes the celebration frame: run until the first goal.
  const events = simulate(match, name === 'goal' ? GOAL_LIMIT_SECONDS : PLAY_LIMIT_SECONDS, (ev) => (ev & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) !== 0);
  const scored = (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) !== 0;
  if (name === 'goal' && scored) {
    // Freeze partway through the celebration: crowd up, confetti falling.
    simulate(match, 0.7, null);
    return { screen: SCREEN_PLAY, best: null };
  }
  simulate(match, AFTER_GOAL_SECONDS);
  return { screen: SCREEN_PLAY, best: null };
}
