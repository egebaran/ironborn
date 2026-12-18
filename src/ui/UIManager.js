import { getXpRequiredForLevel, STARTER_CLASSES, STARTER_CLASS_LIST } from '../data/classes.js';
import { computeEquipmentTotals, EQUIPMENT_SLOTS, FORGE_LEVEL_COSTS, FORGE_PROGRESSION, getItemById } from '../data/items.js';
import { GRAPHICS_PRESETS } from '../data/settings.js';
import { REGIONS } from '../data/worldConfig.js';
import { Minimap } from './Minimap.js';

/**
 * Tüm menüler, karakter seçimi, HUD, karakter/envanter ekranları ve ayar modallarını yönetir.
 * Hiçbir sahte veya işlevsiz buton barındırmaz.
 */
export class UIManager {
  constructor(rootEl, audioManager) {
    this.root = rootEl;
    this.audio = audioManager;
    this.selectedClassId = 'warrior';
    this.callbacks = {};
    this._regionBannerTimer = null;

    this._renderSkeleton();
    this.minimap = new Minimap(this.els.minimapCanvas);
  }

  bindCallbacks(callbacks) {
    this.callbacks = callbacks;
  }

  _renderSkeleton() {
    this.root.innerHTML = `
      <!-- ANA MENÜ -->
      <div id="screen-menu" class="screen-overlay main-menu">
        <div class="menu-column">
          <div class="brand-crest">
            <div class="brand-eyebrow">Orta Çağ Açık Dünya Aksiyon RPG</div>
            <h1 class="brand-title">IRONBORN</h1>
            <p class="brand-subtitle">
              Külova Köyü'nden Eski Kale burçlarına uzanan karanlık diyarda kendi yazgını demirle döv.
            </p>
          </div>

          <div id="menu-save-summary" class="save-summary hidden"></div>

          <div class="menu-actions">
            <button id="btn-continue" class="btn btn-primary" type="button">
              <span>Oyuna Devam Et</span><span>→</span>
            </button>
            <button id="btn-new-game" class="btn" type="button">
              <span>Yeni Oyun</span><span>⚔</span>
            </button>
            <button id="btn-multiplayer" class="btn" type="button">
              <span>Çok Oyunculu</span><span>♟</span>
            </button>
            <button id="btn-menu-settings" class="btn" type="button">
              <span>Ayarlar</span><span>⚙</span>
            </button>
          </div>

          <div class="stage-badge">
            Külova Köyü · Demirci, çiftlik ve atlı yolculuk güncellemesi
          </div>
        </div>
      </div>

      <!-- ÇEVRİMİÇİ ODA -->
      <div id="modal-multiplayer" class="modal-backdrop hidden">
        <section class="medieval-panel modal-card multiplayer-card" aria-labelledby="multiplayer-title">
          <div class="modal-header">
            <h3 id="multiplayer-title">ARKADAŞLARLA OYNA</h3>
            <button id="btn-multiplayer-close" class="btn btn-sm" type="button" aria-label="Kapat">✕</button>
          </div>
          <p id="multiplayer-status" class="multiplayer-status">Sunucuya bağlanılıyor…</p>
          <label class="multiplayer-field">Oyuncu adı
            <input id="multiplayer-name" maxlength="18" autocomplete="nickname" value="Gezgin" />
          </label>
          <div class="multiplayer-actions">
            <button id="btn-room-create" class="btn btn-primary" type="button">Oda Oluştur</button>
            <div class="multiplayer-join">
              <input id="multiplayer-code" maxlength="6" placeholder="ODA KODU" aria-label="Oda kodu" />
              <button id="btn-room-join" class="btn" type="button">Katıl</button>
            </div>
          </div>
          <section id="multiplayer-room" class="multiplayer-room hidden">
            <div class="room-code-card"><span>ARKADAŞLARINA BU KODU VER</span><strong id="multiplayer-room-code">------</strong></div>
            <h4>OYUNCULAR</h4>
            <ul id="multiplayer-player-list" class="multiplayer-player-list"></ul>
            <button id="btn-room-start" class="btn btn-primary" type="button">Oyunu Başlat</button>
            <button id="btn-room-leave" class="btn" type="button">Odadan Ayrıl</button>
          </section>
        </section>
      </div>

      <!-- KARAKTER SEÇİM EKRANI -->
      <div id="screen-char-select" class="screen-overlay char-select hidden">
        <div class="medieval-panel char-select-panel">
          <div class="section-header">
            <h2>KARAKTERİNİ SEÇ</h2>
            <p>Başlangıç sınıfın görünümünü, ekipmanını ve ilk özelliklerini belirler.</p>
          </div>

          <div id="class-cards" class="class-cards"></div>

          <div class="char-select-footer">
            <button id="btn-char-back" class="btn" type="button">Geri</button>
            <button id="btn-start-adventure" class="btn btn-primary" type="button">
              Maceraya Başla
            </button>
          </div>
        </div>
      </div>

      <!-- OYUN İÇİ HUD -->
      <div id="hud-layer" class="hud-layer hidden">
        <div class="hud-top-left">
          <div class="hud-identity">
            <div class="level-badge">
              <span id="hud-level">Sv. 1</span>
              <span>·</span>
              <span id="hud-class">SAVAŞÇI</span>
            </div>
            <div id="hud-region" class="zone-label">Külova Köyü</div>
          </div>

          <div class="bar-block">
            <div class="bar-meta">
              <span>CAN (HP)</span>
              <span id="hud-hp-text">150 / 150</span>
            </div>
            <div class="bar-track">
              <div id="hud-hp-fill" class="bar-fill-hp" style="width: 100%"></div>
            </div>
          </div>

          <div class="bar-block">
            <div class="bar-meta">
              <span>TECRÜBE (XP)</span>
              <span id="hud-xp-text">0 / 100 XP</span>
            </div>
            <div class="bar-track xp-track">
              <div id="hud-xp-fill" class="bar-fill-xp" style="width: 0%"></div>
            </div>
          </div>
        </div>

        <div class="hud-top-right">
          <div class="gold-pill">
            <span>◈</span>
            <span id="hud-gold">100</span>
            <span>Altın</span>
          </div>
          <div class="minimap-frame">
            <canvas id="hud-minimap" class="minimap-canvas"></canvas>
            <div class="minimap-time">
              <span id="hud-time-label">Alacakaranlık</span>
              <span id="hud-time-clock">15:50</span>
            </div>
          </div>
        </div>

        <div id="hud-pointer-hint" class="pointer-lock-hint hidden">
          Fare kontrolünü kilitlemek için ekrana tıkla (veya basılı tutup çevir)
        </div>

        <div class="crosshair"></div>

        <div id="hud-region-banner" class="region-banner">
          <div id="region-banner-sub" class="region-banner-sub">BÖLGE KEŞFEDİLDİ</div>
          <div id="region-banner-title" class="region-banner-title">KÜLOVA KÖYÜ</div>
        </div>

        <div id="hud-combat-target" class="combat-target hidden">
          <div id="hud-combat-name" class="combat-target-name"></div>
          <div class="bar-track"><div id="hud-combat-hp-fill" class="bar-fill-hp" style="width:100%"></div></div>
          <div id="hud-combat-hp-text" class="combat-target-hp"></div>
        </div>

        <div id="hud-interact-prompt" class="interact-prompt hidden"></div>
        <div id="hud-toast-stack" class="toast-stack"></div>

        <div class="hud-bottom-center">
          <div class="equipped-strip">
            <div class="gear-slot-hud">
              <div class="gear-slot-label">Silah</div>
              <div id="hud-weapon-name" class="gear-slot-name">Çelik Kılıç</div>
            </div>
            <div class="gear-slot-hud">
              <div class="gear-slot-label">Kalkan</div>
              <div id="hud-shield-name" class="gear-slot-name">Ahşap Kalkan</div>
            </div>
          </div>
          <div class="controls-legend">
            <span>[WASD]</span> Hareket &nbsp;·&nbsp;
            <span>[Shift]</span> Koş &nbsp;·&nbsp;
            <span>[Space]</span> Zıpla &nbsp;·&nbsp;
            <span>[LMB]</span> Saldır &nbsp;·&nbsp;
            <span>[RMB]</span> Kalkan &nbsp;·&nbsp;
            <span>[E]</span> Etkileşim &nbsp;·&nbsp;
            <span>[C]</span> Karakter &nbsp;·&nbsp;
            <span>[I]</span> Envanter &nbsp;·&nbsp;
            <span>[ESC]</span> Menü
          </div>
        </div>
      </div>

      <!-- DURAKLATMA MENÜSÜ -->
      <div id="modal-pause" class="modal-backdrop hidden">
        <div class="medieval-panel modal-card">
          <div class="modal-header">
            <h3>OYUN DURAKLATILDI</h3>
          </div>
          <button id="btn-pause-resume" class="btn btn-primary" type="button">Oyuna Devam Et</button>
          <button id="btn-pause-save" class="btn" type="button">İlerlemeyi Şimdi Kaydet</button>
          <button id="btn-pause-settings" class="btn" type="button">Ayarlar</button>
          <button id="btn-pause-mainmenu" class="btn" type="button">Ana Menüye Dön</button>
        </div>
      </div>

      <!-- KARAKTER EKRANI [C] -->
      <div id="modal-character" class="modal-backdrop hidden">
        <div class="medieval-panel modal-card wide">
          <div class="modal-header">
            <h3>KARAKTER BİLGİLERİ</h3>
            <button id="btn-char-close" class="btn btn-sm" type="button">Kapat [C]</button>
          </div>
          <div id="char-modal-body"></div>
        </div>
      </div>

      <!-- ENVANTER VE EKİPMAN EKRANI [I] -->
      <div id="modal-inventory" class="modal-backdrop hidden">
        <div class="medieval-panel modal-card wide">
          <div class="modal-header">
            <h3>EKİPMAN VE ÇANTA</h3>
            <button id="btn-inv-close" class="btn btn-sm" type="button">Kapat [I]</button>
          </div>
          <div id="inv-modal-body"></div>
        </div>
      </div>

      <!-- TÜCCAR / DEMİRCİ DÜKKÂNI -->
      <div id="modal-shop" class="modal-backdrop hidden">
        <div class="medieval-panel modal-card wide">
          <div class="modal-header">
            <h3 id="shop-title">TİCARET</h3>
            <button id="btn-shop-close" class="btn btn-sm" type="button">Kapat [Esc]</button>
          </div>
          <p id="shop-subtitle" class="shop-subtitle"></p>
          <div id="shop-modal-body"></div>
        </div>
      </div>

      <!-- AYARLAR MODALI -->
      <div id="modal-settings" class="modal-backdrop hidden">
        <div class="medieval-panel modal-card">
          <div class="modal-header">
            <h3>AYARLAR</h3>
            <button id="btn-settings-close" class="btn btn-sm" type="button">Kapat</button>
          </div>

          <div class="setting-row">
            <label for="set-quality">Grafik Kalitesi</label>
            <select id="set-quality">
              <option value="low">Düşük</option>
              <option value="medium">Orta</option>
              <option value="high">Yüksek</option>
            </select>
          </div>

          <div class="setting-row">
            <label for="set-shadows">Gerçekçi Gölgeler</label>
            <input id="set-shadows" type="checkbox" />
          </div>

          <div class="setting-row">
            <label for="set-rain">Yağmur Atmosferi</label>
            <input id="set-rain" type="checkbox" />
          </div>

          <div class="setting-row">
            <label for="set-daynight">Gündüz/Gece Döngüsü</label>
            <select id="set-daynight">
              <option value="0">Sabit</option>
              <option value="1">Normal</option>
              <option value="4">Hızlı</option>
            </select>
          </div>

          <div class="setting-row">
            <label for="set-sens">Fare Hassasiyeti</label>
            <input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" />
          </div>

          <div class="setting-row">
            <label for="set-invert">Y Eksenini Ters Çevir</label>
            <input id="set-invert" type="checkbox" />
          </div>

          <div class="setting-row">
            <label for="set-vol">Ses Seviyesi</label>
            <input id="set-vol" type="range" min="0" max="1" step="0.05" />
          </div>
        </div>
      </div>
    `;

    this.els = {
      screenMenu: this.root.querySelector('#screen-menu'),
      screenCharSelect: this.root.querySelector('#screen-char-select'),
      hudLayer: this.root.querySelector('#hud-layer'),
      modalPause: this.root.querySelector('#modal-pause'),
      modalChar: this.root.querySelector('#modal-character'),
      modalInv: this.root.querySelector('#modal-inventory'),
      modalShop: this.root.querySelector('#modal-shop'),
      modalSettings: this.root.querySelector('#modal-settings'),

      menuSaveSummary: this.root.querySelector('#menu-save-summary'),
      btnContinue: this.root.querySelector('#btn-continue'),
      btnNewGame: this.root.querySelector('#btn-new-game'),
      btnMenuSettings: this.root.querySelector('#btn-menu-settings'),
      btnMultiplayer: this.root.querySelector('#btn-multiplayer'),
      modalMultiplayer: this.root.querySelector('#modal-multiplayer'),
      btnMultiplayerClose: this.root.querySelector('#btn-multiplayer-close'),
      multiplayerStatus: this.root.querySelector('#multiplayer-status'),
      multiplayerName: this.root.querySelector('#multiplayer-name'),
      multiplayerCode: this.root.querySelector('#multiplayer-code'),
      btnRoomCreate: this.root.querySelector('#btn-room-create'),
      btnRoomJoin: this.root.querySelector('#btn-room-join'),
      multiplayerRoom: this.root.querySelector('#multiplayer-room'),
      multiplayerRoomCode: this.root.querySelector('#multiplayer-room-code'),
      multiplayerPlayerList: this.root.querySelector('#multiplayer-player-list'),
      btnRoomStart: this.root.querySelector('#btn-room-start'),
      btnRoomLeave: this.root.querySelector('#btn-room-leave'),

      classCards: this.root.querySelector('#class-cards'),
      btnCharBack: this.root.querySelector('#btn-char-back'),
      btnStartAdventure: this.root.querySelector('#btn-start-adventure'),

      hudLevel: this.root.querySelector('#hud-level'),
      hudClass: this.root.querySelector('#hud-class'),
      hudRegion: this.root.querySelector('#hud-region'),
      hudHpText: this.root.querySelector('#hud-hp-text'),
      hudHpFill: this.root.querySelector('#hud-hp-fill'),
      hudXpText: this.root.querySelector('#hud-xp-text'),
      hudXpFill: this.root.querySelector('#hud-xp-fill'),
      hudGold: this.root.querySelector('#hud-gold'),
      minimapCanvas: this.root.querySelector('#hud-minimap'),
      hudTimeLabel: this.root.querySelector('#hud-time-label'),
      hudTimeClock: this.root.querySelector('#hud-time-clock'),
      hudPointerHint: this.root.querySelector('#hud-pointer-hint'),
      hudInteractPrompt: this.root.querySelector('#hud-interact-prompt'),
      hudRegionBanner: this.root.querySelector('#hud-region-banner'),
      regionBannerSub: this.root.querySelector('#region-banner-sub'),
      regionBannerTitle: this.root.querySelector('#region-banner-title'),
      combatTarget: this.root.querySelector('#hud-combat-target'),
      combatName: this.root.querySelector('#hud-combat-name'),
      combatHpFill: this.root.querySelector('#hud-combat-hp-fill'),
      combatHpText: this.root.querySelector('#hud-combat-hp-text'),
      hudToastStack: this.root.querySelector('#hud-toast-stack'),
      hudWeaponName: this.root.querySelector('#hud-weapon-name'),
      hudShieldName: this.root.querySelector('#hud-shield-name'),

      btnPauseResume: this.root.querySelector('#btn-pause-resume'),
      btnPauseSave: this.root.querySelector('#btn-pause-save'),
      btnPauseSettings: this.root.querySelector('#btn-pause-settings'),
      btnPauseMainMenu: this.root.querySelector('#btn-pause-mainmenu'),

      charModalBody: this.root.querySelector('#char-modal-body'),
      btnCharClose: this.root.querySelector('#btn-char-close'),
      invModalBody: this.root.querySelector('#inv-modal-body'),
      btnInvClose: this.root.querySelector('#btn-inv-close'),
      btnShopClose: this.root.querySelector('#btn-shop-close'),
      shopTitle: this.root.querySelector('#shop-title'),
      shopSubtitle: this.root.querySelector('#shop-subtitle'),
      shopModalBody: this.root.querySelector('#shop-modal-body'),

      btnSettingsClose: this.root.querySelector('#btn-settings-close'),
      setQuality: this.root.querySelector('#set-quality'),
      setShadows: this.root.querySelector('#set-shadows'),
      setRain: this.root.querySelector('#set-rain'),
      setDayNight: this.root.querySelector('#set-daynight'),
      setSens: this.root.querySelector('#set-sens'),
      setInvert: this.root.querySelector('#set-invert'),
      setVol: this.root.querySelector('#set-vol')
    };

    this._renderClassCards();
    this._bindEvents();
  }

