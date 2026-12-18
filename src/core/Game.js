import * as THREE from 'three';
import { WORLD_CONFIG } from '../data/worldConfig.js';
import { loadSettings, saveSettings } from '../data/settings.js';
import { AssetManager } from './AssetManager.js';
import { Engine } from './Engine.js';
import { EventBus } from './EventBus.js';
import { InputManager } from './InputManager.js';
import { TimeManager } from './TimeManager.js';
import { CollisionWorld } from '../world/CollisionWorld.js';
import { Terrain } from '../world/Terrain.js';
import { getTerrainHeightAt } from '../world/TerrainHeight.js';
import { Atmosphere } from '../world/Atmosphere.js';
import { WorldBuilder } from '../world/WorldBuilder.js';
import { Player } from '../entities/Player.js';
import { CameraController } from '../systems/CameraController.js';
import { AudioManager } from '../systems/AudioManager.js';
import { createNewSaveData, SaveManager } from '../systems/SaveManager.js';
import { NetworkSync } from '../systems/NetworkSyncStub.js';
import { CombatEffects } from '../systems/CombatEffects.js';
import { RemotePlayer } from '../entities/RemotePlayer.js';
import { UIManager } from '../ui/UIManager.js';

/**
 * IRONBORN ana oyun orkestratörü.
 * Durum makinesi: MENU | CHAR_SELECT | PLAYING | PAUSED | CHAR_PANEL | INVENTORY_PANEL
 */
export class Game {
  constructor(canvas, uiRoot) {
    this.settings = loadSettings();
    this.eventBus = new EventBus();
    this.time = new TimeManager();
    this.time.setDayNightSpeed(this.settings.dayNightSpeed);

    this.engine = new Engine(canvas, this.settings);
    this.assets = new AssetManager();
    this.assets.initProceduralMaterials();

    this.input = new InputManager(canvas, this.eventBus);
    this.audio = new AudioManager(this.settings.masterVolume);
    this.saveManager = new SaveManager();
    this.network = new NetworkSync(this.eventBus);
    this.remotePlayers = new Map();
    this._pendingRemoteActions = new Map();
    this._networkSnapshotTimer = 0;

    this.collision = new CollisionWorld();
    this.atmosphere = new Atmosphere(this.engine.scene, this.settings);
    this.terrain = new Terrain(this.assets);
    this.engine.scene.add(this.terrain.mesh);

    this.world = new WorldBuilder(
      this.engine.scene,
      this.assets,
      this.atmosphere,
      this.collision,
      this.audio
    );
    this.world.buildAll();

    this.player = new Player(
      this.engine.scene,
      this.assets,
      this.collision,
      this.audio,
      this.eventBus
    );
    this.cameraCtrl = new CameraController(this.engine.camera, this.collision);
    this.combatEffects = new CombatEffects(this.engine.scene);

    this.ui = new UIManager(uiRoot, this.audio);
    this.ui.syncSettingsUI(this.settings);
    this.ui.updateMainMenuSaveState(this.saveManager.load());

    this.gameState = 'MENU';
    this._autoSaveTimer = 0;
    this.activeShop = null;
    this._rafId = null;
    this._focusTarget = new THREE.Vector3(0, 2, 68);

    this._bindGameCallbacks();
    this._bindEventBus();
    this._setupMenuPreview();
  }

