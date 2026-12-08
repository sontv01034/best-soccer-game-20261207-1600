// Where each player stands when play is settled. A side keeps its shape — keeper on
// the line, two defenders, two forwards — but the whole shape leans toward the ball,
// so the team stays compact instead of standing on fixed dots.
import { PITCH } from './config.js';

/** The five spots of a side, in player order: keeper, defender, defender, forward, forward. */
export function formationSpots(team, ballX, ballY) {
  const attackingRight = team === 0;
  const leanX = (ballX - PITCH.centerX) * 0.38;
  const leanY = (ballY - PITCH.centerY) * 0.3;
  const flip = attackingRight ? 1 : -1;
  const keeperX = attackingRight ? PITCH.left + 26 : PITCH.right - 26;
  const spots = [
    // Keeper: on the line, shading toward the ball's height, never far from the posts.
    { x: keeperX, y: clamp(PITCH.centerY + (ballY - PITCH.centerY) * 0.55, PITCH.goalTop + 14, PITCH.goalBottom - 14) },
    { x: PITCH.centerX - flip * 300 + leanX, y: PITCH.centerY - 165 + leanY },
    { x: PITCH.centerX - flip * 300 + leanX, y: PITCH.centerY + 165 + leanY },
    { x: PITCH.centerX - flip * 95 + leanX, y: PITCH.centerY - 115 + leanY },
    { x: PITCH.centerX - flip * 95 + leanX, y: PITCH.centerY + 115 + leanY },
  ];
  return spots.map((spot) => ({
    x: clamp(spot.x, PITCH.left + 18, PITCH.right - 18),
    y: clamp(spot.y, PITCH.top + 18, PITCH.bottom - 18),
  }));
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
