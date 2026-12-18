/**
 * Klavye, fare, tekerlek ve Pointer Lock giriş yöneticisi.
 * Pointer Lock aktif olmadığında bile sürükleyerek kamera döndürme desteği sunar.
 */
export class InputManager {
  constructor(domElement, eventBus) {
    this.domElement = domElement;
    this.eventBus = eventBus;

    this.keys = new Set();
    this.justPressed = new Set();
    this.mouseButtons = new Set();

    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    this.wheelDelta = 0;

    this.isPointerLocked = false;
    this.isDragging = false;
    this._lastDragX = 0;
    this._lastDragY = 0;
    this._gameplayEnabled = false;

    this._onKeyDown = this._handleKeyDown.bind(this);
    this._onKeyUp = this._handleKeyUp.bind(this);
    this._onMouseMove = this._handleMouseMove.bind(this);
    this._onMouseDown = this._handleMouseDown.bind(this);
    this._onMouseUp = this._handleMouseUp.bind(this);
    this._onWheel = this._handleWheel.bind(this);
    this._onPointerLockChange = this._handlePointerLockChange.bind(this);
    this._onPointerLockError = this._handlePointerLockError.bind(this);
    this._onBlur = this._handleBlur.bind(this);
    this._onContextMenu = (e) => e.preventDefault();

    this._bindEvents();
  }

  _bindEvents() {
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('pointerlockchange', this._onPointerLockChange);
    document.addEventListener('pointerlockerror', this._onPointerLockError);

    this.domElement.addEventListener('mousedown', this._onMouseDown);
    this.domElement.addEventListener('wheel', this._onWheel, { passive: true });
    this.domElement.addEventListener('contextmenu', this._onContextMenu);
  }

  setGameplayEnabled(enabled) {
    this._gameplayEnabled = enabled;
    if (!enabled) {
      this.isDragging = false;
      this.keys.clear();
      this.justPressed.clear();
      this.mouseButtons.clear();
    }
  }

  requestPointerLock() {
    if (!this.domElement || typeof this.domElement.requestPointerLock !== 'function') {
      return;
    }
    try {
      const promise = this.domElement.requestPointerLock();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(() => {
          // Pointer Lock reddedilirse veya tarayıcı izin vermezse sürükleme modu devrede kalır
        });
      }
    } catch {
      // Bazı tarayıcı/iframe ortamlarında sessizce yakala
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement === this.domElement && document.exitPointerLock) {
      document.exitPointerLock();
    }
  }

  _handleKeyDown(e) {
    if (!this.keys.has(e.code)) {
      this.justPressed.add(e.code);
      this.eventBus?.emit('input:keyPressed', e.code);
    }
    this.keys.add(e.code);

    if (this._gameplayEnabled && e.code === 'Space') {
      e.preventDefault();
    }
  }

  _handleKeyUp(e) {
    this.keys.delete(e.code);
  }

  _handleMouseDown(e) {
    if (!this._gameplayEnabled) return;

    if (!this.mouseButtons.has(e.button)) {
      this.justPressed.add(`Mouse${e.button}`);
    }
    this.mouseButtons.add(e.button);

    if (e.button === 0 || e.button === 2) {
      if (!this.isPointerLocked) {
        this.isDragging = true;
        this._lastDragX = e.clientX;
        this._lastDragY = e.clientY;
        if (e.button === 0) {
          this.requestPointerLock();
        }
      }
    }
  }

  _handleMouseUp(e) {
    this.mouseButtons.delete(e.button);
    this.isDragging = false;
  }

  _handleMouseMove(e) {
    if (!this._gameplayEnabled) return;

    if (this.isPointerLocked) {
      this.mouseDeltaX += e.movementX || 0;
      this.mouseDeltaY += e.movementY || 0;
    } else if (this.isDragging) {
      const dx = e.clientX - this._lastDragX;
      const dy = e.clientY - this._lastDragY;
      this._lastDragX = e.clientX;
      this._lastDragY = e.clientY;
      this.mouseDeltaX += dx;
      this.mouseDeltaY += dy;
    }
  }

  _handleWheel(e) {
    if (!this._gameplayEnabled) return;
    this.wheelDelta += Math.sign(e.deltaY);
  }

  _handlePointerLockChange() {
    const wasLocked = this.isPointerLocked;
    this.isPointerLocked = document.pointerLockElement === this.domElement;
    this.eventBus?.emit('input:pointerLockChanged', {
      locked: this.isPointerLocked,
      wasLocked
    });
  }

  _handlePointerLockError() {
    this.isPointerLocked = false;
  }

  _handleBlur() {
    this.keys.clear();
    this.justPressed.clear();
    this.mouseButtons.clear();
    this.isDragging = false;
  }

  isDown(code) {
    return this.keys.has(code);
  }

  isMouseDown(button) {
    return this.mouseButtons.has(button);
  }

  consumeJustPressed(code) {
    if (this.justPressed.has(code)) {
      this.justPressed.delete(code);
      return true;
    }
    return false;
  }

  consumeLookDelta() {
    const dx = this.mouseDeltaX;
    const dy = this.mouseDeltaY;
    this.mouseDeltaX = 0;
    this.mouseDeltaY = 0;
    return { dx, dy };
  }

  consumeWheelDelta() {
    const d = this.wheelDelta;
    this.wheelDelta = 0;
    return d;
  }

  endFrame() {
    this.justPressed.clear();
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('pointerlockchange', this._onPointerLockChange);
    document.removeEventListener('pointerlockerror', this._onPointerLockError);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    this.domElement.removeEventListener('wheel', this._onWheel);
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
  }
}