  _bindGameCallbacks() {
    this.ui.bindCallbacks({
      onContinueGame: () => this.continueSavedGame(),
      onOpenCharSelect: () => this.openCharacterSelect(),
      onOpenMultiplayer: () => this._connectMultiplayer(),
      onCreateRoom: (name) => this._createMultiplayerRoom(name),
      onJoinRoom: (code, name) => this._joinMultiplayerRoom(code, name),
      onStartMultiplayer: () => this.network.startRoom(),
      onLeaveMultiplayer: () => this.network.leaveRoom(),
      getNetworkPlayerId: () => this.network.playerId,
      onBackToMenu: () => this.returnToMenu(),
      onPreviewClass: (classId) => this.previewCharacterClass(classId),
      onStartNewGame: (classId) => this.startNewGame(classId),
      onResumeGame: () => this.resumePlaying(),
      onManualSave: () => {
        this.saveProgress();
        this.ui.showToast('Oyun ilerlemesi kaydedildi.');
      },
      onReturnToMenu: () => {
        this.saveProgress();
        this.returnToMenu();
      },
      onClosePanel: () => this.resumePlaying(),
      onBuyItem: (itemId) => {
        const result = this.player.buyItem(itemId, this.activeShop?.stock || []);
        if (!result.ok) {
          const messages = {
            'not-enough-gold': 'Yeterli altının yok.',
            'inventory-full': 'Çanta dolu. Satın almak için yer aç.',
            'not-in-stock': 'Bu eşya bu dükkânda satılmıyor.'
          };
          this.ui.showToast(messages[result.reason] || 'Satın alma tamamlanamadı.');
          return;
        }
        this.ui.showToast(`${result.item.name} çantana eklendi.`);
        this.ui.renderShopModal(this.player.state, this.activeShop);
        this.saveProgress();
      },
      onEquipItem: (itemId) => {
        const result = this.player.equipItem(itemId);
        if (!result.ok) {
          this.ui.showToast(result.reason === 'already-equipped' ? 'Bu eşya zaten kuşanılmış.' : 'Bu eşya kuşanılamıyor.');
          return;
        }
        this.ui.showToast(`${result.item.name} kuşanıldı.`);
        this.ui.renderInventoryModal(this.player.state);
        this.saveProgress();
      },
      onUseItem: (itemId) => {
        const result = this.player.useItem(itemId);
        if (!result.ok) {
          this.ui.showToast(result.reason === 'health-full' ? 'Canın zaten tamamen dolu.' : 'Bu eşya kullanılamıyor.');
          return;
        }
        this.ui.showToast(`${result.item.name} kullandın. +${result.healed} can.`);
        this.ui.renderInventoryModal(this.player.state);
        this.saveProgress();
      },
      onForgeUpgrade: (slot) => {
        const result = this.player.upgradeEquipment(slot);
        if (!result.ok) {
          const message = result.reason === 'not-enough-gold' ? 'Yeterli altının yok.'
            : result.reason === 'missing-materials' ? 'Gerekli külçeler çantanda yok.'
              : 'Bu ekipman daha fazla geliştirilemiyor.';
          this.ui.showToast(message);
          return;
        }
        this.ui.showToast(`${result.item.name} · Seviye ${result.level} geliştirildi.`);
        this.ui.renderShopModal(this.player.state, this.activeShop);
        this.saveProgress();
      },
      onRequestPointerLock: () => this.input.requestPointerLock(),
      onSettingsChanged: (nextSettings) => this.applySettings(nextSettings)
    });

    window.addEventListener('beforeunload', () => {
      if (this.gameState !== 'MENU' && this.gameState !== 'CHAR_SELECT' && this.player.state) {
        this.saveProgress();
      }
    });
  }

