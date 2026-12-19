# План миграции TavernBrawl на Phaser 4.3.0

## Цели
- Перенести всю логику из `./app/` в `./game/` с Phaser 4
- Сохранить процедурную графику (Canvas 2D drawGoat и т.д.) — внешние ассеты не нужны
- Сохранить JSON-конфиги бойцов из `app/assets/chars/`
- Сохранить Web Audio API чиптюн-музыку и SFX
- Сохранить i18n (by/ru/en)
- Использовать Phaser-скиллы: scenes, loading-assets, sprites-and-images, animations, particles, cameras, input-keyboard-mouse-touch, audio-and-sound

## Архитектура `./game/`

```
game/
├── index.html              ← Точка входа, <canvas id="game">, CSS overlays
├── main.js                 ← new Phaser.Game({ scene: [...] })
├── js/
│   ├── scenes/
│   │   ├── PreloadScene.js ← прогресс-бар, загрузка JSON бойцов + переводов
│   │   ├── MenuScene.js    ← главное меню + выбор бойца (карточки)
│   │   ├── GameScene.js    ← бой: Fighter update, коллизии, снаряды, HUD
│   │   ├── ResultScene.js  ← экран победы/поражения
│   │   └── DemoScene.js    ← фоновая NPC-драться на экране выбора
│   ├── entities/
│   │   └── Fighter.js      ← перенесён из app/js/entities/fighter.js (без изменений логики)
│   ├── renderer/
│   │   ├── goat.js         ← drawGoat, drawFace, drawShadow → Phaser Graphics/CanvasTexture
│   │   ├── tavern.js       ← drawTavernBackground → TileSprite или Graphics
│   │   └── ale.js          ← drawAleMug
│   ├── sound/
│   │   ├── MusicPlayer.js  ← перенесён из app/js/sound/music.js
│   │   └── SFXPlayer.js    ← перенесён из app/js/sound/sfx.js
│   ├── i18n/
│   │   └── translations.js ← перенесён из app/js/i18n.js
│   └── input/
│       └── InputAdapter.js ← обёртка над Phaser.Input над клавиатурой + тач-стик
├── assets/
│   ├── chars/              ← *.json (перенесены из app/assets/chars/)
│   └── lang/               ← by.json, ru.json, en.json (перенесены из app/assets/lang/)
└── styles/
    ├── main.css            ← все стили из comp.html (overlay, cards, HUD, mobile controls)
    └── game.css            ← Phaser canvas стили
```

## Фазы реализации

### Фаза 0: Скелет (index.html + GameScene-заглушка)
- Создать `game/index.html` с `<canvas id="game">` и Phaser из CDN или local
- Подключить Phaser 4.3.0 через `<script src="node_modules/phaser/dist/phaser.min.js">`
- Создать `game/main.js` — инициализация Phaser.Game с одной GameScene
- Проверить что Phaser рендерит canvas на весь экран
- CSS: canvas 800x450, центрирование, pixelated

### Фаза 1: PreloadScene + JSON бойцов
- Создать `js/scenes/PreloadScene.js`
- Загрузить 6 JSON-файлов бойцов через `this.load.json()`
- Загрузить 3 JSON-файла переводов
- Показать прогресс-бар (this.add.graphics)
- По завершении — переход в MenuScene с данными бойцов через `this.scene.launch('Menu', fighters)`

### Фаза 2: MenuScene — карточки бойцов
- Перенести CSS из comp.html: overlay, карточки, кнопки
- Отрисовать карточки бойцов через Phaser:
  - Каждая карточка = Container с Graphics (процедурный портрет козла) + Text (имя, роль)
  - Процедурный портрет: создать CanvasTexture из drawGoat() → this.textures.addCanvas()
  - Выделение выбранного бойца (border color, background)
- Кнопка "Начать бой" → GameScene
- Кнопка "Назад" (если нужно)
- Переключение языка → обновить все Text объекты

### Фаза 3: GameScene — бой (ядро)
- Перенести Fighter.js без изменений логики
- Fighter как кастомный класс extends Phaser.GameObjects.Container:
  - Внутри: Graphics для тела козла, Graphics для HP/MP баров, Text для имени
  - Каждый кадр в preUpdate: очистить Graphics → вызвать drawGoat через renderTexture или canvas
  - Или: создать 9 CanvasTexture (по одной на state) в конструкторе Fighter
- Реализовать игровой цикл:
  - Fighter.update() — вызывается в scene.update()
  - Снаряды (projectiles) — Sprite с tint
  - Подбираемые предметы (ale mugs) — Sprite
  - Частицы — Phaser.Particles через this.add.particles()
- Коллизии: AABB вручную (как в оригинале) или Arcade Physics
- HUD: overlay через второй слой (Layer) или Phaser Graphics на экране

