import type { RecordCategory } from './records';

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

export function getCropStyle(key: string): {
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
} {
  const [sheetId, x, y, w, h] = CROP[key];
  const [url, W, H] = SHEETS[sheetId];
  return {
    backgroundImage: `url("${url}")`,
    backgroundSize: `${(W / w) * 100}% ${(H / h) * 100}%`,
    backgroundPosition: `${(x / (W - w)) * 100}% ${(y / (H - h)) * 100}%`,
  };
}

export type ShelfTabId = 'ALL' | 'LOVER' | 'SECOND' | 'BHAJAN' | 'POP';

export const SHELF_TABS: Array<{ id: ShelfTabId; label: string }> = [
  { id: 'ALL', label: 'All / すべて' },
  { id: 'LOVER', label: 'Lover' },
  { id: 'SECOND', label: 'Second' },
  { id: 'BHAJAN', label: 'Bhajan' },
  { id: 'POP', label: 'Pop' },
];

export interface AlbumBook {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  tab: Exclude<ShelfTabId, 'ALL'>;
  /** Which Record Wall category filter opens when selecting this book */
  wallCategory: 'All' | RecordCategory;
}

/** 12 3D VHS album books on the endless shelf, ordered symmetrically around index 5 (Lover) */
export const ALBUM_BOOKS: AlbumBook[] = [
  {
    id: 'valley',
    title: 'Bhajan Classics',
    subtitle: 'BHAJAN / भजन संग्रह',
    meta: '5 Songs · Opens Full Wall',
    tab: 'BHAJAN',
    wallCategory: 'All',
  },
  {
    id: 'bluehour',
    title: 'Evening Pop',
    subtitle: 'POP / शाम के गीत',
    meta: 'All Collection · Ready for Links',
    tab: 'POP',
    wallCategory: 'All',
  },
  {
    id: 'river',
    title: 'Second Collection',
    subtitle: 'SECOND / दूसरा एल्बम',
    meta: '3 Songs · मुझे तूने मालिक, Teri Marzi, Ye Chamak',
    tab: 'SECOND',
    wallCategory: 'Second',
  },
  {
    id: 'summer',
    title: 'Golden Hits',
    subtitle: 'POP / सुनहरे गीत',
    meta: 'All Collection · Ready for Links',
    tab: 'POP',
    wallCategory: 'All',
  },
  {
    id: 'green',
    title: 'Morning Prayers',
    subtitle: 'BHAJAN / सुबह का भजन',
    meta: 'Lover Shelf · 2 Songs',
    tab: 'BHAJAN',
    wallCategory: 'Lover',
  },
  {
    id: 'noon',
    title: 'Lover',
    subtitle: 'LOVER / कहते हैं हनुमान · हे महावीर',
    meta: '2 YouTube Songs',
    tab: 'LOVER',
    wallCategory: 'Lover',
  },
  {
    id: 'observer',
    title: 'Second',
    subtitle: 'SECOND / मुझे तूने मालिक · Teri Marzi · Ye Chamak',
    meta: '3 YouTube Songs',
    tab: 'SECOND',
    wallCategory: 'Second',
  },
  {
    id: 'birds',
    title: 'All Songs',
    subtitle: 'ALL / सभी गीत संग्रह',
    meta: '5 YouTube Songs',
    tab: 'BHAJAN',
    wallCategory: 'All',
  },
  {
    id: 'storm',
    title: 'Midnight Moods',
    subtitle: 'LOVER / रात के गीत',
    meta: 'Lover Shelf · 2 Songs',
    tab: 'LOVER',
    wallCategory: 'Lover',
  },
  {
    id: 'tide',
    title: 'Acoustic Waves',
    subtitle: 'POP / ध्वनि तरंगें',
    meta: 'All Collection · Ready for Links',
    tab: 'POP',
    wallCategory: 'All',
  },
  {
    id: 'war',
    title: 'Devotional',
    subtitle: 'BHAJAN / भक्ति संगीत',
    meta: 'Second Shelf · 3 Songs',
    tab: 'BHAJAN',
    wallCategory: 'Second',
  },
  {
    id: 'door',
    title: 'Open Archive',
    subtitle: 'POP / पूरा संग्रह',
    meta: '5 YouTube Songs',
    tab: 'POP',
    wallCategory: 'All',
  },
];