  _bindEventBus() {
    this.eventBus.on('player:combat', (result) => {
      if (result.type === 'hit' || result.type === 'defeated') {
        this.audio.playSwordHit(result.power || 1);
        if (result.position) {
          const heavy = (result.power || 1) >= 1.4;
          this.combatEffects.spawnSparks(result.position, heavy ? 0xffe4a0 : 0xffc76a, heavy ? 18 : 11, heavy ? 4.4 : 3.4);
          if (heavy) this.cameraCtrl.triggerShake(0.1, 0.035);
        }
        if (result.type === 'hit') {
          this.ui.showToast(`${result.target}: ${result.damage} hasar (${result.hp}/${result.maxHp} HP)`);
        } else {
          let message = `${result.target} yenildi. +${result.xp} XP, +${result.gold} altın`;
          if (result.loot) message += ` · Ganimet: ${result.loot}`;
          if (result.levelsGained) message += ` · Seviye ${this.player.state.level}!`;
          this.ui.showToast(message);
        }
      } else if (result.type === 'hurt') {
        this.ui.showToast(`${result.attacker} sana ${result.damage} hasar verdi (${result.hp}/${result.maxHp} HP).`);
        this.audio.playPlayerHurt();
        this.cameraCtrl.triggerShake(0.24, 0.11);
      } else if (result.type === 'blocked') {
        this.ui.showToast(`Kalkan darbeyi karşıladı. ${result.damage} hasar aldın.`);
        this.audio.playShieldBlock();
        this.cameraCtrl.triggerShake(0.14, 0.055);
        const position = result.attackerPosition || this.player.position;
        this.combatEffects.spawnSparks({
          x: (position.x + this.player.position.x) * 0.5,
          y: this.player.position.y + 1.2,
          z: (position.z + this.player.position.z) * 0.5
        }, 0xffe2a0, 14, 3.8);
      } else if (result.type === 'death') {
        this.ui.showToast('Yere düştün ve dinlenme noktasında yeniden ayağa kalktın.');
        this.audio.playPlayerHurt();
        this.cameraCtrl.triggerShake(0.38, 0.17);
      }
    });

    this.eventBus.on('region:changed', ({ region, newlyDiscovered }) => {
      if (this.gameState !== 'PLAYING') return;
      if (newlyDiscovered) {
        this.ui.showRegionBanner(region.name, 'YENİ BÖLGE KEŞFEDİLDİ');
        this.saveProgress();
      } else if (region.id !== 'wilderness') {
        this.ui.showRegionBanner(region.name, region.subtitle);
      }
    });

    this.eventBus.on('player:rested', ({ title, hp, maxHp }) => {
      this.saveProgress();
      this.ui.showToast(`${title} noktasında dinlendin (${hp}/${maxHp} HP). İlerleme kaydedildi.`);
    });

    this.eventBus.on('input:pointerLockChanged', ({ locked, wasLocked }) => {
      if (this.gameState === 'PLAYING') {
        if (wasLocked && !locked) {
          this._setGameState('PAUSED');
        } else {
          this.ui.setPointerLockHint(!locked);
        }
      }
    });

    this.eventBus.on('player:attackStarted', ({ attackId }) => {
      if (this.network.roomCode) this.network.sendAttack(attackId);
    });
    this.eventBus.on('network:status', ({ connected, reconnecting }) => {
      if (connected) this.ui.setMultiplayerStatus('Sunucu bağlantısı hazır. Oda oluşturabilir veya kodla katılabilirsin.');
      else if (reconnecting) this.ui.setMultiplayerStatus('Bağlantı koptu; yeniden bağlanılıyor…', true);
      else this.ui.setMultiplayerStatus('Multiplayer sunucusuna ulaşılamadı. Oyun sunucusunu başlatıp yeniden dene.', true);
    });
    this.eventBus.on('network:joined', ({ roomCode }) => {
      this.ui.setMultiplayerStatus(`Oda ${roomCode} oluşturuldu. Arkadaşların kodla katılabilir.`);
    });
    this.eventBus.on('network:lobby', (lobby) => {
      this.ui.updateMultiplayerLobby(lobby);
      const activeIds = new Set((lobby.players || []).filter((player) => player.online).map((player) => player.id));
      for (const [id, remote] of this.remotePlayers) {
        if (activeIds.has(id)) continue;
        remote.dispose();
        this.remotePlayers.delete(id);
      }
    });
    this.eventBus.on('network:error', ({ reason }) => {
      const messages = {
        'room-not-found': 'Bu kodla açık bir oda bulunamadı.',
        'room-full': 'Oda dolu (en fazla 4 oyuncu).',
        'room-already-started': 'Bu oda oyuna başlamış.',
        'host-only': 'Oyunu yalnızca oda sahibi başlatabilir.',
        'resume-expired': 'Önceki oda bağlantısının süresi dolmuş.'
      };
      this.ui.setMultiplayerStatus(messages[reason] || `Sunucu isteği reddetti: ${reason}`, true);
    });
    this.eventBus.on('network:started', ({ spawns }) => this._startMultiplayerGame(spawns));
    this.eventBus.on('network:playerSnapshot', (snapshot) => {
      if (snapshot.playerId === this.network.playerId) return;
      let remote = this.remotePlayers.get(snapshot.playerId);
      if (!remote) {
        remote = new RemotePlayer(this.engine.scene, this.assets, snapshot);
        this.remotePlayers.set(snapshot.playerId, remote);
        const pending = this._pendingRemoteActions.get(snapshot.playerId);
        if (pending) {
          remote.triggerAttack(pending.attackId);
          this._pendingRemoteActions.delete(snapshot.playerId);
        }
      } else {
        remote.applySnapshot(snapshot);
      }
    });
    this.eventBus.on('network:playerAction', ({ playerId, action, attackId }) => {
      if (playerId === this.network.playerId) return;
      if (action === 'attack') {
        const remote = this.remotePlayers.get(playerId);
        if (remote) remote.triggerAttack(attackId);
        else this._pendingRemoteActions.set(playerId, { attackId });
      }
    });
    this.eventBus.on('network:combatImpact', (impact) => {
      const target = this.remotePlayers.get(impact.targetId);
      const attacker = this.remotePlayers.get(impact.attackerId);
      const position = target?.rig.root.position || attacker?.rig.root.position || this.player.position;
      this.combatEffects.spawnSparks({ x: position.x, y: position.y + 1.05, z: position.z }, impact.blocked ? 0xffe2a0 : 0xffc76a, impact.blocked ? 14 : 10, 3.6);
      if (impact.attackerId === this.network.playerId) this.audio.playSwordHit(impact.attackId === 3 ? 1.65 : 1);
      if (impact.targetId === this.network.playerId) {
        const attackerName = attacker?.name || 'Oyuncu';
        this.player.applyServerHealth(impact.hp, impact.maxHp, { attacker: attackerName, damage: impact.damage, blocked: impact.blocked });
      }
    });
    this.eventBus.on('network:respawn', ({ hp, maxHp }) => {
      this.player.applyServerRespawn();
      this.player.applyServerHealth(hp, maxHp);
    });
    this.eventBus.on('network:left', () => this.ui.setMultiplayerStatus('Odadan ayrıldın.'));
  }

