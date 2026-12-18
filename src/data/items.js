/**
 * Ekipman, tüketilebilir eşya ve ganimet veritabanı.
 * 7 ekipman yuvası: helmet, chest, gloves, boots, sword, shield, cape.
 */

export const EQUIPMENT_SLOTS = [
  { id: 'helmet', label: 'Kask' },
  { id: 'chest', label: 'Göğüs Zırhı' },
  { id: 'gloves', label: 'Eldiven' },
  { id: 'boots', label: 'Çizme' },
  { id: 'sword', label: 'Kılıç' },
  { id: 'shield', label: 'Kalkan' },
  { id: 'cape', label: 'Pelerin' }
];

export const FORGE_PROGRESSION = {
  sword: ['sword_simple', 'sword_steel', 'sword_fine', 'sword_ironborn_king', 'sword_legendary'],
  shield: ['shield_wood', 'shield_reinforced_wood', 'shield_metal', 'shield_royal_steel', 'shield_legendary']
};

export const FORGE_LEVEL_COSTS = [
  null,
  { gold: 55, materials: { material_iron_ingot: 1 } },
  { gold: 120, materials: { material_iron_ingot: 2, material_steel_ingot: 1 } },
  { gold: 230, materials: { material_steel_ingot: 2 } },
  { gold: 390, materials: { material_steel_ingot: 3, material_starsteel: 1 } }
];

