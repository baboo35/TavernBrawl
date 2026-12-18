/**
 * Input.js — Управление: клавиатура + тач
 */

class InputManager {
  constructor() {
    this.keys = {};
    this.justPressed = {};
    this.touchActive = {};
    this.setupKeyboard();
  }

  setupKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (!this.keys[e.code]) {
        this.justPressed[e.code] = true;
      }
      this.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });
  }

  setupTouchButtons(container) {
    if (!container) return;
    const buttons = container.querySelectorAll('[data-key]');
    for (const btn of buttons) {
      const code = btn.dataset.key;
      btn.addEventListener('touchstart', (e) => {
        e.preventDefault();
        if (!this.keys[code]) this.justPressed[code] = true;
        this.keys[code] = true;
        btn.classList.add('pressed');
      }, { passive: false });

      btn.addEventListener('touchend', (e) => {
        e.preventDefault();
        this.keys[code] = false;
        btn.classList.remove('pressed');
      }, { passive: false });

      btn.addEventListener('touchcancel', (e) => {
        this.keys[code] = false;
        btn.classList.remove('pressed');
      }, { passive: false });
    }
  }

  /**
   * Создаёт круговой стик
   */
  setupJoystick(zoneEl, knobEl) {
    if (!zoneEl || !knobEl) return null;

    let active = false;
    let touchId = null;
    const maxDist = 48;

    zoneEl.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (active) return;
      const touch = e.changedTouches[0];
      touchId = touch.identifier;
      active = true;
      zoneEl.classList.add('active');
    }, { passive: false });

    zoneEl.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!active) return;
      for (const touch of e.changedTouches) {
        if (touch.identifier === touchId) {
          const rect = zoneEl.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          let dx = touch.clientX - cx;
          let dy = touch.clientY - cy;
          const dist = Math.hypot(dx, dy);
          if (dist > maxDist) {
            dx = (dx / dist) * maxDist;
            dy = (dy / dist) * maxDist;
          }
          knobEl.style.transform = `translate(${dx}px, ${dy}px)`;
          // Нормализованный вектор (-1..1)
          this.joystick = { x: dx / maxDist, y: dy / maxDist };
        }
      }
    }, { passive: false });

    const endTouch = (e) => {
      for (const touch of e.changedTouches) {
        if (touch.identifier === touchId) {
          active = false;
          touchId = null;
          zoneEl.classList.remove('active');
          knobEl.style.transform = 'translate(0, 0)';
          this.joystick = { x: 0, y: 0 };
        }
      }
    };
    zoneEl.addEventListener('touchend', endTouch, { passive: false });
    zoneEl.addEventListener('touchcancel', endTouch, { passive: false });
  }

  clearJustPressed() {
    for (const k in this.justPressed) {
      delete this.justPressed[k];
    }
  }

  getState() {
    return {
      keys: { ...this.keys },
      justPressed: { ...this.justPressed },
      joystick: this.joystick || { x: 0, y: 0 }
    };
  }
}

export { InputManager };