  async _connectMultiplayer() {
    try {
      await this.network.connect();
    } catch {
      // UI status event shows how to recover; single-player stays available.
    }
  }

  async _createMultiplayerRoom(name) {
    try {
      await this.network.createRoom(name);
    } catch {
      this.ui.setMultiplayerStatus('Sunucu bağlantısı kurulamadı. baslat-ironborn.bat ile yeniden başlatıp dene.', true);
    }
  }

  async _joinMultiplayerRoom(code, name) {
    if (!String(code || '').trim()) {
      this.ui.setMultiplayerStatus('Katılmak için 6 haneli oda kodunu gir.', true);
      return;
    }
    try {
      await this.network.joinRoom(code, name);
    } catch {
      this.ui.setMultiplayerStatus('Sunucu bağlantısı kurulamadı. baslat-ironborn.bat ile yeniden başlatıp dene.', true);
    }
  }

  _startMultiplayerGame(spawns = []) {
    if (this.gameState === 'PLAYING') return;
    if (this.saveManager.load()) this.continueSavedGame();
    else this.startNewGame(this.ui.selectedClassId || 'warrior');
    const spawn = spawns.find((entry) => entry.playerId === this.network.playerId);
    if (spawn) {
      const y = getTerrainHeightAt(spawn.x, spawn.z);
      this.player.position.set(spawn.x, y, spawn.z);
      this.player.state.playerPosition = { x: spawn.x, y, z: spawn.z };
      this.player._syncMeshTransform();
      this.cameraCtrl.snapBehind(this.player.rotationY);
    }
    this.ui.closeMultiplayer();
    this.ui.showToast(`Odaya ${this.network.roomCode} katıldın. PvP hasarı sunucu tarafından doğrulanıyor.`);
  }

  _setupMenuPreview() {
    const previewSave = this.saveManager.load() || createNewSaveData('knight');
    this.player.loadFromSave(previewSave);
    this.player.rig.root.visible = false;
    this._setGameState('MENU');
  }

