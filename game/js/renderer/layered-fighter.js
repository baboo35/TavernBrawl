/**
 * renderer/layered-fighter.js — Слоистая отрисовка бойца
 * 
 * Каждый слой (тело, конечности, оружие, FX) рисуется в отдельный canvas
 * и превращается в текстуру Phaser. Слои собираются в Container.
 */

var FRAME_SIZE = 128;
var GROUND_LINE = 118;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

function shade(hex, amt) {
  var n = parseInt(hex.slice(1), 16);
  var r = clamp(((n >> 16) + amt) & 255, 0, 255);
  var g = clamp(((n >> 8) & 255) + amt, 0, 255);
  var b = clamp((n & 255) + amt, 0, 255);
  return 'rgb(' + r + ',' + g + ',' + b + ')';
}

function rect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

// ==================== СЛОЙ: Тело и голова ====================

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

function drawGoatBody(ctx, charConfig, state, animT, dir) {
  animT = animT || 0;
  dir = dir || 1;
  var ch = charConfig;
  var colors = ch.colors || {
    fur: '#e6d7b8', fur2: '#d4c19a', dark: '#241708',
    pants: '#4a3423', hoof: '#2e2013', horn: '#f1e3c2', eye: '#140d06'
  };
  var A = ch.accent;
  var bx = 64;
  var bob = (state === 'walk') ? 2 : (state === 'jump') ? -4 : 0;
  var hy = 24 + bob;
  var hx = bx - 14;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

  // Торс
  rect(ctx, bx - 16, 54 + bob, 32, 42, A);
  rect(ctx, bx - 16, 84 + bob, 32, 12, shade(A, -35));
  rect(ctx, bx - 16, 76 + bob, 32, 5, colors.dark);
  rect(ctx, bx - 3, 76 + bob, 6, 5, '#c9a86a');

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

  ctx.restore();
}

// ==================== СЛОЙ: Конечности ====================

function drawGoatLimbs(ctx, charConfig, state, animT, dir) {
  animT = animT || 0;
  dir = dir || 1;
  var ch = charConfig;
  var colors = ch.colors || {
    fur: '#e6d7b8', fur2: '#d4c19a', dark: '#241708',
    pants: '#4a3423', hoof: '#2e2013', horn: '#f1e3c2', eye: '#140d06'
  };
  var A = ch.accent;
  var bx = 64;
  var bob = (state === 'walk') ? 2 : (state === 'jump') ? -4 : 0;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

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
    var step = (Math.floor(animT / 6) % 2 === 0) ? 3 : -3;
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

  ctx.restore();
}

// ==================== СЛОЙ: Оружие ====================

function drawClub(ctx, dir) {
  dir = dir || 1;
  var bx = 64;
  var rightHandX = bx + 14;
  var rightHandY = 66;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

  // Палка — вытянутый прямоугольник, держится в правой руке
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(rightHandX - 2, rightHandY - 20, 4, 30);
  // Утолщение на конце
  ctx.fillStyle = '#5a3818';
  ctx.fillRect(rightHandX - 3, rightHandY - 22, 6, 5);

  ctx.restore();
}

function drawMug(ctx, dir) {
  dir = dir || 1;
  var bx = 64;
  var rightHandX = bx + 14;
  var rightHandY = 66;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

  // Кружка
  ctx.fillStyle = '#b5651d';
  ctx.fillRect(rightHandX - 6, rightHandY - 10, 12, 12);
  // Пена
  ctx.fillStyle = '#fff8e7';
  ctx.fillRect(rightHandX - 7, rightHandY - 13, 14, 4);
  // Ручка
  ctx.strokeStyle = '#b5651d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(rightHandX + 7, rightHandY - 4, 4, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  ctx.restore();
}

// ==================== СЛОЙ: FX ====================

function drawFX(ctx, charConfig, state, animT, dir) {
  dir = dir || 1;
  var ch = charConfig;
  var bx = 64;
  var bob = (state === 'walk') ? 2 : (state === 'jump') ? -4 : 0;
  var hy = 24 + bob;

  ctx.save();
  ctx.translate(FRAME_SIZE / 2, FRAME_SIZE / 2);
  ctx.scale(dir, 1);
  ctx.translate(-FRAME_SIZE / 2, -FRAME_SIZE / 2);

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

// ==================== СЛОЙ: Тень ====================

function drawShadow(ctx, x, y) {
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x, y, 22, 7, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ==================== Утилиты ====================

function createLayerCanvas(drawFn, charConfig, state, animT, dir) {
  var c = document.createElement('canvas');
  c.width = FRAME_SIZE;
  c.height = FRAME_SIZE;
  drawFn(c.getContext('2d'), charConfig, state, animT || 0, dir || 1);
  return c;
}