  _renderClassCards() {
    this.els.classCards.innerHTML = STARTER_CLASS_LIST.map((cls) => {
      const tags = cls.equipmentSummary
        .map((label, i) => {
          const isGold = i === cls.equipmentSummary.length - 1;
          return `<span class="tag-chip ${isGold ? 'gold' : ''}">${label}</span>`;
        })
        .join('');

      return `
        <button class="class-card ${cls.id === this.selectedClassId ? 'active' : ''}" data-class="${cls.id}" type="button">
          <div class="class-card-top">
            <span class="class-card-name">${cls.code} – ${cls.name}</span>
            <span class="class-card-hp">${cls.baseHp} HP</span>
          </div>
          <div class="class-card-desc">${cls.description}</div>
          <div class="class-tags">${tags}</div>
        </button>
      `;
    }).join('');
  }

  _bindEvents() {
    const click = (el, fn) => {
      el.addEventListener('click', () => {
        this.audio?.playUIClick();
        fn();
      });
    };

    click(this.els.btnContinue, () => this.callbacks.onContinueGame?.());
    click(this.els.btnNewGame, () => this.callbacks.onOpenCharSelect?.());
    click(this.els.btnMultiplayer, () => {
      this.openMultiplayer();
      this.callbacks.onOpenMultiplayer?.();
    });
    click(this.els.btnMenuSettings, () => this.openSettings());
    click(this.els.btnMultiplayerClose, () => this.closeMultiplayer());
    click(this.els.btnRoomCreate, () => this.callbacks.onCreateRoom?.(this.els.multiplayerName.value));
    click(this.els.btnRoomJoin, () => this.callbacks.onJoinRoom?.(this.els.multiplayerCode.value, this.els.multiplayerName.value));
    click(this.els.btnRoomStart, () => this.callbacks.onStartMultiplayer?.());
    click(this.els.btnRoomLeave, () => this.callbacks.onLeaveMultiplayer?.());

    this.els.classCards.addEventListener('click', (e) => {
      const card = e.target.closest('.class-card');
      if (!card) return;
      this.audio?.playUIClick();
      this.selectClass(card.dataset.class);
    });

    click(this.els.btnCharBack, () => this.callbacks.onBackToMenu?.());
    click(this.els.btnStartAdventure, () =>
      this.callbacks.onStartNewGame?.(this.selectedClassId)
    );

    click(this.els.btnPauseResume, () => this.callbacks.onResumeGame?.());
    click(this.els.btnPauseSave, () => this.callbacks.onManualSave?.());
    click(this.els.btnPauseSettings, () => this.openSettings());
    click(this.els.btnPauseMainMenu, () => this.callbacks.onReturnToMenu?.());

    click(this.els.btnCharClose, () => this.callbacks.onClosePanel?.());
    click(this.els.btnInvClose, () => this.callbacks.onClosePanel?.());
    click(this.els.btnShopClose, () => this.callbacks.onClosePanel?.());
    click(this.els.btnSettingsClose, () => this.closeSettings());

    this.els.invModalBody.addEventListener('click', (event) => {
      const button = event.target.closest('[data-inv-action]');
      if (!button) return;
      this.audio?.playUIClick();
      const callback = button.dataset.invAction === 'equip' ? 'onEquipItem' : 'onUseItem';
      this.callbacks[callback]?.(button.dataset.item);
    });
    this.els.shopModalBody.addEventListener('click', (event) => {
      const button = event.target.closest('[data-buy-item]');
      const upgrade = event.target.closest('[data-forge-slot]');
      if (upgrade) {
        this.audio?.playUIClick();
        this.callbacks.onForgeUpgrade?.(upgrade.dataset.forgeSlot);
        return;
      }
      if (!button || button.disabled) return;
      this.audio?.playUIClick();
      this.callbacks.onBuyItem?.(button.dataset.buyItem);
    });

    this.els.hudPointerHint.addEventListener('click', () => {
      this.callbacks.onRequestPointerLock?.();
    });

    const emitSettings = () => {
      const next = {
        graphicsQuality: this.els.setQuality.value,
        shadows: this.els.setShadows.checked,
        rainEnabled: this.els.setRain.checked,
        dayNightSpeed: Number(this.els.setDayNight.value),
        mouseSensitivity: Number(this.els.setSens.value),
        invertY: this.els.setInvert.checked,
        masterVolume: Number(this.els.setVol.value)
      };
      this.callbacks.onSettingsChanged?.(next);
    };

    [
      this.els.setQuality,
      this.els.setShadows,
      this.els.setRain,
      this.els.setDayNight,
      this.els.setSens,
      this.els.setInvert,
      this.els.setVol
    ].forEach((input) => input.addEventListener('change', emitSettings));
  }