  _setGameState(nextState) {
    this.gameState = nextState;
    this.ui.setScreenState(nextState);

    const playing = nextState === 'PLAYING';
    this.input.setGameplayEnabled(playing);
    this.time.paused = nextState === 'PAUSED' || nextState === 'CHAR_PANEL' || nextState === 'INVENTORY_PANEL' || nextState === 'SHOP_PANEL';

    if (playing) {
      this.ui.setPointerLockHint(!this.input.isPointerLocked);
    } else {
      this.input.exitPointerLock();
    }

    if (nextState !== 'CHAR_SELECT') {
      this.atmosphere.setCharacterPreviewLight(false);
    }
  }

  openCharacterSelect() {
    this._setGameState('CHAR_SELECT');
    const spawn = WORLD_CONFIG.previewPedestal;
    const py = getTerrainHeightAt(spawn.x, spawn.z);
    this.player.rig.root.visible = true;
    this.player.position.set(spawn.x, py, spawn.z);
    this.player.rotationY = Math.PI;
    this.player._syncMeshTransform();
    this.player.previewClass(this.ui.selectedClassId);
  }

  previewCharacterClass(classId) {
    this.player.previewClass(classId);
  }

  startNewGame(classId) {
    const fresh = createNewSaveData(classId);
    fresh.playerPosition.y = getTerrainHeightAt(fresh.playerPosition.x, fresh.playerPosition.z);
    fresh.respawnPoint.y = fresh.playerPosition.y;

    this.saveManager.save(fresh);
    this.player.dismountHorse();
    this.world.resetOwnedHorse(fresh.horsePosition);
    this.player.loadFromSave(fresh);
    this.player.rig.root.visible = true;
    this.time.setTimeOfDay(fresh.timeOfDay);

    this.cameraCtrl.snapBehind(this.player.rotationY);
    this._setGameState('PLAYING');
    this.input.requestPointerLock();
    this.ui.showRegionBanner('Külova Köyü', 'Yolculuk Başlıyor');
  }

  continueSavedGame() {
    const saved = this.saveManager.load();
    if (!saved) return;

    this.player.loadFromSave(saved);
    this.world.resetOwnedHorse(saved.horsePosition);
    this.player.rig.root.visible = true;
    this.time.setTimeOfDay(saved.timeOfDay ?? 0.66);

    this.cameraCtrl.snapBehind(this.player.rotationY);
    this._setGameState('PLAYING');
    this.input.requestPointerLock();
    const region = this.player.getCurrentRegion();
    this.ui.showRegionBanner(region.name, 'Kayıttan Devam Ediliyor');
  }

  resumePlaying() {
    this.ui.closeSettings();
    this._setGameState('PLAYING');
    this.input.requestPointerLock();
  }

  returnToMenu() {
    this.ui.closeSettings();
    if (this.network.roomCode) this.network.leaveRoom();
    this.ui.updateMainMenuSaveState(this.saveManager.load());
    this.player.dismountHorse();
    this.player.rig.root.visible = false;
    this._setGameState('MENU');
  }

  saveProgress() {
    if (!this.player.state) return;
    const snapshot = this.player.getExportState(this.time.timeOfDay);
    this.saveManager.save(snapshot);
  }

  applySettings(nextSettings) {
    this.settings = { ...this.settings, ...nextSettings };
    saveSettings(this.settings);
    this.engine.applyGraphicsSettings(this.settings);
    this.atmosphere.applySettings(this.settings);
    this.time.setDayNightSpeed(this.settings.dayNightSpeed);
    this.audio.setVolume(this.settings.masterVolume);
  }

  start() {
    const loop = (nowMs) => {
      this._rafId = requestAnimationFrame(loop);
      this._tick(nowMs);
    };
    this._rafId = requestAnimationFrame(loop);
  }

