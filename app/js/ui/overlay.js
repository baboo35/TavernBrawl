/**
 * Overlay.js — Управление экранами (loader, select, gameover)
 */

class OverlayManager {
  constructor() {
    this.screens = {
      loader: document.getElementById('loader-screen'),
      select: document.getElementById('select-screen'),
      gameover: document.getElementById('gameover-screen')
    };
    this.progressEl = document.getElementById('loader-progress');
    this.detailEl = document.getElementById('loader-detail');
    this.enterBtn = document.getElementById('enter-game-btn');
    this.retryBtn = document.getElementById('retry-load-btn');
    this.startBtn = document.getElementById('start-btn');
    this.restartBtn = document.getElementById('restart-btn');
    this.rosterGrid = document.getElementById('roster-grid');
    this.gameoverTitle = document.getElementById('gameover-title');
    this.gameoverStats = document.getElementById('gameover-stats');
  }

  showScreen(name) {
    for (const [key, el] of Object.entries(this.screens)) {
      if (el) el.classList.toggle('hidden', key !== name);
    }
  }

  hideAll() {
    for (const el of Object.values(this.screens)) {
      if (el) el.classList.add('hidden');
    }
  }

  updateLoader(progress, detail, total, done, ok) {
    if (this.progressEl) {
      this.progressEl.style.width = `${Math.min(100, Math.round((done / total) * 100))}%`;
    }
    if (this.detailEl) {
      this.detailEl.textContent = detail;
    }
  }

  enablePlayBtn(onClick) {
    if (this.enterBtn) {
      this.enterBtn.disabled = false;
      this.enterBtn.onclick = onClick;
    }
  }

  showRetryBtn(onClick) {
    if (this.retryBtn) {
      this.retryBtn.classList.remove('hidden');
      this.retryBtn.onclick = onClick;
    }
  }

  setupStartBtn(onClick) {
    if (this.startBtn) {
      this.startBtn.onclick = onClick;
    }
  }

  setupRestartBtn(onClick) {
    if (this.restartBtn) {
      this.restartBtn.onclick = onClick;
    }
  }

  renderRoster(fighters, selectedId, onSelect) {
    if (!this.rosterGrid) return;
    this.rosterGrid.innerHTML = '';

    for (const f of fighters) {
      const card = document.createElement('div');
      card.className = 'fighter-card' + (f.id === selectedId ? ' selected' : '');
      card.onclick = () => onSelect(f.id);

      const pBox = document.createElement('div');
      pBox.className = 'portrait-box';
      const pCanvas = document.createElement('canvas');
      pCanvas.width = 64;
      pCanvas.height = 64;
      const pCtx = pCanvas.getContext('2d');
      pCtx.imageSmoothingEnabled = false;

      // Рисуем процедурный портрет
      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = 128;
      tempCanvas.height = 128;
      const tempCtx = tempCanvas.getContext('2d');
      tempCtx.imageSmoothingEnabled = false;
      // Здесь будет вызов drawGoat из renderer
      pBox.appendChild(pCanvas);

      const nameEl = document.createElement('div');
      nameEl.className = 'fighter-name';
      nameEl.textContent = f.name;

      const roleEl = document.createElement('div');
      roleEl.className = 'fighter-role';
      roleEl.textContent = f.role;

      card.appendChild(pBox);
      card.appendChild(nameEl);
      card.appendChild(roleEl);
      this.rosterGrid.appendChild(card);
    }
  }

  renderGameOver(result, i18n) {
    if (!this.gameoverTitle || !this.gameoverStats) return;
    if (result.win) {
      this.gameoverTitle.textContent = i18n.t('result_win');
      this.gameoverStats.textContent = `${i18n.t('result_winner', { name: result.winnerName })} — ${i18n.t('result_kos', { n: result.ko })}`;
    } else {
      this.gameoverTitle.textContent = i18n.t('result_lose');
      this.gameoverStats.textContent = `${i18n.t('result_kos', { n: result.ko })} • ${i18n.t('result_score', { n: result.score })}`;
    }
  }
}

export { OverlayManager };
