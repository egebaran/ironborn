/**
 * 5 farklı düşman türü, davranış parametreleri, ödülleri ve harita yerleşimleri.
 * 1. Haydut (Kolay), 2. Asker (Orta), 3. Ağır Zırhlı Şövalye (Zor), 4. Komutan (Güçlü), 5. Boss (Çok Güçlü).
 */

export const ENEMY_ARCHETYPES = {
  bandit: {
    id: 'bandit',
    name: 'Haydut',
    tierLabel: 'Kolay',
    maxHp: 75,
    damage: 14,
    defense: 4,
    moveSpeed: 3.7,
    attackRange: 2.3,
    aggroRadius: 15,
    leashRadius: 28,
    attackCooldown: 1.5,
    windupTime: 0.48,
    blockChance: 0.2,
    xpReward: 35,
    goldMin: 12,
    goldMax: 24,
    lootTable: [
      { itemId: 'potion_minor_heal', chance: 0.45 },
      { itemId: 'sword_bandit', chance: 0.3 },
      { itemId: 'gloves_leather_bracers', chance: 0.25 }
    ],
    scale: 0.98,
    equipped: {
      helmet: null,
      chest: 'chest_linen_tunic',
      gloves: 'gloves_leather_bracers',
      boots: 'boots_leather_worn',
      sword: 'sword_bandit',
      shield: null,
      cape: null
    },
    visualProfile: {
      skinTone: '#b98968',
      tunicColor: '#4c3a2b',
      trouserColor: '#28231e',
      metalColor: '#6d727a',
      accentColor: '#6f3228',
      hasHair: true,
      hairColor: '#241b15'
    }
  },

  soldier: {
    id: 'soldier',
    name: 'Asker',
    tierLabel: 'Orta',
    maxHp: 125,
    damage: 20,
    defense: 11,
    moveSpeed: 3.9,
    attackRange: 2.4,
    aggroRadius: 16,
    leashRadius: 30,
    attackCooldown: 1.35,
    windupTime: 0.44,
    blockChance: 0.42,
    xpReward: 70,
    goldMin: 26,
    goldMax: 44,
    lootTable: [
      { itemId: 'potion_minor_heal', chance: 0.5 },
      { itemId: 'sword_steel', chance: 0.25 },
      { itemId: 'shield_wood', chance: 0.25 },
      { itemId: 'helmet_iron_kettle', chance: 0.22 }
    ],
    scale: 1.0,
    equipped: {
      helmet: 'helmet_iron_kettle',
      chest: 'chest_light_armor',
      gloves: 'gloves_leather_bracers',
      boots: 'boots_reinforced',
      sword: 'sword_steel',
      shield: 'shield_wood',
      cape: null
    },
    visualProfile: {
      skinTone: '#c39472',
      tunicColor: '#3f3832',
      trouserColor: '#252629',
      metalColor: '#8d949e',
      accentColor: '#5e2328',
      hasHair: false,
      hairColor: '#1f1916'
    }
  },

  heavy_knight: {
    id: 'heavy_knight',
    name: 'Ağır Zırhlı Şövalye',
    tierLabel: 'Zor',
    maxHp: 210,
    damage: 28,
    defense: 22,
    moveSpeed: 3.4,
    attackRange: 2.55,
    aggroRadius: 17,
    leashRadius: 32,
    attackCooldown: 1.45,
    windupTime: 0.48,
    blockChance: 0.58,
    xpReward: 135,
    goldMin: 55,
    goldMax: 85,
    lootTable: [
      { itemId: 'potion_major_heal', chance: 0.45 },
      { itemId: 'chest_chainmail', chance: 0.3 },
      { itemId: 'shield_metal', chance: 0.25 },
      { itemId: 'gloves_steel_gauntlets', chance: 0.25 }
    ],
    scale: 1.06,
    equipped: {
      helmet: 'helmet_knight_great',
      chest: 'chest_heavy_plate',
      gloves: 'gloves_steel_gauntlets',
      boots: 'boots_steel_greaves',
      sword: 'sword_fine',
      shield: 'shield_metal',
      cape: null
    },
    visualProfile: {
      skinTone: '#b88b6a',
      tunicColor: '#1f2228',
      trouserColor: '#191b20',
      metalColor: '#98a1ad',
      accentColor: '#691b22',
      hasHair: false,
      hairColor: '#181412'
    }
  },

  commander: {
    id: 'commander',
    name: 'Kale Komutanı',
    tierLabel: 'Güçlü',
    maxHp: 310,
    damage: 36,
    defense: 28,
    moveSpeed: 4.1,
    attackRange: 2.65,
    aggroRadius: 19,
    leashRadius: 34,
    attackCooldown: 1.2,
    windupTime: 0.4,
    blockChance: 0.65,
    xpReward: 240,
    goldMin: 95,
    goldMax: 145,
    lootTable: [
      { itemId: 'potion_major_heal', chance: 0.7 },
      { itemId: 'sword_fine', chance: 0.45 },
      { itemId: 'chest_heavy_plate', chance: 0.35 },
      { itemId: 'cape_crimson', chance: 0.4 }
    ],
    scale: 1.12,
    equipped: {
      helmet: 'helmet_knight_great',
      chest: 'chest_heavy_plate',
      gloves: 'gloves_steel_gauntlets',
      boots: 'boots_steel_greaves',
      sword: 'sword_fine',
      shield: 'shield_royal_steel',
      cape: 'cape_crimson'
    },
    visualProfile: {
      skinTone: '#bd9070',
      tunicColor: '#25171a',
      trouserColor: '#18181d',
      metalColor: '#b7bec9',
      accentColor: '#8d1c26',
      hasHair: false,
      hairColor: '#151210'
    }
  },

  boss: {
    id: 'boss',
    name: 'Demir Hükümdar Malakor',
    tierLabel: 'BOSS',
    isBoss: true,
    maxHp: 620,
    damage: 48,
    defense: 34,
    moveSpeed: 4.0,
    attackRange: 3.1,
    aggroRadius: 23,
    leashRadius: 32,
    attackCooldown: 1.15,
    windupTime: 0.45,
    blockChance: 0.55,
    xpReward: 600,
    goldMin: 320,
    goldMax: 420,
    lootTable: [
      { itemId: 'sword_ironborn_king', chance: 1.0 },
      { itemId: 'chest_warlord_plate', chance: 0.75 },
      { itemId: 'potion_major_heal', chance: 1.0 }
    ],
    scale: 1.28,
    equipped: {
      helmet: 'helmet_knight_great',
      chest: 'chest_warlord_plate',
      gloves: 'gloves_steel_gauntlets',
      boots: 'boots_steel_greaves',
      sword: 'sword_ironborn_king',
      shield: 'shield_royal_steel',
      cape: 'cape_crimson'
    },
    visualProfile: {
      skinTone: '#a57c62',
      tunicColor: '#151115',
      trouserColor: '#121216',
      metalColor: '#565d68',
      accentColor: '#9e1c28',
      hasHair: false,
      hairColor: '#100d0c'
    }
  }
};