  _tick(nowMs) {
    const dt = this.time.tick(nowMs);
    const elapsed = this.time.elapsed;

    this._handleShortcuts();

    if (this.gameState === 'MENU') {
      this.cameraCtrl.updateMenuOrbit(elapsed);
      this._focusTarget.set(0, 2, 40);
    } else if (this.gameState === 'CHAR_SELECT') {
      this.player.animator.update(dt, elapsed, {
        speed: 0,
        isRunning: false,
        isGrounded: true,
        verticalVelocity: 0
      });
      this.atmosphere.setCharacterPreviewLight(true, this.player.position);
      this.cameraCtrl.updateCharacterSelectPreview(this.player, elapsed);
      this._focusTarget.copy(this.player.position);
    } else if (this.gameState === 'PLAYING') {
      this.player.update(dt, elapsed, this.input, this.cameraCtrl.yaw);
      this._updateCombat(dt, elapsed);
      if (this.network.roomCode) {
        this._networkSnapshotTimer += dt;
        if (this._networkSnapshotTimer >= 0.066) {
          this._networkSnapshotTimer = 0;
          this.network.sendSnapshot(this.network.serializeLocalPlayerSnapshot({
            classId: this.player.state?.classId,
            position: this.player.position,
            rotationY: this.player.rotationY,
            speed: this.player.currentSpeed,
            isRunning: this.player.isRunning,
            isGrounded: this.player.isGrounded,
            isGuarding: this.player.isGuarding,
            isAttacking: this.player._attackActive,
            isMounted: Boolean(this.player.mountedHorse),
            equipped: this.player.state?.equipped
          }));
        }
      }
      this.cameraCtrl.updateGameplay(dt, this.player, this.input, this.settings);
      this._focusTarget.copy(this.player.position);

      this._updateInteractables();
      this.ui.updateHUD(
        this.player,
        this.player.getCurrentRegion(),
        this.time.getTimeLabel(),
        this.time.getFormattedClock(),
        this.cameraCtrl.yaw
      );
      this.ui.updateCombatTarget(this._findCombatTarget());

      // Otomatik kayıt (10 saniyede bir)
      this._autoSaveTimer += dt;
      if (this._autoSaveTimer >= 10) {
        this._autoSaveTimer = 0;
        this.saveProgress();
      }
    } else {
      // PAUSED / CHAR_PANEL / INVENTORY_PANEL: dünya ve arka plan ışıklandırması görünmeye devam eder
      this._focusTarget.copy(this.player.position);
      this.ui.updateHUD(
        this.player,
        this.player.getCurrentRegion(),
        this.time.getTimeLabel(),
        this.time.getFormattedClock(),
        this.cameraCtrl.yaw
      );
    }

    for (const remote of this.remotePlayers.values()) remote.update(dt, elapsed);
    const worldDt = ['PLAYING', 'MENU', 'CHAR_SELECT'].includes(this.gameState) ? dt : 0;
    this.world.update(worldDt, elapsed);
    this.atmosphere.update(dt, elapsed, this.time.timeOfDay, this._focusTarget);
    this.combatEffects.update(dt);
    this.engine.render();
    this.input.endFrame();
  }

  _handleShortcuts() {
    if (this.input.consumeJustPressed('Escape')) {
      if (this.ui.isSettingsOpen()) {
        this.ui.closeSettings();
        return;
      }
      if (this.gameState === 'PLAYING') {
        this._setGameState('PAUSED');
        return;
      }
      if (
        this.gameState === 'PAUSED' ||
        this.gameState === 'CHAR_PANEL' ||
        this.gameState === 'INVENTORY_PANEL' ||
        this.gameState === 'SHOP_PANEL'
      ) {
        this.resumePlaying();
        return;
      }
    }

    if (this.input.consumeJustPressed('KeyC')) {
      if (this.gameState === 'PLAYING') {
        this.ui.renderCharacterModal(this.player.state);
        this._setGameState('CHAR_PANEL');
      } else if (this.gameState === 'CHAR_PANEL') {
        this.resumePlaying();
      }
    }

    if (this.input.consumeJustPressed('KeyI')) {
      if (this.gameState === 'PLAYING') {
        this.ui.renderInventoryModal(this.player.state);
        this._setGameState('INVENTORY_PANEL');
      } else if (this.gameState === 'INVENTORY_PANEL') {
        this.resumePlaying();
      }
    }
  }

