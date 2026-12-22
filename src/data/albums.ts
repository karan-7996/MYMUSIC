export type SheetId = 'covers' | 'spines' | 'fix' | 'fix2';

export const SHEETS: Record<SheetId, [url: string, W: number, H: number]> = {
  covers: [
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010644_837e04ca-2418-45c1-b8e0-0233265c4cd5.png&w=1744&q=85',
    1744,
    2336,
  ],
  spines: [
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010738_a3e47ead-18f2-4974-9468-06d16a25edc5.png&w=2688&q=85',
    2688,
    1152,
  ],
  fix: [
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_010831_3ebb874b-93dc-433e-87ed-6299aba720f0.png&w=1520&q=85',
    1520,
    2688,
  ],
  fix2: [
    'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261029_092020_f96bc094-db7b-46de-9298-074a24e0a3b8.png&w=1520&q=85',
    1520,
    2688,
  ],
};

export type CropBox = [sheet: SheetId, x: number, y: number, w: number, h: number];

export const CROP: Record<string, CropBox> = {
  'spine-valley': ['spines', 266, 31, 189, 1089],
  'cover-valley': ['covers', 497, 72, 344, 659],
  'spine-bluehour': ['spines', 492, 31, 189, 1089],
  'cover-bluehour': ['covers', 914, 72, 342, 659],
  'spine-river': ['fix', 197, 54, 324, 2566],
  'cover-river': ['covers', 1332, 72, 344, 659],
  'spine-summer': ['spines', 937, 31, 188, 1089],
  'cover-summer': ['covers', 74, 813, 344, 676],
  'spine-green': ['spines', 1157, 31, 185, 1090],
  'cover-green': ['covers', 497, 815, 344, 674],
  'spine-noon': ['spines', 44, 32, 184, 1088],
  'cover-noon': ['covers', 74, 72, 347, 659],
  'spine-observer': ['fix2', 371, 15, 349, 2655],
  'cover-observer': ['covers', 915, 815, 342, 675],
  'spine-birds': ['spines', 1573, 31, 183, 1089],
  'cover-birds': ['covers', 1331, 815, 345, 675],
  'spine-storm': ['fix2', 808, 15, 347, 2656],
  'cover-storm': ['covers', 74, 1571, 345, 681],
  'spine-tide': ['spines', 2012, 31, 188, 1089],
  'cover-tide': ['covers', 496, 1577, 343, 678],
  'spine-war': ['spines', 2236, 31, 189, 1089],
  'cover-war': ['covers', 913, 1579, 343, 676],
  'spine-door': ['spines', 2462, 31, 188, 1089],
  'cover-door': ['covers', 1331, 1579, 344, 677],
};

export const BOOK_SPRITE_IDS = [
  'noon',
  'observer',
  'river',
  'valley',
  'birds',
  'storm',
  'green',
  'bluehour',
  'summer',
  'tide',
  'war',
  'door',
] as const;

export function getCropStyle(key: string): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  const box = CROP[key] ?? CROP['cover-noon'];
  const [sheetId, x, y, w, h] = box;
  const [url, W, H] = SHEETS[sheetId];
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${(W / w) * 100}% ${(H / h) * 100}%`,
    backgroundPosition: `${(x / (W - w)) * 100}% ${(y / (H - h)) * 100}%`,
  };
}

export interface AlbumBook {
  id: string;
  spriteId: string;
  title: string;
  subtitle: string;
  meta: string;
  /** Which Record Wall category filter opens when selecting this book */
  wallCategory: string;
}

/** Starter books when signed out — strictly matching the real albums only */
export const ALBUM_BOOKS: AlbumBook[] = [
  {
    id: 'lover',
    spriteId: 'noon',
    title: 'Lover',
    subtitle: '2 Songs',
    meta: 'कहते हैं हनुमान · हे महावीर करो कल्याण',
    wallCategory: 'Lover',
  },
  {
    id: 'second',
    spriteId: 'observer',
    title: 'Second',
    subtitle: '3 Songs',
    meta: 'मुझे तूने मालिक · Teri Marzi Ka Gulam · Ye Chamak Ye Dhamak',
    wallCategory: 'Second',
  },
];
