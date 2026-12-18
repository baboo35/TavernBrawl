/**
 * renderer.js — Процедурная отрисовка козлов и окружения
 * Без внешних картинок: все спрайты рисуются на Canvas 2D
 */

const FRAME_SIZE = 128;
const GROUND_LINE = 118; // Линия контакта с землёй в системе координат кадра

/**
 * Рисует козла в заданной позе
 * @param {CanvasRenderingContext2D} ctx
 * @param {Object} charConfig — конфиг персонажа из characters.json
 * @param {string} state — 'idle' | 'walk' | 'jump' | 'punch' | 'kick' | 'block' | 'magic' | 'hurt' | 'down'
 * @param {number} animT — таймер анимации
 * @param {number} dir — направление (1 или -1)
 */
function drawGoat(ctx, charConfig, state, animT = 0, dir = 1) {
  const ch = charConfig;
  const body = ch.body;
  const colors = ch.colors || {
    fur: '#e6d7b8', fur2: '#d4c19a', dark: '#241708',
    pants: '#4a3423', hoof: '#2e2013', horn: '#f1e3c2', eye: '#140d06'
  };
  const A = ch.accent;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

  const bob = state === 'walk' ? 2 : state === 'jump' ? -4 : 0;
  const bx = 64;
  const hy = 24 + bob;
  const hx = bx - 14;

  // Ноги
  if (state === 'jump') {
    rect(ctx, bx - 12, 84, 9, 16, colors.pants);
    rect(ctx, bx + 3, 88, 9, 12, colors.pants);
    rect(ctx, bx - 13, 98, 11, 6, colors.hoof);
    rect(ctx, bx + 2, 98, 11, 6, colors.hoof);
  } else if (state === 'kick') {
    rect(ctx, bx - 10, 92, 9, 20, colors.pants);
    rect(ctx, bx - 11, 110, 11, 8, colors.hoof);
    rect(ctx, bx + 2, 88, 26, 9, colors.pants);
    rect(ctx, bx + 26, 87, 10, 10, colors.hoof);
  } else if (state === 'walk') {
    const step = Math.floor(animT / 6) % 2 === 0 ? 3 : -3;
    rect(ctx, bx - 14 + step, 92, 9, 20, colors.pants);
    rect(ctx, bx + 5 - step, 92, 9, 20, colors.pants);
    rect(ctx, bx - 16 + step, 110, 11, 8, colors.hoof);
    rect(ctx, bx + 4 - step, 110, 11, 8, colors.hoof);
  } else {
    rect(ctx, bx - 11, 92, 9, 20, colors.pants);
    rect(ctx, bx + 2, 92, 9, 20, colors.pants);
    rect(ctx, bx - 12, 110, 11, 8, colors.hoof);
    rect(ctx, bx + 1, 110, 11, 8, colors.hoof);
  }

  // Торс
  rect(ctx, bx - 16, 54 + bob, 32, 42, A);
  rect(ctx, bx - 16, 84 + bob, 32, 12, shade(A, -35));
  rect(ctx, bx - 16, 76 + bob, 32, 5, colors.dark);
  rect(ctx, bx - 3, 76 + bob, 6, 5, '#c9a86a');

  // Руки
  if (state === 'punch') {
    rect(ctx, bx + 10, 58 + bob, 26, 8, colors.fur);
    rect(ctx, bx + 34, 56 + bob, 9, 10, colors.fur2);
    rect(ctx, bx - 24, 58 + bob, 10, 9, colors.fur);
  } else if (state === 'kick') {
    rect(ctx, bx - 24, 58 + bob, 10, 9, colors.fur);
    rect(ctx, bx + 14, 58 + bob, 8, 16, colors.fur);
  } else if (state === 'magic') {
    rect(ctx, bx - 22, 44 + bob, 8, 18, colors.fur);
    rect(ctx, bx + 14, 44 + bob, 8, 18, colors.fur);
  } else if (state === 'block') {
    rect(ctx, bx - 20, 62 + bob, 40, 10, colors.fur2);
    rect(ctx, bx - 22, 58 + bob, 44, 6, A);
  } else {
    rect(ctx, bx - 22, 58 + bob, 8, 16, colors.fur);
    rect(ctx, bx + 14, 58 + bob, 8, 16, colors.fur);
  }

  // Голова
  rect(ctx, hx, hy, 28, 28, colors.fur);
  rect(ctx, hx + 6, hy + 20, 16, 10, colors.fur2);
  rect(ctx, hx + 9, hy + 26, 10, 3, colors.dark);

  // Глаза
  if (state === 'hurt') {
    rect(ctx, hx + 6, hy + 8, 4, 2, colors.eye);
    rect(ctx, hx + 8, hy + 6, 2, 6, colors.eye);
    rect(ctx, hx + 18, hy + 8, 4, 2, colors.eye);
    rect(ctx, hx + 19, hy + 6, 2, 6, colors.eye);
    rect(ctx, hx + 10, hy + 24, 8, 4, colors.eye);
  } else if (state === 'down') {
    // X-образные глаза в нокауте
    ctx.strokeStyle = colors.eye;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(hx + 6, hy + 8); ctx.lineTo(hx + 10, hy + 12);
    ctx.moveTo(hx + 10, hy + 8); ctx.lineTo(hx + 6, hy + 12);
    ctx.moveTo(hx + 18, hy + 8); ctx.lineTo(hx + 22, hy + 12);
    ctx.moveTo(hx + 22, hy + 8); ctx.lineTo(hx + 18, hy + 12);
    ctx.stroke();
  } else {
    rect(ctx, hx + 6, hy + 9, 4, 4, colors.eye);
    rect(ctx, hx + 18, hy + 9, 4, 4, colors.eye);
  }

  // Рога
  rect(ctx, hx - 2, hy - 6, 5, 10, colors.horn);
  rect(ctx, hx - 5, hy - 12, 5, 8, colors.horn);
  rect(ctx, hx + 25, hy - 6, 5, 10, colors.horn);
  rect(ctx, hx + 28, hy - 12, 5, 8, colors.horn);

  // Борода
  rect(ctx, hx + 10, hy + 28, 8, 6, colors.horn);

  // Уши
  rect(ctx, hx - 5, hy + 8, 5, 7, colors.fur2);
  rect(ctx, hx + 28, hy + 8, 5, 7, colors.fur2);

  // Аксессуар
  drawDeco(ctx, ch, bob);

  // Магия
  if (state === 'magic') {
    ctx.fillStyle = ch.magicColor;
    ctx.beginPath();
    ctx.arc(bx + dir * 20, hy - 20, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(bx + dir * 20, hy - 20, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Блок — щит
  if (state === 'block') {
    rect(ctx, bx - 27, 58 + bob, 6, 26, '#7a5a30');
    rect(ctx, bx - 28, 60 + bob, 8, 22, '#9a743e');
  }

  ctx.restore();
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) + amt, 0, 255);
  const g = clamp(((n >> 8) & 255) + amt, 0, 255);
  const b = clamp((n & 255) + amt, 0, 255);
  return `rgb(${r},${g},${b})`;
}

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function drawDeco(ctx, ch, bob) {
  switch (ch.deco) {
    case 'cloak':
      rect(ctx, 62, 54 + bob, 36, 8, shade(ch.accent, -45));
      break;
    case 'band':
      rect(ctx, 50, 20, 28, 5, '#c23b2e');
      break;
    case 'scarf':
      rect(ctx, 62, 50 + bob, 20, 6, '#3f8f4f');
      rect(ctx, 60, 54 + bob, 6, 12, '#357a44');
      break;
    case 'hat':
      rect(ctx, 56, 0, 32, 5, ch.accent);
      rect(ctx, 64, -16, 16, 18, ch.accent);
      rect(ctx, 62, -18, 20, 4, shade(ch.accent, 25));
      break;
    case 'hood':
      rect(ctx, 46, 8, 36, 8, ch.accent);
      rect(ctx, 46, 16, 6, 22, ch.accent);
      rect(ctx, 76, 16, 6, 22, ch.accent);
      break;
    case 'bow':
      rect(ctx, 72, 0, 12, 8, '#ff9ecb');
      rect(ctx, 76, -4, 4, 16, '#ff9ecb');
      break;
  }
}

/**
 * Рисует портрет бойца для HUD (48x48)
 */
function drawFace(ctx, charConfig, state = 'idle') {
  ctx.imageSmoothingEnabled = false;
  const tempCanvas = document.createElement('canvas');
  tempCanvas.width = FRAME_SIZE;
  tempCanvas.height = FRAME_SIZE;
  const tempCtx = tempCanvas.getContext('2d');
  drawGoat(tempCtx, charConfig, state, 0, 1);
  ctx.drawImage(tempCanvas, 10, 2, 60, 60, 0, 0, 48, 48);
}

/**
 * Рисует тень под бойцом
 */
function drawShadow(ctx, x, y) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Рисует таверну: стена + пол
 */
function drawTavernBackground(ctx, canvasWidth, canvasHeight, arenaTopY) {
  const wallTop = 54;
  const wallHeight = arenaTopY - wallTop;
  const floorHeight = canvasHeight - arenaTopY;

  // Стена — процедурная кирпичная кладка
  ctx.fillStyle = '#3b2110';
  ctx.fillRect(0, wallTop, canvasWidth, wallHeight);
  ctx.fillStyle = '#291509';
  for (let y = wallTop + 20; y < arenaTopY; y += 34) {
    ctx.fillRect(0, y, canvasWidth, 5);
  }
  // Вертикальные швы
  for (let y = wallTop + 20; y < arenaTopY; y += 34) {
    const offset = (y % 68 < 34) ? 0 : 26;
    for (let x = offset; x < canvasWidth; x += 52) {
      ctx.fillRect(x, y, 3, 34);
    }
  }

  // Пол — процедурные доски
  ctx.fillStyle = '#593319';
  ctx.fillRect(0, arenaTopY, canvasWidth, floorHeight);
  ctx.fillStyle = '#422410';
  for (let y = arenaTopY; y < canvasHeight; y += 26) {
    ctx.fillRect(0, y, canvasWidth, 3);
    const off = (y % 52 < 26) ? 0 : 32;
    for (let x = off; x < canvasWidth; x += 64) {
      ctx.fillRect(x, y, 2, 26);
    }
  }
}

/**
 * Рисует кружку эля (pickup)
 */
function drawAleMug(ctx, x, y) {
  // Тень
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Кружка
  ctx.fillStyle = '#b5651d';
  ctx.fillRect(x - 8, y - 18, 16, 16);
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(x - 9, y - 22, 18, 5);
  // Пена
  ctx.fillStyle = '#fffde0';
  ctx.beginPath();
  ctx.arc(x - 4, y - 22, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 4, y - 22, 3, 0, Math.PI * 2);
  ctx.fill();
}

export { drawGoat, drawFace, drawShadow, drawTavernBackground, drawAleMug, FRAME_SIZE, GROUND_LINE };
