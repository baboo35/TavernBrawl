/**
 * renderer/rig-goat.js — Генерация текстур для rig-скелета бойца
 * 
 * Создаёт текстуры через Phaser.Graphics.generateTexture():
 * torso, head, arm, leg, shadow, prop-mug, prop-stick
 */

/**
 * Запекает примитивы в текстуры. Вызывается один раз в scene.create().
 */
function buildGoatTextures(scene) {
    if (scene.textures.exists('goat-torso')) return;

    var g = scene.make.graphics({ x: 0, y: 0, add: false });
    var bake = function(key, w, h, drawFn) {
        g.clear();
        drawFn(g);
        g.generateTexture(key, w, h);
    };

    // Тень на полу
    bake('goat-shadow', 68, 22, function(ctx) {
        ctx.fillStyle(0x000000, 0.22);
        ctx.fillEllipse(34, 11, 64, 18);
    });

    // Торс козлика (профиль)
    bake('goat-torso', 38, 50, function(ctx) {
        ctx.fillStyle(0xe6dccd, 1);
        ctx.fillRoundedRect(2, 2, 34, 46, 12);
        ctx.fillStyle(0x7c3f2c, 1);
        ctx.fillRoundedRect(4, 10, 30, 32, 8);
        ctx.fillStyle(0xe6dccd, 1);
        ctx.fillRect(14, 10, 10, 32);
    });

    // Голова с рогами и бородкой (профиль)
    bake('goat-head', 42, 38, function(ctx) {
        ctx.fillStyle(0x5c4738, 1);
        ctx.fillRoundedRect(7, 0, 6, 14, 3);
        ctx.fillRoundedRect(17, 1, 6, 14, 3);
        ctx.fillStyle(0xf5efe6, 1);
        ctx.fillRoundedRect(4, 11, 32, 20, 8);
        ctx.fillStyle(0xd8cbb8, 1);
        ctx.fillRoundedRect(1, 14, 8, 5, 2);
        ctx.fillStyle(0xc9bca9, 1);
        ctx.fillTriangle(26, 30, 34, 30, 30, 38);
        ctx.fillStyle(0x1f1f1f, 1);
        ctx.fillCircle(27, 19, 3);
    });

    // Рука с копытцем-кулаком (копыто в нижней части y: 24..33)
    bake('goat-arm', 14, 34, function(ctx) {
        ctx.fillStyle(0xe6dccd, 1);
        ctx.fillRoundedRect(1, 0, 12, 25, 6);
        ctx.fillStyle(0x3a2e28, 1);
        ctx.fillRoundedRect(1, 24, 12, 9, 3);
    });

    // Нога с копытом (копыто в нижней части y: 25..35)
    bake('goat-leg', 16, 36, function(ctx) {
        ctx.fillStyle(0xd6cab8, 1);
        ctx.fillRoundedRect(1, 0, 14, 26, 6);
        ctx.fillStyle(0x2d231e, 1);
        ctx.fillRoundedRect(1, 25, 14, 10, 3);
    });

    // Пивная кружка (origin в ручке)
    bake('prop-mug', 24, 24, function(ctx) {
        ctx.lineStyle(3, 0xb8b8b8, 1);
        ctx.strokeRect(2, 6, 7, 12);
        ctx.fillStyle(0xd98a2b, 1);
        ctx.fillRoundedRect(7, 5, 15, 18, 3);
        ctx.fillStyle(0xffffff, 1);
        ctx.fillRoundedRect(6, 1, 17, 6, 3);
    });

    // Деревянная палка / дубинка (origin в рукояти y: 0.88, кончик направлен в -Y)
    bake('prop-stick', 12, 54, function(ctx) {
        ctx.fillStyle(0x7c4d25, 1);
        ctx.fillRoundedRect(1, 0, 10, 54, 4);
        ctx.fillStyle(0x523116, 1);
        ctx.fillRect(2, 40, 8, 8);
    });

    g.destroy();
}

/**
 * Вычисляет мировой ориентированный прямоугольник (4 угла + AABB) для части спрайта
 * через getWorldTransformMatrix(), чтобы хитбокс точно сидел на копыте или оружии.
 */
function computeSpriteSubBox(sprite, localRect) {
    var m = sprite.getWorldTransformMatrix();
    var ox = sprite.displayOriginX;
    var oy = sprite.displayOriginY;

    var x0 = localRect.x - ox;
    var y0 = localRect.y - oy;
    var x1 = x0 + localRect.w;
    var y1 = y0 + localRect.h;

    var corners = [
        m.transformPoint(x0, y0),
        m.transformPoint(x1, y0),
        m.transformPoint(x1, y1),
        m.transformPoint(x0, y1)
    ];

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (var i = 0; i < corners.length; i++) {
        var c = corners[i];
        if (c.x < minX) minX = c.x;
        if (c.y < minY) minY = c.y;
        if (c.x > maxX) maxX = c.x;
        if (c.y > maxY) maxY = c.y;
    }

    return {
        corners: corners,
        aabb: { x: minX, y: minY, w: maxX - minX, h: maxY - minY }
    };
}

/**
 * Проверка пересечения двух выпуклых четырёхугольников (SAT)
 */
function polygonsOverlap(polyA, polyB) {
    var polys = [polyA, polyB];
    for (var i = 0; i < polys.length; i++) {
        var poly = polys[i];
        for (var j = 0; j < poly.length; j++) {
            var p1 = poly[j];
            var p2 = poly[(j + 1) % poly.length];
            var nx = -(p2.y - p1.y);
            var ny = p2.x - p1.x;

            var minA = Infinity, maxA = -Infinity;
            for (var k = 0; k < polyA.length; k++) {
                var proj = nx * polyA[k].x + ny * polyA[k].y;
                if (proj < minA) minA = proj;
                if (proj > maxA) maxA = proj;
            }

            var minB = Infinity, maxB = -Infinity;
            for (var k = 0; k < polyB.length; k++) {
                var proj = nx * polyB[k].x + ny * polyB[k].y;
                if (proj < minB) minB = proj;
                if (proj > maxB) maxB = proj;
            }

            if (maxA < minB || maxB < minA) {
                return false;
            }
        }
    }
    return true;
}

function rectToPolygon(r) {
    return [
        { x: r.x, y: r.y },
        { x: r.x + r.w, y: r.y },
        { x: r.x + r.w, y: r.y + r.h },
        { x: r.x, y: r.y + r.h }
    ];
}

function stepTowards(current, target, maxDelta) {
    if (Math.abs(target - current) <= maxDelta) return target;
    return current + Math.sign(target - current) * maxDelta;
}
