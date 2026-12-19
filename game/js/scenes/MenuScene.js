/**
 * scenes/MenuScene.js — Выбор бойца (карточки + кнопка "Начать бой")
 * Запускается из PreloadScene с данными бойцов.
 */

class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create(data) {
    console.log('MenuScene.create() with', (data && data.fighters ? data.fighters.length : 0), 'fighters');
    this.fighters = data.fighters || [];
    this.selectedIdx = 0;

    // Скрываем overlay-экраны HTML
    document.getElementById('loader').classList.add('hidden');
    document.getElementById('menu').classList.add('hidden');
    document.getElementById('select').classList.remove('hidden');
    document.getElementById('result').classList.add('hidden');

    // Создаём карточки бойцов
    this.createCards();

    // Обработчики кнопок HTML
    document.getElementById('btn-fight').onclick = this.onStartFight.bind(this);
    document.getElementById('btn-back').onclick = this.onBack.bind(this);

    // Обновляем переводы
    applyLang();
  }

  createCards() {
    var cardsContainer = document.getElementById('cards');
    cardsContainer.innerHTML = '';

    for (var i = 0; i < this.fighters.length; i++) {
      var cfg = this.fighters[i];
      var self = this;

      var card = document.createElement('div');
      card.className = 'card' + (i === this.selectedIdx ? ' sel' : '');
      card.onclick = function(idx) {
        return function() {
          self.selectedIdx = idx;
          self.selectedFighterId = cfg.id;
          var allCards = cardsContainer.querySelectorAll('.card');
          for (var j = 0; j < allCards.length; j++) {
            allCards[j].classList.toggle('sel', j === idx);
          }
        };
      }(i);

      // Canvas для портрета (64x64 из 128x128)
      var pCanvas = document.createElement('canvas');
      pCanvas.width = 64;
      pCanvas.height = 64;
      var tempC = document.createElement('canvas');
      tempC.width = 128; tempC.height = 128;
      drawGoat(tempC.getContext('2d'), cfg, 'idle', 0, 1);
      pCanvas.getContext('2d').drawImage(tempC, 0, 0, 128, 128, 0, 0, 64, 64);

      card.appendChild(pCanvas);

      var nameEl = document.createElement('div');
      nameEl.className = 'cname';
      nameEl.textContent = t('name_' + cfg.id);

      var roleEl = document.createElement('div');
      roleEl.className = 'crole';
      roleEl.textContent = t(cfg.roleKey || cfg.role);

      card.appendChild(nameEl);
      card.appendChild(roleEl);
      cardsContainer.appendChild(card);
    }
  }

  onStartFight() {
    // Запускаем GameScene с данными
    this.scene.start('GameScene', {
      fighterId: this.selectedFighterId || this.fighters[0].id,
      fighters: this.fighters
    });
    this.scene.stop();
  }

  onBack() {
    // Возвращаемся к загрузке
    this.scene.launch('PreloadScene');
    this.scene.stop();
  }
}
