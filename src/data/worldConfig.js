/**
 * IRONBORN açık dünya harita yapılandırması.
 * Yeni bölgeler, tüccarlar, gizli sandıklar ve ganimet noktaları buradan tanımlanır.
 */

export const WORLD_CONFIG = {
  size: 280,
  halfSize: 140,
  playableHalfSize: 126,
  defaultSpawn: { x: 0, z: 68, yaw: Math.PI },
  previewPedestal: { x: 0, z: 68 }
};

export const REGIONS = [
  {
    id: 'village',
    name: 'Külova Köyü',
    subtitle: 'Güvenli Sığınak',
    center: { x: 0, z: 68 },
    radius: 34,
    elevationOffset: 0,
    color: '#c9a24d',
    icon: 'village'
  },
  {
    id: 'forest',
    name: 'Karanlık Koruluk',
    subtitle: 'Sisli Kadim Orman',
    center: { x: -56, z: 6 },
    radius: 42,
    elevationOffset: 1.5,
    color: '#4e7a52',
    icon: 'forest'
  },
  {
    id: 'bandit_camp',
    name: 'Haydut Kampı',
    subtitle: 'Tehlikeli Bölge',
    center: { x: 64, z: 12 },
    radius: 26,
    elevationOffset: 2.0,
    color: '#b85c38',
    icon: 'camp'
  },
  {
    id: 'old_castle',
    name: 'Eski Kale',
    subtitle: 'Terk Edilmiş Hisar',
    center: { x: 0, z: -48 },
    radius: 32,
    elevationOffset: 8.5,
    color: '#8f98a6',
    icon: 'castle'
  },
  {
    id: 'boss_arena',
    name: 'Demir Taht Alanı',
    subtitle: 'Kuzey Savaş Alanı',
    center: { x: 0, z: -104 },
    radius: 24,
    elevationOffset: 10.5,
    color: '#9e2530',
    icon: 'boss'
  }
];

export const ROAD_SEGMENTS = [
  { ax: 0, az: 78, bx: 0, bz: 30, width: 5.2 },
  { ax: 0, az: 30, bx: -6, bz: 0, width: 4.8 },
  { ax: -6, az: 0, bx: 0, bz: -24, width: 4.8 },
  { ax: 0, az: -24, bx: 0, bz: -52, width: 5.5 },
  { ax: 0, az: -62, bx: 0, bz: -92, width: 4.6 },
  { ax: -4, az: 52, bx: -34, bz: 32, width: 4.0 },
  { ax: -34, az: 32, bx: -56, bz: 6, width: 3.8 },
  { ax: 2, az: 34, bx: 36, bz: 22, width: 3.8 },
  { ax: 36, az: 22, bx: 60, bz: 12, width: 3.8 }
];

export const INTERACTABLES_CONFIG = [
  {
    id: 'shrine_village_campfire',
    type: 'campfire',
    regionId: 'village',
    title: 'Köy Ocağı',
    prompt: '[E] Dinlen ve Oyunu Kaydet',
    x: 6.5,
    z: 65,
    radius: 3.4
  },
  {
    id: 'sign_village_crossroads',
    type: 'signpost',
    regionId: 'village',
    title: 'Yol Tabelası',
    prompt: '[E] Yön Tabelasını Oku',
    message: 'Kuzey: Eski Kale & Demir Taht | Batı: Karanlık Koruluk | Doğu: Haydut Kampı',
    x: -4.8,
    z: 48,
    radius: 3.0
  },
  {
    id: 'shrine_castle_courtyard',
    type: 'campfire',
    regionId: 'old_castle',
    title: 'Kale Sığınağı',
    prompt: '[E] Dinlen ve Kayıt Noktası Belirle',
    x: -8,
    z: -48,
    radius: 3.4
  }
];

export const NPCS_CONFIG = [
  {
    id: 'npc_merchant_baran',
    name: 'Tüccar Baran',
    role: 'Seyyar Tüccar',
    shopType: 'merchant',
    x: 7.5,
    z: 71.5,
    yaw: -2.2,
    radius: 3.2,
    stock: [
      'potion_minor_heal',
      'potion_major_heal',
      'cape_traveler',
      'cape_crimson',
      'gloves_leather_bracers',
      'boots_reinforced',
      'shield_wood',
      'chest_light_armor'
    ]
  },
  {
    id: 'npc_blacksmith_kaan',
    name: 'Demirci Kaan',
    role: 'Usta Silah & Zırh Demircisi',
    shopType: 'blacksmith',
    x: -9.5,
    z: 64.5,
    yaw: 1.2,
    radius: 3.3,
    stock: [
      'sword_steel',
      'sword_fine',
      'shield_reinforced_wood',
      'shield_metal',
      'helmet_iron_kettle',
      'helmet_knight_great',
      'chest_chainmail',
      'chest_heavy_plate',
      'gloves_steel_gauntlets',
      'boots_steel_greaves',
      'material_iron_ingot',
      'material_steel_ingot',
      'material_starsteel'
    ]
  },
  {
    id: 'npc_innkeeper_leyla',
    name: 'Han Sahibi Leyla',
    role: 'Han ve Yiyecek Tezgâhı',
    shopType: 'food',
    x: 11.2,
    z: 62.2,
    yaw: -0.5,
    radius: 3.1,
    stock: ['food_bread', 'food_meat', 'food_apple', 'food_cheese', 'food_roast_chicken', 'food_egg', 'food_milk']
  }
];

export const CHESTS_CONFIG = [
  {
    id: 'chest_forest_hidden',
    title: 'Orman Gizli Sandığı',
    x: -69,
    z: 14,
    gold: 65,
    items: ['potion_minor_heal', 'cape_traveler']
  },
  {
    id: 'chest_camp_loot',
    title: 'Haydut Ganimet Sandığı',
    x: 71,
    z: 11,
    gold: 95,
    items: ['sword_steel', 'potion_minor_heal']
  },
  {
    id: 'chest_castle_vault',
    title: 'Eski Kale Zırh Sandığı',
    x: 13,
    z: -57,
    gold: 140,
    items: ['helmet_knight_great', 'potion_major_heal']
  },
  {
    id: 'chest_boss_relic',
    title: 'Kuzey Hazine Sandığı',
    x: -11,
    z: -114,
    gold: 220,
    items: ['shield_royal_steel', 'potion_major_heal']
  }
];