  selectClass(classId) {
    if (!STARTER_CLASSES[classId]) return;
    this.selectedClassId = classId;
    this.els.classCards.querySelectorAll('.class-card').forEach((card) => {
      card.classList.toggle('active', card.dataset.class === classId);
    });
    this.callbacks.onPreviewClass?.(classId);
  }

  syncSettingsUI(settings) {
    this.els.setQuality.value = settings.graphicsQuality in GRAPHICS_PRESETS ? settings.graphicsQuality : 'medium';
    this.els.setShadows.checked = Boolean(settings.shadows);
    this.els.setRain.checked = Boolean(settings.rainEnabled);
    this.els.setDayNight.value = String(settings.dayNightSpeed ?? 1);
    this.els.setSens.value = String(settings.mouseSensitivity ?? 1.0);
    this.els.setInvert.checked = Boolean(settings.invertY);
    this.els.setVol.value = String(settings.masterVolume ?? 0.45);
  }

  updateMainMenuSaveState(saveData) {
    if (saveData) {
      const cls = STARTER_CLASSES[saveData.classId] || STARTER_CLASSES.warrior;
      this.els.btnContinue.disabled = false;
      this.els.menuSaveSummary.classList.remove('hidden');
      this.els.menuSaveSummary.innerHTML = `
        Kayıtlı Kahraman: <strong>${cls.name}</strong> · Seviye ${saveData.level} ·
        ${saveData.gold} Altın · ${saveData.hp}/${saveData.maxHp} HP
      `;
    } else {
      this.els.btnContinue.disabled = true;
      this.els.menuSaveSummary.classList.add('hidden');
      this.els.menuSaveSummary.innerHTML = '';
    }
  }

