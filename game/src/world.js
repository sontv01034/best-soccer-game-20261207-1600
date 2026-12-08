// The match itself: players, ball, clock, goals, stamina and the crowd. One fixed
// step advances everything; the loop in main.js decides who drives the controlled
// player (the human, or the autopilot on the title screen and in screenshots).
import {
  BALL,
  FIELD,
  GOAL_CELEBRATION_SECONDS,
  MATCH_SECONDS,
  PITCH,
  PLAYER,
} from './config.js';
import { formationSpots } from './formation.js';
import { range } from './random.js';

export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_FULLTIME = 4;
export const EVENT_KICK = 8;
export const EVENT_STEAL = 16;

const ROLES = ['gk', 'df', 'df', 'fw', 'fw'];
const NUMBERS = [
  [1, 2, 3, 9, 10],
  [1, 4, 5, 7, 11],
];
const CONFETTI_COLORS = ['#f2c94c', '#f8fafc', '#4fc3f7', '#e5534b', '#9b7ede'];
const CROWD_COLORS = ['#e8b64c', '#4fc3f7', '#e5534b', '#f2f2f2', '#9b7ede'];

/** The side that defends the left goal attacks the right one. */
export function goalXFor(team) {
  return team === 0 ? PITCH.right : PITCH.left;
}