  _updateInteractables() {
    if (this.player.mountedHorse) {
      this.ui.setInteractPrompt('[E] Attan İn');
      if (this.input.consumeJustPressed('KeyE')) {
        this.player.dismountHorse();
        this.audio.playAnimalSound('horse');
        this.saveProgress();
      }
      return;
    }
    const nearest = this.world.getNearestInteractable(
      this.player.position.x,
      this.player.position.z
    );

    if (nearest) {
      const prompt = nearest.type === 'harvest' && !nearest.target.ready
        ? `${nearest.title}: ${Math.ceil(nearest.target.production)} sn içinde hazır`
        : nearest.prompt;
      this.ui.setInteractPrompt(prompt);
      if (this.input.consumeJustPressed('KeyE')) {
        if (nearest.type === 'campfire') {
          this.player.restAtShrine(nearest);
        } else if (nearest.type === 'signpost') {
          this.audio.playUIClick();
          this.ui.showToast(nearest.message);
        } else if (nearest.type === 'shop') {
          this.activeShop = nearest.shopkeeper;
          this.ui.renderShopModal(this.player.state, this.activeShop);
          this._setGameState('SHOP_PANEL');
        } else if (nearest.type === 'harvest') {
          if (!nearest.target.collect()) {
            this.ui.showToast(nearest.target.kind === 'chicken' ? 'Tavuk henüz yumurtlamadı.' : 'İneğin sütü henüz hazır değil.');
            return;
          }
          this.audio.playAnimalSound(nearest.target.kind);
          const result = this.player.collectItem(nearest.product);
          if (!result.ok) {
            nearest.target.ready = true;
            nearest.target.production = 0;
            this.ui.showToast('Çantan dolu. Önce yer aç.');
            return;
          }
          this.ui.showToast(`${result.item.name} çantana eklendi.`);
          this.saveProgress();
        } else if (nearest.type === 'mount') {
          if (this.player.mountHorse(nearest.horse)) {
            this.audio.playAnimalSound('horse');
            this.saveProgress();
          }
        }
      }
    } else {
      this.ui.setInteractPrompt(null);
    }
  }

  _updateCombat(dt, elapsed) {
    if (this.player.mountedHorse) {
      this.player.isGuarding = false;
      this.player.animator.setGuarding(false);
      return;
    }
    this.player.isGuarding = this.input.isMouseDown(2) && Boolean(this.player.state?.equipped?.shield);
    this.player.animator.setGuarding(this.player.isGuarding);
    for (const enemy of this.world.enemies) enemy.update(dt, elapsed, this.player, this.world.enemies);

    if (this.player.advanceCombat(dt)) {
      const forwardX = Math.sin(this.player.rotationY);
      const forwardZ = Math.cos(this.player.rotationY);
      for (const enemy of this.world.enemies) {
        if (!enemy.alive) continue;
        const dx = enemy.position.x - this.player.position.x;
        const dz = enemy.position.z - this.player.position.z;
        const distance = Math.hypot(dx, dz);
        const facing = (forwardX * dx + forwardZ * dz) / (distance || 1);
        if (distance <= 3.0 && facing > 0.12 && Math.abs(enemy.position.y - this.player.position.y) < 1.8) {
            this.player.resolveAttack(enemy, this.player._currentAttack);
        }
      }
    }

    if (!this.input.consumeJustPressed('Mouse0')) return;
    this.player.beginAttack();
  }

  _findCombatTarget() {
    let target = null;
    let bestDistance = 14;
    for (const enemy of this.world.enemies) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.position.x - this.player.position.x, enemy.position.z - this.player.position.z);
      if (distance < bestDistance) {
        target = enemy;
        bestDistance = distance;
      }
    }
    return target;
  }

  dispose() {
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this.player.animator.dispose();
    for (const enemy of this.world.enemies) enemy.animator.dispose();
    this.combatEffects.dispose();
    this.input.dispose();
    this.network.leaveRoom();
    for (const remote of this.remotePlayers.values()) remote.dispose();
    this.remotePlayers.clear();
    this.engine.dispose();
  }
}