export const ENEMY_SPAWNS = [
  // Karanlık Koruluk - Haydutlar
  { id: 'spawn_forest_1', archetype: 'bandit', x: -42, z: 16, patrolRadius: 7 },
  { id: 'spawn_forest_2', archetype: 'bandit', x: -62, z: -2, patrolRadius: 8 },
  { id: 'spawn_forest_3', archetype: 'bandit', x: -52, z: 22, patrolRadius: 6 },

  // Haydut Kampı - Haydutlar + Asker
  { id: 'spawn_camp_1', archetype: 'bandit', x: 56, z: 15, patrolRadius: 6 },
  { id: 'spawn_camp_2', archetype: 'bandit', x: 68, z: 8, patrolRadius: 6 },
  { id: 'spawn_camp_3', archetype: 'soldier', x: 63, z: 18, patrolRadius: 5 },

  // Eski Kale Yaklaşımı & Avlu - Askerler, Ağır Zırhlı Şövalyeler & Komutan
  { id: 'spawn_castle_gate_1', archetype: 'soldier', x: -6, z: -22, patrolRadius: 5 },
  { id: 'spawn_castle_gate_2', archetype: 'soldier', x: 6, z: -22, patrolRadius: 5 },
  { id: 'spawn_castle_court_1', archetype: 'heavy_knight', x: -9, z: -42, patrolRadius: 5 },
  { id: 'spawn_castle_court_2', archetype: 'heavy_knight', x: 9, z: -42, patrolRadius: 5 },
  { id: 'spawn_castle_cmd', archetype: 'commander', x: 0, z: -56, patrolRadius: 4 },

  // Demir Taht Alanı - Boss
  { id: 'spawn_boss_malakor', archetype: 'boss', x: 0, z: -106, patrolRadius: 4 }
];