  setScreenState(state) {
    this.els.screenMenu.classList.toggle('hidden', state !== 'MENU');
    this.els.screenCharSelect.classList.toggle('hidden', state !== 'CHAR_SELECT');

    const showHud =
      state === 'PLAYING' ||
      state === 'PAUSED' ||
      state === 'CHAR_PANEL' ||
      state === 'INVENTORY_PANEL' ||
      state === 'SHOP_PANEL';
    this.els.hudLayer.classList.toggle('hidden', !showHud);

    this.els.modalPause.classList.toggle('hidden', state !== 'PAUSED');
    this.els.modalChar.classList.toggle('hidden', state !== 'CHAR_PANEL');
    this.els.modalInv.classList.toggle('hidden', state !== 'INVENTORY_PANEL');
    this.els.modalShop.classList.toggle('hidden', state !== 'SHOP_PANEL');
    if (state !== 'MENU') this.els.modalMultiplayer.classList.add('hidden');

    if (state !== 'PLAYING') {
      this.els.hudPointerHint.classList.add('hidden');
      this.els.hudInteractPrompt.classList.add('hidden');
      this.els.combatTarget.classList.add('hidden');
    }
  }

  openMultiplayer() {
    this.els.modalMultiplayer.classList.remove('hidden');
    this.els.multiplayerName.value = localStorage.getItem('ironborn.multiplayer.name') || this.els.multiplayerName.value || 'Gezgin';
    this.els.multiplayerRoom.classList.add('hidden');
    this.setMultiplayerStatus('Sunucuya bağlanılıyor…');
  }