### Фаза 4: Renderer — процедурная графика в Phaser
- **Подход A (CanvasTexture)**: в конструкторе Fighter создать 9 CanvasTexture (по state). Каждый кадр — обновлять текстуру через renderTexture или перерисовывать canvas.
- **Подход B (Phaser Graphics)**: рисовать козла напрямую через Graphics API Phaser. Сложнее, но нативнее.
- **Рекомендация**: Подход A — быстрее, меньше переделок. drawGoat рисует на offscreen canvas → textures.addCanvas() → sprite.setTexture().

### Фаза 5: DemoScene — фоновая NPC-драться
- Запустить как launch() поверх MenuScene
- Те же Fighter классы, упрощённая AI
- Рендер на отдельном canvas или через Layer с z-index

### Фаза 6: ResultScene — экран результатов
- Показать победителя, KO, score
- Кнопки: rematch, change fighter, menu

### Фаза 7: Звук + музыка
- MusicPlayer.js → использовать Phaser.Sound (this.sound.add, this.sound.play)
- Чиптюн-генерация: через Web Audio API напрямую (Phaser.Sound не генерирует звук)
- SFX: через this.sound.play() с Web Audio OscillatorNode
- Autoplay unlock: Phaser.Sound.Events.UNLOCKED

### Фаза 8: Input — клавиатура + мобильное управление
- Клавиатура: this.input.keyboard.addKey() для WASD/стрелок
- Тач-стик: Phaser.Input events + кастомный рендер стика через Graphics
- Кнопки действий: setInteractive() + pointer events
- Мобильный оверлей: HTML overlay поверх Phaser canvas (как в comp.html)

### Фаза 9: Полировка
- Camera shake при ударах (cameras.main.shake)
- Частицы при попаданиях (particles.explode)
- Fade transitions между сценами
- Адаптивный размер (this.scale.on(Phaser.Scale.Events.RESIZE))
- Тестирование на мобильных

## Ключевые решения

### 1. Процедурная графика
Рисовать козла на offscreen `<canvas>` → конвертировать в Phaser CanvasTexture → использовать как текстуру для Sprite.
```js
// В конструкторе Fighter
createFrames() {
  const states = ['idle','walk','jump','punch','kick','block','magic','hurt','down'];
  this.frames = states.map(state => {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    drawGoat(c.getContext('2d'), this.charConfig, state, 0, 1);
    return this.textures.addCanvas(this.key, c);
  });
}
// В preUpdate
const frameIdx = this.getFrameIndex();
this.sprite.setTexture(this.frames[frameIdx]);
```

### 2. Сцена боя
Одна GameScene = весь бой. HUD рисуется через Layer поверх игрового мира.
```js
create() {
  this.worldLayer = this.add.layer();  // бойцы, снаряды, предметы
  this.hudLayer = this.add.layer();    // HP/MP бары, счёт
  this.hudLayer.setDepth(100);
}
```

### 3. Camera shake
```js
this.cameras.main.shake(100, 0.03);  // при попадании
```

### 4. Частицы
```js
this.hitParticles = this.add.particles(0, 0, 'spark', {
  speed: { min: 50, max: 200 },
  lifespan: 400,
  scale: { start: 0.6, end: 0 },
  emitting: false,
  blendMode: 'ADD'
});
// При попадании:
this.hitParticles.explode(12, hitX, hitY);
```

### 5. Переходы между сценами
```js
// Menu → Game
this.scene.launch('Game', { fighterId, fighters });
this.scene.stop('Menu');  // или sleep
```

## Что НЕ переносим
- Старый `app.html` — он заменяется `game/index.html`
- Старый `main.js` с ручным gameLoop — заменяется на Phaser Scene lifecycle
- Ручной RAF loop — заменяется на Phaser's built-in update

## Что переносим без изменений
- `Fighter.js` логика (AI, combat, physics)
- JSON конфиги бойцов
- Переводы (by/ru/en)
- Чиптюн-генерация музыки (Web Audio API напрямую)

## Зависимости
- `js/lib/phaser.min.js` — Phaser 4.3.0 UMD (1.5Мб, `Phaser` глобально)
- Подключается через `<script>` в `index.html`
- Весь наш код — обычные `<script>` теги (не ESM, без import/export)

## Зависимости от скиллов
- **loading-assets**: this.load.json для бойцов и переводов
- **sprites-and-images**: CanvasTexture, custom Sprite class, scene.add.existing
- **animations**: idle/walk cycle через анимации (или manual frame swap)
- **particles**: эффекты ударов, подбор предметов
- **cameras**: shake при попаданиях
- **input-keyboard-mouse-touch**: WASD, тач-стик, кнопки действий
- **audio-and-sound**: SFX через Web Audio API, unlock на мобильных
