// Boot and the one loop: input is read every frame, the match advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and full time. On the title screen the match plays itself, so the backdrop is
// a real game, not a still image.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets window.__shotReady
// for a screenshot.
import { BEST_KEY, MATCH_SECONDS, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_FULLTIME,
  EVENT_GOAL_AWAY,
  EVENT_GOAL_HOME,
  EVENT_KICK,
  createMatch,
} from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createSounds } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How long the title-screen demo runs before it kicks off again. */
const DEMO_SECONDS = 25;
/** After kick-off, Space cannot shoot yet, so the key that started the match is not also a shot. */
const SHOOT_LOCKOUT_SECONDS = 0.5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const match = createMatch(createRandom(seed));
const renderer = createRenderer(canvas);
const sounds = createSounds();

function readBest() {
  try {
    const raw = window.localStorage.getItem(BEST_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    return saved && typeof saved.text === 'string' ? saved : null;
  } catch {
    return null;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, JSON.stringify(value));
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function resultText(state) {
  if (state.score[0] > state.score[1]) return `Blues ${state.score[0]}–${state.score[1]} Reds`;
  if (state.score[1] > state.score[0]) return `Reds ${state.score[1]}–${state.score[0]} Blues`;
  return `Draw ${state.score[0]}–${state.score[1]}`;
}

function runShot(name) {
  const scene = stageShot(name, match);
  let painted = 0;
  function paint() {
    renderer.draw(match.state, scene.screen, scene.best, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let shootLockout = 0;
  let prevSpace = false;

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    match.reset();
    accumulator = 0;
    shootLockout = SHOOT_LOCKOUT_SECONDS;
    screen = SCREEN_PLAY;
    sounds.whistle(false);
    announce('Kick-off. Harbour Blues against Market Reds. Two minutes.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    sounds.whistle(true);
    const state = match.state;
    const goalDifference = state.score[0] - state.score[1];
    if (!best || goalDifference > best.gd || (goalDifference === best.gd && state.score[0] > best.gf)) {
      best = { gd: goalDifference, gf: state.score[0], text: resultText(state) };
      saveBest(best);
    }
    announce(`Full time. Harbour Blues ${state.score[0]}, Market Reds ${state.score[1]}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (screen === SCREEN_TITLE && (actions & ACTION_CONFIRM || click)) startGame();
    else if (screen === SCREEN_OVER && (actions & ACTION_CONFIRM || click)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    return click;
  }

  function step(click) {
    if (screen === SCREEN_TITLE) {
      // The demo match plays itself; restart it before the clock runs out.
      match.step(STEP, match.autopilot());
      if (match.state.clock < MATCH_SECONDS - DEMO_SECONDS || match.state.phase === 'over') match.reset();
      return;
    }
    const spaceDown = input.shootPressed();
    const shoot = spaceDown && !prevSpace && shootLockout <= 0;
    prevSpace = spaceDown;
    shootLockout = Math.max(0, shootLockout - STEP);
    const drive = {
      mx: input.direction().x,
      my: input.direction().y,
      sprint: input.sprinting(),
      pass: click,
      shoot,
    };
    const events = match.step(STEP, drive);
    if (events & EVENT_KICK) sounds.kick();
    if (events & (EVENT_GOAL_HOME | EVENT_GOAL_AWAY)) {
      const home = (events & EVENT_GOAL_HOME) !== 0;
      sounds.goal();
      announce(`Goal! ${home ? 'Harbour Blues' : 'Market Reds'} score. Blues ${match.state.score[0]}, Reds ${match.state.score[1]}.`);
    }
    if (events & EVENT_FULLTIME) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const click = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(click);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(match.state, screen, best ? best.text : null, screen === SCREEN_PLAY ? input.pointer() : null);
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Harbour Derby. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