  closeMultiplayer() {
    this.els.modalMultiplayer.classList.add('hidden');
  }

  setMultiplayerStatus(message, isError = false) {
    this.els.multiplayerStatus.textContent = message;
    this.els.multiplayerStatus.classList.toggle('error', isError);
  }

  updateMultiplayerLobby({ roomCode, ownerId, started, players }) {
    this.els.multiplayerRoom.classList.remove('hidden');
    this.els.multiplayerRoomCode.textContent = roomCode;
    this.els.multiplayerPlayerList.replaceChildren();
    for (const player of players || []) {
      const li = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = player.name;
      const role = document.createElement('small');
      role.textContent = player.id === ownerId ? 'ODA SAHİBİ' : player.online ? 'HAZIR' : 'BAĞLANTI BEKLENİYOR';
      li.append(name, role);
      this.els.multiplayerPlayerList.append(li);
    }
    const localId = this.callbacks.getNetworkPlayerId?.();
    const isOwner = ownerId === localId;
    this.els.btnRoomStart.classList.toggle('hidden', !isOwner || started);
    this.els.btnRoomStart.disabled = !isOwner || started;
    this.setMultiplayerStatus(started ? 'Oda başladı.' : `Oda ${roomCode} · ${players?.length || 0}/4 oyuncu`);
    try { localStorage.setItem('ironborn.multiplayer.name', this.els.multiplayerName.value || 'Gezgin'); } catch {}
  }