export const ITEMS_DB = {
  // --- KILIÇLAR ---
  sword_simple: {
    id: 'sword_simple',
    name: 'Basit Kılıç',
    slot: 'sword',
    attack: 12,
    defense: 1,
    weight: 2.0,
    value: 25,
    rarity: 'common',
    visualVariant: 'simple',
    description: 'Köylülerin kendini savunmak için taşıdığı basit dövülmüş demir kılıç.'
  },
  sword_bandit: {
    id: 'sword_bandit',
    name: 'Haydut Palası',
    slot: 'sword',
    attack: 17,
    defense: 2,
    weight: 2.4,
    value: 48,
    rarity: 'common',
    visualVariant: 'simple',
    description: 'Ağır ağızlı, yakın dövüşte sert kesen kaba demir pala.'
  },
  sword_steel: {
    id: 'sword_steel',
    name: 'Çelik Kılıç',
    slot: 'sword',
    attack: 22,
    defense: 3,
    weight: 2.6,
    value: 75,
    rarity: 'uncommon',
    visualVariant: 'steel',
    description: 'Dengeli kabzası ve keskin ağzıyla güvenilir bir savaşçı kılıcı.'
  },
  sword_fine: {
    id: 'sword_fine',
    name: 'Kaliteli Kılıç',
    slot: 'sword',
    attack: 32,
    defense: 5,
    weight: 2.9,
    value: 160,
    rarity: 'rare',
    visualVariant: 'fine',
    description: 'Usta demircilerin elinden çıkmış, yivli namlulu şövalye uzun kılıcı.'
  },
  sword_ironborn_king: {
    id: 'sword_ironborn_king',
    name: 'Demir Hükümdar Kılıcı',
    slot: 'sword',
    attack: 46,
    defense: 8,
    weight: 3.4,
    value: 380,
    rarity: 'epic',
    visualVariant: 'masterwork',
    description: 'Kuzey tahtının efsanevi ustalıkla dövülmüş karanlık çelik kılıcı.'
  },
  sword_legendary: {
    id: 'sword_legendary', name: 'Efsanevi Demirdoğan', slot: 'sword', attack: 54, defense: 10,
    weight: 3.6, value: 520, rarity: 'epic', visualVariant: 'legendary',
    description: 'Külova ocaklarında son kez dövülmüş, usta işi bir savaş kılıcı.'
  },

  // --- KALKANLAR ---
  shield_wood: {
    id: 'shield_wood',
    name: 'Ahşap Kalkan',
    slot: 'shield',
    attack: 2,
    defense: 14,
    weight: 3.2,
    value: 45,
    rarity: 'common',
    visualVariant: 'wood',
    description: 'Demir çemberle güçlendirilmiş meşe yuvarlak kalkan.'
  },
  shield_reinforced_wood: {
    id: 'shield_reinforced_wood',
    name: 'Takviyeli Meşe Kalkan',
    slot: 'shield',
    attack: 3,
    defense: 20,
    weight: 3.8,
    value: 85,
    rarity: 'uncommon',
    visualVariant: 'wood_reinforced',
    description: 'Kalın demir göbekli ve çivili sınır muhafızı kalkanı.'
  },
  shield_metal: {
    id: 'shield_metal',
    name: 'Metal Kalkan',
    slot: 'shield',
    attack: 4,
    defense: 28,
    weight: 4.8,
    value: 140,
    rarity: 'rare',
    visualVariant: 'metal',
    description: 'Bordo hanedan arması taşıyan ağır çelik üçgen şövalye kalkanı.'
  },
  shield_royal_steel: {
    id: 'shield_royal_steel',
    name: 'Kale Muhafızı Kalkanı',
    slot: 'shield',
    attack: 5,
    defense: 36,
    weight: 5.2,
    value: 260,
    rarity: 'epic',
    visualVariant: 'royal',
    description: 'En sert balyoz darbelerini bile sönümleyen dövme kale kalkanı.'
  },
  shield_legendary: {
    id: 'shield_legendary', name: 'Demirdoğan Kalkanı', slot: 'shield', attack: 7, defense: 43,
    weight: 5.6, value: 460, rarity: 'epic', visualVariant: 'legendary',
    description: 'Katmanlı çelikten dövülmüş, koyu kırmızı kenarlı usta işi kalkan.'
  },

  // --- GÖĞÜS ZIRHLARI ---
  chest_linen_tunic: {
    id: 'chest_linen_tunic',
    name: 'Hafif Kıyafet',
    slot: 'chest',
    attack: 0,
    defense: 4,
    weight: 1.5,
    value: 15,
    rarity: 'common',
    visualVariant: 'linen',
    description: 'Kaba keten ve deri kemerden oluşan sade yolcu kıyafeti.'
  },
  chest_light_armor: {
    id: 'chest_light_armor',
    name: 'Hafif Zırh',
    slot: 'chest',
    attack: 0,
    defense: 16,
    weight: 5.5,
    value: 85,
    rarity: 'uncommon',
    visualVariant: 'light_armor',
    description: 'Perçinli deri plakalar ve örme zincir korumalı savaşçı zırhı.'
  },
  chest_chainmail: {
    id: 'chest_chainmail',
    name: 'Örme Zincir Zırh',
    slot: 'chest',
    attack: 0,
    defense: 24,
    weight: 8.2,
    value: 150,
    rarity: 'uncommon',
    visualVariant: 'light_armor',
    description: 'Sık halkalı demir zincir ve destekli omuzluklardan oluşan zırh.'
  },
  chest_heavy_plate: {
    id: 'chest_heavy_plate',
    name: 'Ağır Zırh',
    slot: 'chest',
    attack: 0,
    defense: 34,
    weight: 12.0,
    value: 240,
    rarity: 'rare',
    visualVariant: 'heavy_plate',
    description: 'Göğsü ve omuzları tamamen kaplayan sertleştirilmiş çelik plaka zırh.'
  },
  chest_warlord_plate: {
    id: 'chest_warlord_plate',
    name: 'Hükümdar Plaka Zırhı',
    slot: 'chest',
    attack: 4,
    defense: 46,
    weight: 13.5,
    value: 420,
    rarity: 'epic',
    visualVariant: 'heavy_plate',
    description: 'Altın süslemeli ve çift katmanlı savaş beyi göğüs zırhı.'
  },

  // --- KASKLAR ---
  helmet_iron_kettle: {
    id: 'helmet_iron_kettle',
    name: 'Demir Başlık',
    slot: 'helmet',
    attack: 0,
    defense: 9,
    weight: 2.1,
    value: 50,
    rarity: 'uncommon',
    visualVariant: 'kettle',
    description: 'Görüşü kapatmadan kılıç darbelerini savuşturan açık piyade miğferi.'
  },
  helmet_knight_great: {
    id: 'helmet_knight_great',
    name: 'Şövalye Miğferi',
    slot: 'helmet',
    attack: 0,
    defense: 18,
    weight: 3.6,
    value: 130,
    rarity: 'rare',
    visualVariant: 'greathelm',
    description: 'Dar göz yarıklı ve nefes delikli kapalı ağır şövalye miğferi.'
  },

  // --- ELDİVENLER ---
  gloves_leather_bracers: {
    id: 'gloves_leather_bracers',
    name: 'Deri Kolluk',
    slot: 'gloves',
    attack: 1,
    defense: 5,
    weight: 0.9,
    value: 30,
    rarity: 'common',
    visualVariant: 'leather',
    description: 'Bilekleri ve ön kolu koruyan kalınlaştırılmış kösele eldiven.'
  },
  gloves_steel_gauntlets: {
    id: 'gloves_steel_gauntlets',
    name: 'Çelik Eldiven',
    slot: 'gloves',
    attack: 3,
    defense: 11,
    weight: 1.8,
    value: 90,
    rarity: 'rare',
    visualVariant: 'steel',
    description: 'Eklemli çelik plakalardan oluşan ağır zırh eldiveni.'
  },

  // --- ÇİZMELER ---
  boots_leather_worn: {
    id: 'boots_leather_worn',
    name: 'Yıpranmış Çizme',
    slot: 'boots',
    attack: 0,
    defense: 3,
    weight: 1.1,
    value: 12,
    rarity: 'common',
    visualVariant: 'worn',
    description: 'Uzun yollara dayanıklı basit deri çizme.'
  },
  boots_reinforced: {
    id: 'boots_reinforced',
    name: 'Takviyeli Çizme',
    slot: 'boots',
    attack: 0,
    defense: 7,
    weight: 1.8,
    value: 45,
    rarity: 'uncommon',
    visualVariant: 'reinforced',
    description: 'Metal tokalı ve sert tabanlı asker çizmesi.'
  },
  boots_steel_greaves: {
    id: 'boots_steel_greaves',
    name: 'Çelik Dizlikli Çizme',
    slot: 'boots',
    attack: 0,
    defense: 13,
    weight: 3.1,
    value: 110,
    rarity: 'rare',
    visualVariant: 'greaves',
    description: 'Kaval kemiğini koruyan çelik zırhlı şövalye çizmesi.'
  },

  // --- PELERİNLER ---
  cape_traveler: {
    id: 'cape_traveler',
    name: 'Yolcu Pelerini',
    slot: 'cape',
    attack: 0,
    defense: 2,
    weight: 0.9,
    value: 35,
    rarity: 'common',
    visualVariant: 'crimson',
    description: 'Yağmur ve rüzgârdan koruyan kalın yün pelerin.'
  },
  cape_crimson: {
    id: 'cape_crimson',
    name: 'Bordo Şövalye Pelerini',
    slot: 'cape',
    attack: 0,
    defense: 4,
    weight: 1.2,
    value: 65,
    rarity: 'rare',
    visualVariant: 'crimson',
    description: 'Soğuk rüzgârlara dayanıklı ağır yün bordo pelerin.'
  },

  // --- TÜKETİLEBİLİR EŞYALAR ---
  potion_minor_heal: {
    id: 'potion_minor_heal',
    name: 'Şifalı Ot Karışımı',
    slot: 'consumable',
    attack: 0,
    defense: 0,
    healAmount: 45,
    weight: 0.4,
    value: 25,
    rarity: 'common',
    description: 'Kullanıldığında yaraları hızla sarar ve 45 HP yeniler.'
  },
  potion_major_heal: {
    id: 'potion_major_heal',
    name: 'Büyük Şifa İksiri',
    slot: 'consumable',
    attack: 0,
    defense: 0,
    healAmount: 100,
    weight: 0.5,
    value: 60,
    rarity: 'rare',
    description: 'Simyacıların hazırladığı yoğun iksir; 100 HP yeniler.'
  },
  food_bread: {
    id: 'food_bread', name: 'Köy Ekmeği', slot: 'consumable', attack: 0, defense: 0, healAmount: 18,
    weight: 0.5, value: 8, rarity: 'common', description: 'Taze pişmiş ekşi mayalı ekmek; 18 can yeniler.'
  },
  food_meat: {
    id: 'food_meat', name: 'Pişmiş Et', slot: 'consumable', attack: 0, defense: 0, healAmount: 32,
    weight: 0.8, value: 18, rarity: 'common', description: 'Ateşte kızarmış doyurucu et; 32 can yeniler.'
  },
  food_apple: {
    id: 'food_apple', name: 'Elma', slot: 'consumable', attack: 0, defense: 0, healAmount: 12,
    weight: 0.2, value: 5, rarity: 'common', description: 'Bahçeden toplanmış çıtır elma; 12 can yeniler.'
  },
  food_cheese: {
    id: 'food_cheese', name: 'Köy Peyniri', slot: 'consumable', attack: 0, defense: 0, healAmount: 22,
    weight: 0.4, value: 12, rarity: 'common', description: 'Taze inek sütünden yapılmış peynir; 22 can yeniler.'
  },
  food_roast_chicken: {
    id: 'food_roast_chicken', name: 'Pişmiş Tavuk', slot: 'consumable', attack: 0, defense: 0, healAmount: 42,
    weight: 0.7, value: 24, rarity: 'uncommon', description: 'Otlarla közlenmiş tavuk; 42 can yeniler.'
  },
  food_egg: {
    id: 'food_egg', name: 'Taze Yumurta', slot: 'consumable', attack: 0, defense: 0, healAmount: 10,
    weight: 0.1, value: 4, rarity: 'common', description: 'Kümesten yeni alınmış yumurta; 10 can yeniler.'
  },
  food_milk: {
    id: 'food_milk', name: 'Taze Süt', slot: 'consumable', attack: 0, defense: 0, healAmount: 16,
    weight: 0.4, value: 7, rarity: 'common', description: 'Çiftlikte sağılmış süt; 16 can yeniler.'
  },
  material_iron_ingot: {
    id: 'material_iron_ingot', name: 'Demir Külçesi', slot: 'material', attack: 0, defense: 0,
    weight: 1, value: 22, rarity: 'common', description: 'Demirci geliştirmeleri için işlenmiş demir.'
  },
  material_steel_ingot: {
    id: 'material_steel_ingot', name: 'Çelik Külçesi', slot: 'material', attack: 0, defense: 0,
    weight: 1.2, value: 48, rarity: 'uncommon', description: 'Usta işi silahlar için arıtılmış çelik.'
  },
  material_starsteel: {
    id: 'material_starsteel', name: 'Yıldız Çeliği', slot: 'material', attack: 0, defense: 0,
    weight: 0.8, value: 95, rarity: 'rare', description: 'Demirdoğan efsanelerinde geçen nadir dövme metali.'
  }
};

export function getItemById(id) {
  return id ? ITEMS_DB[id] || null : null;
}

export function computeEquipmentTotals(equippedMap) {
  let attack = 0;
  let defense = 0;
  let weight = 0;

  for (const slot of EQUIPMENT_SLOTS) {
    const item = getItemById(equippedMap?.[slot.id]);
    if (item) {
      attack += item.attack;
      defense += item.defense;
      weight += item.weight;
    }
  }

  return { attack, defense, weight: Math.round(weight * 10) / 10 };
}
