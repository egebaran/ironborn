/**
 * Başlangıç karakter sınıfları (A - Köylü, B - Savaşçı, C - Şövalye)
 * Her sınıfın başlangıç istatistikleri, ekipman yuvaları ve 3D görsel profili burada tanımlıdır.
 */

export const STARTER_CLASSES = {
  peasant: {
    id: 'peasant',
    code: 'A',
    name: 'KÖYLÜ',
    title: 'Zorlu Toprakların Oğlu',
    description:
      'Sıradan bir köylü olarak yola çıkarsın. Zırhsız ve hafif kıyafetlerle çeviksin ama savunman zayıf.',
    baseHp: 100,
    gold: 50,
    attributes: {
      strength: 6,
      endurance: 5,
      agility: 9,
      vitality: 6
    },
    equipped: {
      helmet: null,
      chest: 'chest_linen_tunic',
      gloves: null,
      boots: 'boots_leather_worn',
      sword: 'sword_simple',
      shield: null,
      cape: null
    },
    equipmentSummary: ['Basit Kılıç', 'Hafif Kıyafet', '50 Altın'],
    visualProfile: {
      skinTone: '#d4a682',
      tunicColor: '#6d5843',
      trouserColor: '#3a322a',
      metalColor: '#777e88',
      accentColor: '#8d7352',
      hasHair: true,
      hairColor: '#3d2a1c'
    }
  },

  warrior: {
    id: 'warrior',
    code: 'B',
    name: 'SAVAŞÇI',
    title: 'Sınır Boyu Paralı Askeri',
    description:
      'Savaş meydanlarında pişmiş dengeli bir savaşçı. Çelik kılıcı, hafif zırhı ve ahşap kalkanıyla hazırdır.',
    baseHp: 150,
    gold: 100,
    attributes: {
      strength: 10,
      endurance: 9,
      agility: 8,
      vitality: 10
    },
    equipped: {
      helmet: 'helmet_iron_kettle',
      chest: 'chest_light_armor',
      gloves: 'gloves_leather_bracers',
      boots: 'boots_reinforced',
      sword: 'sword_steel',
      shield: 'shield_wood',
      cape: null
    },
    equipmentSummary: ['Çelik Kılıç', 'Hafif Zırh', 'Ahşap Kalkan', '100 Altın'],
    visualProfile: {
      skinTone: '#c99873',
      tunicColor: '#483b32',
      trouserColor: '#2c2927',
      metalColor: '#8b939e',
      accentColor: '#5c2c2c',
      hasHair: false,
      hairColor: '#251d17'
    }
  },

  knight: {
    id: 'knight',
    code: 'C',
    name: 'ŞÖVALYE',
    title: 'Demir Yeminli Muhafız',
    description:
      'Ağır plaka zırhı, kaliteli şövalye kılıcı ve metal kalkanıyla en zorlu çarpışmalara göğüs gerer.',
    baseHp: 200,
    gold: 150,
    attributes: {
      strength: 12,
      endurance: 14,
      agility: 6,
      vitality: 14
    },
    equipped: {
      helmet: 'helmet_knight_great',
      chest: 'chest_heavy_plate',
      gloves: 'gloves_steel_gauntlets',
      boots: 'boots_steel_greaves',
      sword: 'sword_fine',
      shield: 'shield_metal',
      cape: 'cape_crimson'
    },
    equipmentSummary: ['Kaliteli Kılıç', 'Ağır Zırh', 'Metal Kalkan', '150 Altın'],
    visualProfile: {
      skinTone: '#c29574',
      tunicColor: '#23262d',
      trouserColor: '#1b1d22',
      metalColor: '#b3bac4',
      accentColor: '#7a1c24',
      hasHair: false,
      hairColor: '#1d1917'
    }
  }
};

export const STARTER_CLASS_LIST = [
  STARTER_CLASSES.peasant,
  STARTER_CLASSES.warrior,
  STARTER_CLASSES.knight
];

export function getXpRequiredForLevel(level) {
  if (level <= 1) return 0;
  if (level === 2) return 100;
  if (level === 3) return 250;
  // Sonraki seviyelerde artan eğri
  return Math.round(100 * Math.pow(level - 1, 1.65));
}