  openSettings() {
    this.els.modalSettings.classList.remove('hidden');
  }

  closeSettings() {
    this.els.modalSettings.classList.add('hidden');
  }

  isSettingsOpen() {
    return !this.els.modalSettings.classList.contains('hidden');
  }

  setPointerLockHint(visible) {
    this.els.hudPointerHint.classList.toggle('hidden', !visible);
  }

  setInteractPrompt(promptText) {
    if (promptText) {
      this.els.hudInteractPrompt.textContent = promptText;
      this.els.hudInteractPrompt.classList.remove('hidden');
    } else {
      this.els.hudInteractPrompt.classList.add('hidden');
    }
  }

  showRegionBanner(title, subtitle) {
    this.els.regionBannerTitle.textContent = title.toUpperCase();
    this.els.regionBannerSub.textContent = subtitle;
    this.els.hudRegionBanner.classList.add('visible');

    clearTimeout(this._regionBannerTimer);
    this._regionBannerTimer = setTimeout(() => {
      this.els.hudRegionBanner.classList.remove('visible');
    }, 3200);
  }

  showToast(message) {
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = message;
    this.els.hudToastStack.appendChild(item);

    setTimeout(() => {
      item.remove();
    }, 3400);
  }

  updateHUD(player, region, timeLabel, timeClock, cameraYaw) {
    const st = player.state;
    if (!st) return;

    const cls = STARTER_CLASSES[st.classId] || STARTER_CLASSES.warrior;
    const nextXp = getXpRequiredForLevel(st.level + 1);
    const hpPct = Math.max(0, Math.min(100, (st.hp / st.maxHp) * 100));
    const xpPct = nextXp > 0 ? Math.max(0, Math.min(100, (st.xp / nextXp) * 100)) : 0;

    this.els.hudLevel.textContent = `Sv. ${st.level}`;
    this.els.hudClass.textContent = cls.name;
    this.els.hudRegion.textContent = region.name;

    this.els.hudHpText.textContent = `${st.hp} / ${st.maxHp}`;
    this.els.hudHpFill.style.width = `${hpPct}%`;

    this.els.hudXpText.textContent = `${st.xp} / ${nextXp} XP`;
    this.els.hudXpFill.style.width = `${xpPct}%`;

    this.els.hudGold.textContent = String(st.gold);
    this.els.hudTimeLabel.textContent = timeLabel;
    this.els.hudTimeClock.textContent = timeClock;

    const sword = getItemById(st.equipped.sword);
    const shield = getItemById(st.equipped.shield);
    this.els.hudWeaponName.textContent = sword ? sword.name : 'Silahsız';
    this.els.hudShieldName.textContent = shield ? shield.name : 'Kalkan Yok';

    this.minimap.render(player.position, cameraYaw, st.discoveredRegions);
  }