export function createMatch(random) {
  const crowd = [];
  for (let row = 0; row < 3; row += 1) {
    for (let x = 20; x < FIELD.width - 20; x += 15) {
      crowd.push({
        x: x + range(random, -3, 3),
        y: 16 + row * 16 + range(random, -3, 3),
        phase: random() * Math.PI * 2,
        color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
      });
      crowd.push({
        x: x + range(random, -3, 3),
        y: 668 + row * 16 + range(random, -3, 3),
        phase: random() * Math.PI * 2,
        color: CROWD_COLORS[Math.floor(random() * CROWD_COLORS.length)],
      });
    }
  }

  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let slot = 0; slot < 5; slot += 1) {
      players.push({
        team,
        role: ROLES[slot],
        num: NUMBERS[team][slot],
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: team === 0 ? 1 : -1,
        fy: 0,
        stamina: 100,
        tackleClock: 0,
        stumble: 0,
        holdTime: 0,
        windup: null,
      });
    }
  }

  const state = {
    phase: 'play',
    clock: MATCH_SECONDS,
    score: [0, 0],
    players,
    ball: { x: PITCH.centerX, y: PITCH.centerY, vx: 0, vy: 0, free: 0, carrier: -1, intended: -1 },
    goalTimer: 0,
    lastGoalTeam: -1,
    excitement: 0.15,
    confetti: [],
    crowd,
    kickoffTeam: 0,
    controlled: 3,
    time: 0,
    kickFlag: false,
  };

  function placeAtSpots() {
    for (let team = 0; team < 2; team += 1) {
      const spots = formationSpots(team, state.ball.x, state.ball.y);
      for (let slot = 0; slot < 5; slot += 1) {
        const player = players[team * 5 + slot];
        player.x = spots[slot].x;
        player.y = spots[slot].y;
        player.vx = 0;
        player.vy = 0;
        player.fx = team === 0 ? 1 : -1;
        player.fy = 0;
        player.tackleClock = 0;
        player.stumble = 0;
        player.holdTime = 0;
        player.windup = null;
      }
    }
  }

  function kickoff(kickingTeam) {
    placeAtSpots();
    const carrier = players[kickingTeam * 5 + 3];
    state.ball.x = PITCH.centerX;
    state.ball.y = PITCH.centerY;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.free = 0;
    state.ball.intended = -1;
    state.ball.carrier = kickingTeam * 5 + 3;
    carrier.fx = kickingTeam === 0 ? 1 : -1;
    carrier.fy = 0;
    state.kickoffTeam = kickingTeam;
    state.phase = 'play';
    state.goalTimer = 0;
    pickControlled();
  }

  function spawnConfetti(x, y, team) {
    const teamColor = team === 0 ? '#2f6fd0' : '#d23b2e';
    for (let i = 0; i < 90; i += 1) {
      const angle = range(random, -Math.PI, Math.PI);
      const speed = range(random, 120, 420);
      state.confetti.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 160,
        color: i % 3 === 0 ? teamColor : CONFETTI_COLORS[Math.floor(random() * CONFETTI_COLORS.length)],
        life: range(random, 1.4, 2.4),
      });
    }
  }

  function pickControlled() {
    // The controlled player is the home player nearest the ball; a switch only
    // happens when someone else is clearly closer, so control never flickers.
    const current = players[state.controlled];
    const currentDist = Math.hypot(state.ball.x - current.x, state.ball.y - current.y);
    let best = state.controlled;
    let bestDist = currentDist;
    for (let i = 0; i < 5; i += 1) {
      const player = players[i];
      const dist = Math.hypot(state.ball.x - player.x, state.ball.y - player.y);
      if (dist < bestDist - 40) {
        bestDist = dist;
        best = i;
      }
    }
    state.controlled = best;
  }

  function speedFor(player, sprinting) {
    const base = player.role === 'gk' ? PLAYER.keeperSpeed : PLAYER.baseSpeed;
    const tired = PLAYER.tiredSpeedFraction + (1 - PLAYER.tiredSpeedFraction) * (player.stamina / 100);
    return base * (sprinting ? PLAYER.sprintMultiplier : 1) * tired;
  }

  function movePlayer(player, dt, tx, ty, sprinting) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const dist = Math.hypot(dx, dy);
    const speed = speedFor(player, sprinting) * (player.stumble > 0 ? 0.35 : 1);
    let vx = 0;
    let vy = 0;
    if (dist > 6) {
      vx = (dx / dist) * speed;
      vy = (dy / dist) * speed;
      player.fx = dx / dist;
      player.fy = dy / dist;
    }
    const blend = Math.min(1, 12 * dt);
    player.vx += (vx - player.vx) * blend;
    player.vy += (vy - player.vy) * blend;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.min(PITCH.right - 10, Math.max(PITCH.left + 10, player.x));
    player.y = Math.min(PITCH.bottom - 10, Math.max(PITCH.top + 10, player.y));
    if (player.stumble > 0) player.stumble = Math.max(0, player.stumble - dt);
    if (sprinting && dist > 6) player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSecond * dt);
    else player.stamina = Math.min(100, player.stamina + PLAYER.staminaRecoverPerSecond * dt);
  }

  function drivePlayer(player, dt, drive) {
    const speed = speedFor(player, drive.sprint) * (player.stumble > 0 ? 0.35 : 1);
    const vx = drive.mx * speed;
    const vy = drive.my * speed;
    const blend = Math.min(1, 14 * dt);
    player.vx += (vx - player.vx) * blend;
    player.vy += (vy - player.vy) * blend;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.min(PITCH.right - 10, Math.max(PITCH.left + 10, player.x));
    player.y = Math.min(PITCH.bottom - 10, Math.max(PITCH.top + 10, player.y));
    if (player.stumble > 0) player.stumble = Math.max(0, player.stumble - dt);
    if (drive.mx !== 0 || drive.my !== 0) {
      const length = Math.hypot(drive.mx, drive.my) || 1;
      player.fx = drive.mx / length;
      player.fy = drive.my / length;
    }
    if (drive.sprint && (drive.mx !== 0 || drive.my !== 0)) {
      player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrainPerSecond * dt);
    } else {
      player.stamina = Math.min(100, player.stamina + PLAYER.staminaRecoverPerSecond * dt);
    }
  }

  /** The ball leaves the foot: the intended receiver is named so they can run to meet it. */
  function kickBall(player, tx, ty, power, receiver = -1) {
    const dx = tx - state.ball.x;
    const dy = ty - state.ball.y;
    const length = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / length) * power;
    state.ball.vy = (dy / length) * power;
    state.ball.carrier = -1;
    state.ball.free = BALL.freeSeconds;
    state.ball.intended = receiver;
    state.kickFlag = true;
    player.fx = dx / length;
    player.fy = dy / length;
  }

  /** Start a pass or a shot: the foot takes a beat to swing, and a defender
   * who is already tight can lunge and steal it mid-swing. */
  function startKick(player, kind, tx, ty, power, receiver = -1) {
    player.windup = {
      kind,
      tx,
      ty,
      power,
      receiver,
      t: kind === 'shoot' ? PLAYER.shootWindupSeconds : PLAYER.passWindupSeconds,
    };
  }

  /** Advance a player's wind-up; true when the kick leaves the foot this step. */
  function updateWindup(player, dt) {
    if (!player.windup) return false;
    player.windup.t -= dt;
    if (player.windup.t > 0) return false;
    const kick = player.windup;
    player.windup = null;
    kickBall(player, kick.tx, kick.ty, kick.power, kick.receiver);
    return true;
  }

  function nearestOpponentTo(x, y, team) {
    let best = null;
    let bestDist = Infinity;
    for (let i = 0; i < 10; i += 1) {
      const player = players[i];
      if (player.team === team) continue;
      const dist = Math.hypot(player.x - x, player.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = player;
      }
    }
    return { player: best, dist: bestDist };
  }

  function nearestTeammateToBall(team) {
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < 10; i += 1) {
      const player = players[i];
      if (player.team !== team) continue;
      const dist = Math.hypot(state.ball.x - player.x, state.ball.y - player.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    return best;
  }

  /** How the AI moves one player that the human is not driving. */
  function aiMove(index, dt) {
    const player = players[index];
    // Mid-swing: the player plants their foot and the kick follows.
    if (player.windup) {
      updateWindup(player, dt);
      return;
    }
    const ball = state.ball;
    const carrier = ball.carrier >= 0 ? players[ball.carrier] : null;
    const spots = formationSpots(player.team, ball.x, ball.y);
    const spot = spots[index % 5];
    const myGoalX = player.team === 0 ? PITCH.left : PITCH.right;

    if (player.role === 'gk') {
      if (carrier === player) {
        // A keeper with the ball holds it a beat, then sends it up the pitch
        // to the forward with the most room — keepers do not dribble out.
        player.holdTime += dt;
        if (player.holdTime >= PLAYER.keeperHoldSeconds) {
          let best = null;
          let bestIndex = player.team * 5 + 3;
          let bestRoom = -1;
          for (let i = 0; i < 10; i += 1) {
            const mate = players[i];
            if (mate.team !== player.team || mate.role !== 'fw') continue;
            const room = nearestOpponentTo(mate.x, mate.y, player.team).dist;
            if (room > bestRoom) {
              bestRoom = room;
              best = mate;
              bestIndex = i;
            }
          }
          const target = best ?? players[player.team * 5 + 3];
          const dist = Math.hypot(target.x - ball.x, target.y - ball.y);
          const power = Math.min(BALL.passMaxPower, BALL.passPower + dist * BALL.passPowerPerPixel);
          kickBall(player, target.x, target.y, power, bestIndex);
          player.holdTime = 0;
        }
        return;
      }
      player.holdTime = 0;
      // The keeper guards the line, shading toward the ball, and rushes out when
      // a slow ball comes within reach of the box.
      let tx = spot.x;
      let ty = spot.y;
      const ballComing = (player.team === 0 && ball.vx < -80) || (player.team === 1 && ball.vx > 80);
      const nearGoal = Math.abs(ball.x - myGoalX) < 260;
      if (carrier === null && nearGoal && ballComing) {
        tx = ball.x + (player.team === 0 ? 24 : -24);
        ty = ball.y;
      }
      movePlayer(player, dt, tx, ty, false);
      return;
    }

    if (carrier === null) {
      // A loose ball: the intended receiver runs to meet it, otherwise the
      // nearest of my side chases it and the rest hold shape.
      if (ball.intended === index) {
        movePlayer(player, dt, ball.x + ball.vx * 0.5, ball.y + ball.vy * 0.5, player.stamina > 20);
      } else if (nearestTeammateToBall(player.team) === index) {
        const lead = 0.3;
        movePlayer(player, dt, ball.x + ball.vx * lead, ball.y + ball.vy * lead, player.stamina > 30);
      } else {
        movePlayer(player, dt, spot.x, spot.y, false);
      }
      return;
    }

    if (carrier === player) {
      // Dribbling: shoot when close, pass when pressed, otherwise run at goal
      // while veering away from the nearest presser.
      const gx = goalXFor(player.team);
      const distToGoal = Math.hypot(gx - player.x, PITCH.centerY - player.y);
      const presser = nearestOpponentTo(player.x, player.y, player.team);
      if (distToGoal < 330 || (distToGoal < 420 && presser.dist > 80)) {
        const farPost = player.y < PITCH.centerY ? PITCH.goalBottom - 18 : PITCH.goalTop + 18;
        startKick(player, 'shoot', gx, farPost, BALL.shootPower);
        return;
      }
      if (presser.dist < 70) {
        let best = null;
        let bestIndex = -1;
        let bestRoom = -1;
        for (let i = 0; i < 10; i += 1) {
          const mate = players[i];
          if (mate.team !== player.team || mate === player) continue;
          // Room around the receiver, plus a pull forward: a pass should
          // advance the attack, not just find the emptiest patch of grass.
          const forward = (mate.x - player.x) * (player.team === 0 ? 1 : -1);
          const room = nearestOpponentTo(mate.x, mate.y, player.team).dist + (mate.role === 'fw' ? 60 : 0) + forward * 0.9;
          if (room > bestRoom) {
            bestRoom = room;
            best = mate;
            bestIndex = i;
          }
        }
        if (best) {
          const dist = Math.hypot(best.x - ball.x, best.y - ball.y);
          const power = Math.min(BALL.passMaxPower, BALL.passPower + dist * BALL.passPowerPerPixel);
          startKick(player, 'pass', best.x, best.y, power, bestIndex);
          return;
        }
      }
      let mx = (gx - player.x) / (distToGoal || 1);
      let my = (PITCH.centerY - player.y) / (distToGoal || 1);
      if (presser.player && presser.dist < 120) {
        const away = Math.hypot(player.x - presser.player.x, player.y - presser.player.y) || 1;
        mx += ((player.x - presser.player.x) / away) * 0.7;
        my += ((player.y - presser.player.y) / away) * 0.7;
      }
      const length = Math.hypot(mx, my) || 1;
      const tx = player.x + (mx / length) * 120;
      const ty = player.y + (my / length) * 120;
      movePlayer(player, dt, tx, ty, presser.dist > 90);
      return;
    }

    if (carrier.team === player.team) {
      // We have it: push up the pitch a little ahead of the shape.
      const push = player.team === 0 ? 70 : -70;
      movePlayer(player, dt, spot.x + push, spot.y, false);
      return;
    }

    // They have it: the two nearest press the carrier, the rest hold the shape.
    const pressers = [];
    for (let i = 0; i < 10; i += 1) {
      if (players[i].team !== player.team || players[i].role === 'gk') continue;
      pressers.push({ index: i, dist: Math.hypot(carrier.x - players[i].x, carrier.y - players[i].y) });
    }
    pressers.sort((a, b) => a.dist - b.dist);
    if (pressers.length > 0 && pressers[0].index === index) {
      movePlayer(player, dt, carrier.x, carrier.y, player.stamina > 25);
    } else if (pressers.length > 1 && pressers[1].index === index) {
      // The second presser cuts the passing lane: between carrier and our goal.
      movePlayer(player, dt, (carrier.x + myGoalX) / 2, (carrier.y + PITCH.centerY) / 2, false);
    } else {
      movePlayer(player, dt, spot.x, spot.y, false);
    }
  }

  function separatePlayers() {
    for (let i = 0; i < 10; i += 1) {
      for (let j = i + 1; j < 10; j += 1) {
        const a = players[i];
        const b = players[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        const min = PLAYER.radius * 2 - 2;
        if (dist > 0.01 && dist < min) {
          const push = (min - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
        }
      }
    }
  }

  function stepBall(dt) {
    const ball = state.ball;
    if (ball.carrier >= 0) {
      const carrier = players[ball.carrier];
      ball.x = carrier.x + carrier.fx * 24;
      ball.y = carrier.y + carrier.fy * 24;
      ball.vx = carrier.vx;
      ball.vy = carrier.vy;
      return 0;
    }

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const keep = Math.pow(BALL.keepPerSecond, dt);
    ball.vx *= keep;
    ball.vy *= keep;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }

    // The pitch walls bounce the ball — except the goal mouths, where a crossing
    // is a goal instead.
    if (ball.y - BALL.radius < PITCH.top) {
      ball.y = PITCH.top + BALL.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    } else if (ball.y + BALL.radius > PITCH.bottom) {
      ball.y = PITCH.bottom - BALL.radius;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
    const inMouth = ball.y > PITCH.goalTop && ball.y < PITCH.goalBottom;
    if (ball.x - BALL.radius < PITCH.left) {
      if (inMouth) return goalScored(1);
      ball.x = PITCH.left + BALL.radius;
      ball.vx = Math.abs(ball.vx) * 0.6;
    } else if (ball.x + BALL.radius > PITCH.right) {
      if (inMouth) return goalScored(0);
      ball.x = PITCH.right - BALL.radius;
      ball.vx = -Math.abs(ball.vx) * 0.6;
    }
    return 0;
  }

  function goalScored(team) {
    state.score[team] += 1;
    state.lastGoalTeam = team;
    state.phase = 'goal';
    state.goalTimer = GOAL_CELEBRATION_SECONDS;
    state.excitement = 1;
    const gx = team === 0 ? PITCH.right : PITCH.left;
    spawnConfetti(gx, PITCH.centerY, team);
    // The ball stays in the net it crossed into, loose, so the celebration step
    // cannot score the same goal twice.
    state.ball.carrier = -1;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.free = 0;
    state.ball.x = team === 0 ? PITCH.right - BALL.radius - 2 : PITCH.left + BALL.radius + 2;
    return team === 0 ? EVENT_GOAL_HOME : EVENT_GOAL_AWAY;
  }

  function tryTrapAndDeflect() {
    const ball = state.ball;
    if (ball.carrier >= 0 || ball.free > 0) return;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Nearest player first, so a crowd around the ball resolves to one trap.
    let best = -1;
    let bestDist = Infinity;
    for (let i = 0; i < 10; i += 1) {
      const player = players[i];
      const dist = Math.hypot(ball.x - player.x, ball.y - player.y);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    }
    if (best < 0) return;
    const player = players[best];
    const catchRadius = player.role === 'gk' ? PLAYER.controlRadius + 8 : PLAYER.controlRadius;
    if (bestDist > catchRadius) return;
    const catchSpeed = player.role === 'gk' ? BALL.keeperCatchSpeed : BALL.trapSpeed;
    if (speed < catchSpeed) {
      ball.carrier = best;
      ball.intended = -1;
      ball.vx = player.vx;
      ball.vy = player.vy;
      return;
    }
    // A hard shot bounces off the body instead of being trapped, with a
    // little seeded scatter so the rebound is never the same twice.
    const nx = (ball.x - player.x) / (bestDist || 1);
    const ny = (ball.y - player.y) / (bestDist || 1);
    const dot = ball.vx * nx + ball.vy * ny;
    if (dot < 0) {
      const speed = Math.hypot(ball.vx, ball.vy) * 0.55;
      const angle = Math.atan2(ball.vy - 2 * dot * ny, ball.vx - 2 * dot * nx) + (random() - 0.5) * 0.3;
      ball.vx = Math.cos(angle) * speed;
      ball.vy = Math.sin(angle) * speed;
      ball.free = 0.12;
    }
  }

  /**
   * Lunges: a defender who gets tight on the carrier tries for the ball every
   * few steps. A lunge from the front or the side is more likely to win it
   * than one from behind, and a missed lunge leaves the defender stumbling
   * while the carrier gets away. Keepers holding the ball are never lunged at.
   * The seeded generator decides each lunge, so a seed replays the same match.
   */
  function tryLunges(dt) {
    const ball = state.ball;
    if (ball.carrier < 0) return 0;
    const carrier = players[ball.carrier];
    if (carrier.role === 'gk') return 0;
    for (let i = 0; i < 10; i += 1) {
      const player = players[i];
      if (player.team === carrier.team || player.role === 'gk') continue;
      if (player.stumble > 0) continue;
      const dist = Math.hypot(player.x - carrier.x, player.y - carrier.y);
      if (dist > PLAYER.tackleRange) {
        player.tackleClock = 0;
        continue;
      }
      player.tackleClock += dt;
      if (player.tackleClock < PLAYER.tackleCheckSeconds) continue;
      player.tackleClock = 0;
      const toDefenderX = player.x - carrier.x;
      const toDefenderY = player.y - carrier.y;
      const length = Math.hypot(toDefenderX, toDefenderY) || 1;
      const facingDot = carrier.fx * (toDefenderX / length) + carrier.fy * (toDefenderY / length);
      const chance = facingDot > -0.3 ? PLAYER.tackleFrontChance : PLAYER.tackleBehindChance;
      if (random() >= chance) {
        player.stumble = PLAYER.stumbleSeconds;
        continue;
      }
      // Won: the ball pops loose toward the tackler's side; both chase it next.
      const dx = player.x - carrier.x;
      const dy = player.y - carrier.y;
      const popLength = Math.hypot(dx, dy) || 1;
      ball.carrier = -1;
      ball.x = carrier.x + (dx / popLength) * 30;
      ball.y = carrier.y + (dy / popLength) * 30;
      ball.vx = (dx / popLength) * 210;
      ball.vy = (dy / popLength) * 210;
      ball.free = 0.2;
      return EVENT_STEAL;
    }
    return 0;
  }

  function step(dt, drive) {
    state.time += dt;
    state.excitement = 0.06 + (state.excitement - 0.06) * Math.pow(0.5, dt * 0.7);
    for (let i = state.confetti.length - 1; i >= 0; i -= 1) {
      const piece = state.confetti[i];
      piece.vy += 300 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.life -= dt;
      if (piece.life <= 0 || piece.y > FIELD.height + 10) state.confetti.splice(i, 1);
    }
    if (state.phase === 'over') return 0;

    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      for (let i = 0; i < 10; i += 1) {
        if (i === state.controlled) continue;
        aiMove(i, dt);
      }
      const ballEvent = stepBall(dt);
      separatePlayers();
      if (state.goalTimer <= 0) kickoff(1 - state.lastGoalTeam);
      return ballEvent;
    }

    // Live play: the clock runs, the controlled player is driven, the rest think.
    state.clock -= dt;
    if (state.clock <= 0) {
      state.clock = 0;
      state.phase = 'over';
      state.ball.carrier = -1;
      return EVENT_FULLTIME;
    }
    if (state.ball.free > 0) state.ball.free -= dt;
    pickControlled();

    const controlled = players[state.controlled];
    let events = 0;
    if (drive) {
      if (controlled.windup) {
        // Mid-swing: the player plants their foot and the kick follows.
        updateWindup(controlled, dt);
      } else {
        drivePlayer(controlled, dt, drive);
        if (state.ball.carrier === state.controlled) {
          if (drive.pass) {
            const dist = Math.hypot(drive.pass.x - state.ball.x, drive.pass.y - state.ball.y);
            const power = Math.min(BALL.passMaxPower, BALL.passPower + dist * BALL.passPowerPerPixel);
            // The pass is meant for the teammate nearest the click point.
            let receiver = -1;
            let receiverDist = Infinity;
            for (let i = 0; i < 5; i += 1) {
              if (i === state.controlled) continue;
              const d = Math.hypot(players[i].x - drive.pass.x, players[i].y - drive.pass.y);
              if (d < receiverDist) {
                receiverDist = d;
                receiver = i;
              }
            }
            startKick(controlled, 'pass', drive.pass.x, drive.pass.y, power, receiver);
          } else if (drive.shoot) {
            const gx = goalXFor(0);
            const farPost = state.ball.y < PITCH.centerY ? PITCH.goalBottom - 18 : PITCH.goalTop + 18;
            startKick(controlled, 'shoot', gx, farPost, BALL.shootPower);
          }
        }
      }
    }
    for (let i = 0; i < 10; i += 1) {
      if (i === state.controlled) continue;
      aiMove(i, dt);
    }
    if (state.kickFlag) {
      events |= EVENT_KICK;
      state.kickFlag = false;
    }
    separatePlayers();
    events |= tryLunges(dt);
    events |= stepBall(dt);
    tryTrapAndDeflect();
    return events;
  }

  return {
    state,
    reset() {
      state.score = [0, 0];
      state.clock = MATCH_SECONDS;
      state.confetti = [];
      state.excitement = 0.15;
      state.lastGoalTeam = -1;
      state.time = 0;
      kickoff(0);
    },
    kickoff,
    step,
    goalXFor,
    /** The drive the autopilot would give the controlled player this step. */
    autopilot() {
      const ball = state.ball;
      const controlled = players[state.controlled];
      const gx = goalXFor(0);
      const distToGoal = Math.hypot(gx - ball.x, PITCH.centerY - ball.y);
      const nearest = nearestOpponentTo(controlled.x, controlled.y, 0);
      if (ball.carrier === state.controlled) {
        if (distToGoal < 330 || (distToGoal < 420 && nearest.dist > 80)) return { mx: 0, my: 0, sprint: false, pass: null, shoot: true };
        if (nearest.dist < 70) {
          // Pressed: pass to the teammate with the most room, preferring a
          // forward run — a pass should advance the attack, not just find
          // the emptiest patch of grass.
          let best = null;
          let bestRoom = -1;
          for (let i = 0; i < 5; i += 1) {
            if (i === state.controlled) continue;
            const mate = players[i];
            const forward = mate.x - controlled.x;
            const room = nearestOpponentTo(mate.x, mate.y, 0).dist + (mate.role === 'fw' ? 60 : 0) + forward * 0.9;
            if (room > bestRoom) {
              bestRoom = room;
              best = mate;
            }
          }
          if (best) return { mx: 0, my: 0, sprint: false, pass: { x: best.x, y: best.y }, shoot: false };
        }
        // Dribble at the goal, veering away from the nearest defender.
        let mx = (gx - controlled.x) / (distToGoal || 1);
        let my = (PITCH.centerY - controlled.y) / (distToGoal || 1);
        if (nearest.player && nearest.dist < 120) {
          const away = Math.hypot(controlled.x - nearest.player.x, controlled.y - nearest.player.y) || 1;
          mx += ((controlled.x - nearest.player.x) / away) * 0.7;
          my += ((controlled.y - nearest.player.y) / away) * 0.7;
        }
        const length = Math.hypot(mx, my) || 1;
        return { mx: mx / length, my: my / length, sprint: nearest.dist > 90, pass: null, shoot: false };
      }
      // No ball: chase it, cutting off where it is going.
      const tx = ball.x + ball.vx * 0.35 - controlled.x;
      const ty = ball.y + ball.vy * 0.35 - controlled.y;
      const length = Math.hypot(tx, ty) || 1;
      return { mx: tx / length, my: ty / length, sprint: true, pass: null, shoot: false };
    },
  };
}
