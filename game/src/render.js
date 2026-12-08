// Everything the eye sees: the stands and their crowd, the striped pitch, the
// players and the ball, the scoreboard, and the title, pause, goal and full-time
// screens. The logical pitch is 1280x720; the canvas scales it to the window.
import { FIELD, FONT, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const KEEPER_SHIRT = '#f2c94c';
const KEEPER_NUMBER = '#241a05';

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${minutes}:${String(rest).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * ratio);
    canvas.height = Math.floor(window.innerHeight * ratio);
  }
  resize();
  window.addEventListener('resize', resize);

  function frame() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    return { scale, ox, oy };
  }

  function drawStands(state) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = PALETTE.stand;
    ctx.fillRect(0, 0, FIELD.width, 64);
    ctx.fillRect(0, FIELD.height - 64, FIELD.width, 64);
    ctx.fillStyle = PALETTE.standEdge;
    ctx.fillRect(0, 60, FIELD.width, 4);
    ctx.fillRect(0, FIELD.height - 64, FIELD.width, 4);
    for (const dot of state.crowd) {
      const bounce = Math.abs(Math.sin(state.time * 9 + dot.phase)) * state.excitement * 7;
      ctx.fillStyle = dot.color;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y - bounce, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPitch() {
    const bands = 10;
    const bandWidth = (PITCH.right - PITCH.left) / bands;
    for (let i = 0; i < bands; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
      ctx.fillRect(PITCH.left + i * bandWidth, PITCH.top, bandWidth + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line, centre circle and spot.
    ctx.beginPath();
    ctx.moveTo(PITCH.centerX, PITCH.top);
    ctx.lineTo(PITCH.centerX, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and goal areas, both ends.
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x, x + dir * 150), PITCH.centerY - 150, 150, 300);
      ctx.strokeRect(Math.min(x, x + dir * 70), PITCH.centerY - 95, 70, 190);
      ctx.beginPath();
      ctx.arc(x, PITCH.centerY, 60, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, start] of [
      [PITCH.left, PITCH.top, 0],
      [PITCH.right, PITCH.top, Math.PI / 2],
      [PITCH.right, PITCH.bottom, Math.PI],
      [PITCH.left, PITCH.bottom, -Math.PI / 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 12, start, start + Math.PI / 2);
      ctx.stroke();
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const lineX = side === 0 ? PITCH.left : PITCH.right;
      const outerX = side === 0 ? PITCH.left - PITCH.goalDepth : PITCH.right + PITCH.goalDepth;
      const x0 = Math.min(lineX, outerX);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
      ctx.strokeStyle = PALETTE.goalNet;
      ctx.lineWidth = 1;
      for (let y = PITCH.goalTop + 12; y < PITCH.goalBottom; y += 12) {
        ctx.beginPath();
        ctx.moveTo(x0, y);
        ctx.lineTo(x0 + PITCH.goalDepth, y);
        ctx.stroke();
      }
      for (let x = x0 + 11; x < x0 + PITCH.goalDepth; x += 11) {
        ctx.beginPath();
        ctx.moveTo(x, PITCH.goalTop);
        ctx.lineTo(x, PITCH.goalBottom);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.goalFrame;
      ctx.lineWidth = 4;
      ctx.strokeRect(x0, PITCH.goalTop, PITCH.goalDepth, PITCH.goalBottom - PITCH.goalTop);
    }
  }

  function drawPlayers(state, screen) {
    const ball = state.ball;
    for (const player of state.players) {
      const team = TEAMS[player.team];
      const isKeeper = player.role === 'gk';
      const shirt = isKeeper ? KEEPER_SHIRT : team.shirt;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.beginPath();
      ctx.ellipse(player.x, player.y + PLAYER.radius * 0.75, PLAYER.radius * 0.9, PLAYER.radius * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.arc(player.x, player.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isKeeper ? '#8a6d1d' : team.shirtDark;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = isKeeper ? KEEPER_NUMBER : team.number;
      ctx.font = `bold 13px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(player.num), player.x, player.y + 0.5);
    }
    // The controlled player gets a ring and a stamina bar.
    const controlled = state.players[state.controlled];
    if (screen === SCREEN_PLAY && controlled) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(controlled.x, controlled.y, PLAYER.radius + 5 + Math.sin(state.time * 6) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      const barWidth = 36;
      const barX = controlled.x - barWidth / 2;
      const barY = controlled.y + PLAYER.radius + 8;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(barX - 1, barY - 1, barWidth + 2, 6);
      ctx.fillStyle = controlled.stamina > 25 ? '#7ee787' : '#f0883e';
      ctx.fillRect(barX, barY, barWidth * (controlled.stamina / 100), 4);
    }
    // The ball, with a little shadow and a dark mark so it reads at a glance.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + 8, 9, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ballMark;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = PALETTE.ballMark;
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawConfetti(state) {
    for (const piece of state.confetti) {
      ctx.globalAlpha = Math.min(1, piece.life);
      ctx.fillStyle = piece.color;
      ctx.fillRect(piece.x - 3, piece.y - 2, 6, 4);
    }
    ctx.globalAlpha = 1;
  }

  function drawScoreboard(state) {
    const width = 360;
    const height = 52;
    const x = (FIELD.width - width) / 2;
    const y = 6;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 8);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `600 11px ${FONT}`;
    ctx.fillText('HARBOUR DERBY', FIELD.width / 2, y + 11);
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const score = `${TEAMS[0].short}  ${state.score[0]}  –  ${state.score[1]}  ${TEAMS[1].short}`;
    ctx.fillText(score, FIELD.width / 2 - 52, y + 34);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText(clockText(state.clock), FIELD.width / 2 + 148, y + 34);
  }

  function drawPointer(pointer) {
    if (!pointer) return;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pointer.x - 14, pointer.y);
    ctx.lineTo(pointer.x - 6, pointer.y);
    ctx.moveTo(pointer.x + 6, pointer.y);
    ctx.lineTo(pointer.x + 14, pointer.y);
    ctx.moveTo(pointer.x, pointer.y - 14);
    ctx.lineTo(pointer.x, pointer.y - 6);
    ctx.moveTo(pointer.x, pointer.y + 6);
    ctx.lineTo(pointer.x, pointer.y + 14);
    ctx.stroke();
  }

  function dimOverlay() {
    ctx.fillStyle = 'rgba(6, 20, 11, 0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function panel(x, y, width, height) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 12);
    ctx.fill();
    ctx.stroke();
  }

  function drawTitle(state, best) {
    dimOverlay();
    panel(FIELD.width / 2 - 330, 150, 660, 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('HARBOUR DERBY', FIELD.width / 2, 235);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText('5-a-side soccer  •  two minutes, winner takes the bragging rights', FIELD.width / 2, 278);
    ctx.fillStyle = '#7fb3ff';
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('Harbour Blues  vs  Market Reds', FIELD.width / 2, 322);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('WASD / arrows — move     Shift — sprint (watch stamina)', FIELD.width / 2, 372);
    ctx.fillText('Click — pass toward the pointer     Space — shoot at goal     P — pause', FIELD.width / 2, 400);
    ctx.fillText('You control the Blue nearest the ball. A defender who gets tight lunges — pass early.', FIELD.width / 2, 428);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, FIELD.width / 2, 472);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 24px ${FONT}`;
    const pulse = 0.65 + Math.sin(state.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 528);
    ctx.globalAlpha = 1;
  }

  function drawPaused() {
    dimOverlay();
    panel(FIELD.width / 2 - 200, 280, 400, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.fillText('PAUSED', FIELD.width / 2, 335);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Press P to resume', FIELD.width / 2, 375);
  }

  function drawGoalBanner(state) {
    const team = TEAMS[state.lastGoalTeam];
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6, 20, 11, 0.45)';
    ctx.fillRect(0, 250, FIELD.width, 150);
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 84px ${FONT}`;
    ctx.fillText('GOAL!', FIELD.width / 2, 320);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 28px ${FONT}`;
    ctx.fillText(`${team.name}  —  ${state.score[0]} : ${state.score[1]}`, FIELD.width / 2, 368);
  }

  function drawFullTime(state, best) {
    dimOverlay();
    panel(FIELD.width / 2 - 300, 170, 600, 380);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `bold 52px ${FONT}`;
    ctx.fillText('FULL TIME', FIELD.width / 2, 245);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 34px ${FONT}`;
    ctx.fillText(`${TEAMS[0].name}  ${state.score[0]} – ${state.score[1]}  ${TEAMS[1].name}`, FIELD.width / 2, 305);
    let result = 'A draw — honours even at the harbour.';
    if (state.score[0] > state.score[1]) result = 'Harbour Blues win the derby!';
    else if (state.score[1] > state.score[0]) result = 'Market Reds take the derby. Demand a rematch.';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `19px ${FONT}`;
    ctx.fillText(result, FIELD.width / 2, 350);
    if (best) {
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 17px ${FONT}`;
      ctx.fillText(`Best result: ${best}`, FIELD.width / 2, 392);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 22px ${FONT}`;
    const pulse = 0.65 + Math.sin(state.time * 4) * 0.35;
    ctx.globalAlpha = pulse;
    ctx.fillText('Press SPACE to play again', FIELD.width / 2, 500);
    ctx.globalAlpha = 1;
  }

  return {
    draw(state, screen, best, pointer) {
      frame();
      ctx.clearRect(0, 0, FIELD.width, FIELD.height);
      drawStands(state);
      drawPitch();
      drawGoals();
      drawPlayers(state, screen);
      drawConfetti(state);
      drawScoreboard(state);
      if (screen === SCREEN_PLAY) drawPointer(pointer);
      if (state.phase === 'goal') drawGoalBanner(state);
      if (screen === SCREEN_TITLE) drawTitle(state, best);
      else if (screen === SCREEN_PAUSED) drawPaused();
      else if (screen === SCREEN_OVER) drawFullTime(state, best);
    },
  };
}