  updateCombatTarget(enemy) {
    if (!enemy?.alive) {
      this.els.combatTarget.classList.add('hidden');
      return;
    }
    this.els.combatTarget.classList.remove('hidden');
    this.els.combatName.textContent = enemy.archetype.name;
    this.els.combatHpText.textContent = `${enemy.hp} / ${enemy.maxHp} HP`;
    this.els.combatHpFill.style.width = `${Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100))}%`;
  }

  renderCharacterModal(playerState) {
    const cls = STARTER_CLASSES[playerState.classId] || STARTER_CLASSES.warrior;
    const nextXp = getXpRequiredForLevel(playerState.level + 1);
    const totals = computeEquipmentTotals(playerState.equipped);
    const attrs = playerState.attributes;

    const regionsHtml = REGIONS.map((r) => {
      const ok = playerState.discoveredRegions.includes(r.id);
      return `<div class="stat-row"><span>${r.name}</span><span style="color:${ok ? '#c9a24d' : '#6c727e'}">${ok ? 'Keşfedildi' : 'Keşfedilmedi'}</span></div>`;
    }).join('');

    this.els.charModalBody.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box">
          <h4>KİMLİK &amp; DURUM</h4>
          <div class="stat-row"><span>Sınıf</span><span>${cls.name} (${cls.title})</span></div>
          <div class="stat-row"><span>Seviye</span><span>${playerState.level}</span></div>
          <div class="stat-row"><span>Tecrübe</span><span>${playerState.xp} / ${nextXp} XP</span></div>
          <div class="stat-row"><span>Can</span><span>${playerState.hp} / ${playerState.maxHp}</span></div>
          <div class="stat-row"><span>Altın</span><span style="color:#c9a24d">${playerState.gold}</span></div>
          <div class="stat-row"><span>Yetenek Puanı</span><span>${playerState.skillPoints}</span></div>
        </div>

        <div class="stat-box">
          <h4>ÖZELLİKLER &amp; SAVAŞ GÜCÜ</h4>
          <div class="stat-row"><span>Güç</span><span>${attrs.strength}</span></div>
          <div class="stat-row"><span>Dayanıklılık</span><span>${attrs.endurance}</span></div>
          <div class="stat-row"><span>Çeviklik</span><span>${attrs.agility}</span></div>
          <div class="stat-row"><span>Can (Vitality)</span><span>${attrs.vitality}</span></div>
          <div class="stat-row"><span>Ekipman Saldırısı</span><span>+${totals.attack}</span></div>
          <div class="stat-row"><span>Ekipman Savunması</span><span>+${totals.defense}</span></div>
        </div>
      </div>

      <div class="stat-box" style="margin-top:12px;">
        <h4>KEŞFEDİLEN BÖLGELER</h4>
        ${regionsHtml}
      </div>
    `;
  }

  renderInventoryModal(playerState) {
    const totals = computeEquipmentTotals(playerState.equipped);

    const equipRows = EQUIPMENT_SLOTS.map((slot) => {
      const item = getItemById(playerState.equipped[slot.id]);
      const statsText = item
        ? `${item.name} (Sal: +${item.attack} / Sav: +${item.defense})`
        : '<span style="color:#6c727e">Boş</span>';
      return `
        <div class="equip-slot-row">
          <span class="slot-key">${slot.label}</span>
          <span>${statsText}</span>
        </div>
      `;
    }).join('');

    const bagCells = Array.from({ length: 20 }, (_, idx) => {
      const itemId = playerState.inventory[idx];
      const item = getItemById(itemId);
      if (!item) return '<div class="bag-cell empty" aria-label="Boş çanta yuvası"></div>';
      const action = item.healAmount > 0
        ? `<button class="btn btn-sm" data-inv-action="use" data-item="${item.id}" type="button">Kullan</button>`
        : EQUIPMENT_SLOTS.some((slot) => slot.id === item.slot)
          ? `<button class="btn btn-sm" data-inv-action="equip" data-item="${item.id}" type="button">Kuşan</button>`
          : '';
      return `<div class="bag-cell filled"><strong>${item.name}</strong><small>${item.description}</small>${action}</div>`;
    }).join('');

    this.els.invModalBody.innerHTML = `
      <div class="inventory-layout">
        <div>
          <h4 style="font-family:var(--font-display);font-size:0.86rem;color:var(--gold);margin-bottom:8px;">
            KUŞANILMIŞ EKİPMAN (Saldırı: +${totals.attack} · Savunma: +${totals.defense})
          </h4>
          <div class="equip-list">${equipRows}</div>
        </div>
        <div>
          <h4 style="font-family:var(--font-display);font-size:0.86rem;color:var(--gold);margin-bottom:8px;">
            KARELİ ÇANTA (20 Yuva · Altın: ${playerState.gold})
          </h4>
          <div class="bag-grid">${bagCells}</div>
          <p style="font-size:0.76rem;color:var(--muted);margin-top:10px;line-height:1.45;">
            Ekipman kuşanmak için Kuşan, iksirleri kullanmak için Kullan düğmesine bas.
          </p>
        </div>
      </div>
    `;
  }

  renderShopModal(playerState, shopkeeper) {
    this.els.shopTitle.textContent = shopkeeper.name.toLocaleUpperCase('tr-TR');
    this.els.shopSubtitle.textContent = `${shopkeeper.role} · Cüzdan: ${playerState.gold} altın`;
    const cards = shopkeeper.stock.map((itemId) => {
      const item = getItemById(itemId);
      if (!item) return '';
      const affordable = playerState.gold >= item.value && playerState.inventory.length < 20;
      const stats = `${item.slot ? `${item.slot} · ` : ''}Saldırı +${item.attack} · Savunma +${item.defense}`;
      return `
        <article class="shop-item-card">
          <div><h4>${item.name}</h4><p>${item.description}</p><small>${stats}</small></div>
          <button class="btn btn-sm ${affordable ? 'btn-primary' : ''}" data-buy-item="${item.id}" type="button" ${affordable ? '' : 'disabled'}>
            ${item.value} ◈ Satın Al
          </button>
        </article>
      `;
    }).join('');
    const forge = shopkeeper.shopType === 'blacksmith'
      ? `<section class="forge-upgrades"><h4>KUŞANILMIŞ SİLAHI GELİŞTİR</h4><div class="forge-grid">${this._renderForgeOptions(playerState)}</div><p class="shop-footnote">Gerekli külçeler aşağıdaki dükkândan alınabilir; altın ve malzeme yükseltme sırasında tüketilir.</p></section>`
      : '';
    const title = shopkeeper.shopType === 'food' ? 'YİYECEK VE İÇECEK' : shopkeeper.shopType === 'blacksmith' ? 'DEMİRCİ VE GELİŞTİRME OCAĞI' : 'TİCARET';
    this.els.shopModalBody.innerHTML = `
      ${forge}<h4 class="shop-section-title">${title}</h4><div class="shop-list">${cards}</div>
      <p class="shop-footnote">Satın alınan eşyalar çantana eklenir. Çanta kapasitesi 20 eşyadır.</p>
    `;
  }

  _renderForgeOptions(playerState) {
    return ['sword', 'shield'].map((slot) => {
      const currentId = playerState.equipped[slot];
      const path = FORGE_PROGRESSION[slot];
      const index = path.indexOf(currentId);
      if (index < 0) return `<article class="forge-card"><strong>${slot === 'sword' ? 'Kılıç' : 'Kalkan'} · Kuşanılmamış</strong><p>Yükseltmeden önce bu yuvaya bir eşya kuşan.</p></article>`;
      const level = index + 1;
      const next = getItemById(path[index + 1]);
      if (!next) return `<article class="forge-card"><strong>${slot === 'sword' ? 'Kılıç' : 'Kalkan'} · Seviye 5</strong><p>${getItemById(currentId)?.name || 'Ekipman'} en yüksek seviyede.</p></article>`;
      const cost = FORGE_LEVEL_COSTS[level];
      const required = Object.entries(cost.materials).map(([id, amount]) => `${getItemById(id).name} ×${amount}`).join(' · ');
      const enoughMaterials = Object.entries(cost.materials).every(([id, amount]) => playerState.inventory.filter((itemId) => itemId === id).length >= amount);
      const disabled = playerState.gold < cost.gold || !enoughMaterials;
      return `<article class="forge-card"><strong>${slot === 'sword' ? 'Kılıç' : 'Kalkan'} · Seviye ${level} → ${level + 1}</strong><p>${getItemById(currentId)?.name || 'Yok'} → <b>${next.name}</b></p><small>${slot === 'sword' ? `Saldırı +${next.attack}` : `Savunma +${next.defense}`} · ${required}</small><button class="btn btn-sm btn-primary" data-forge-slot="${slot}" type="button" ${disabled ? 'disabled' : ''}>${cost.gold} ◈ ile geliştir</button></article>`;
    }).join('');
  }
}
