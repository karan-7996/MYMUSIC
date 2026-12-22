export type PlainMotif = 'rings' | 'stripes' | 'sun' | 'dots' | 'wave';
export type RecordCategory = string;

export const RECORD_CATEGORIES: Array<'All' | RecordCategory> = ['All', 'Lover', 'Second'];

export interface AlbumRecord {
  id: string;
  title: string;
  artist: string;
  category: RecordCategory;
  albumId?: string;
  liked?: boolean;
  isCustom?: boolean;
  year: number;
  color: string;
  grade: string;
  firstTrack: string;
  youtubeId: string;
  cover?: string;
  isVideoThumb?: boolean;
  motif?: PlainMotif;
  illustrated: boolean;
  wallIndex: number;
  shelfIndex: number;
  spineHeight: number;
  tilt: number;
  textColor: string;
  motifColor: string;
}

export const ROOM_PHOTO_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261130_090202_4d0fafbd-23da-4c57-9c79-70ab572912b6.png&w=2400&q=88';

export const AVATAR_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261130_091142_4df1dac5-3f19-4814-8d95-b9e4deee83cf.png&w=160&q=88';

export const SHELF_RECORDS: AlbumRecord[] = [
  // Category: Lover
  {
    id: 'yt-hanuman',
    title: 'कहते हैं हनुमान',
    artist: 'Lover',
    category: 'Lover',
    year: 2024,
    color: '#c84b31',
    grade: 'YouTube',
    firstTrack: 'कहते हैं हनुमान',
    youtubeId: 'f6S8R4DfIDY',
    cover: 'https://i.ytimg.com/vi/f6S8R4DfIDY/hqdefault.jpg',
    isVideoThumb: true,
    motif: 'sun',
    illustrated: true,
    wallIndex: 0,
    shelfIndex: 0,
    spineHeight: 112,
    tilt: -0.5,
    textColor: '#f6f3ec',
    motifColor: 'rgb(220, 118, 96)',
  },
  {
    id: 'yt-mahaveer',
    title: 'हे महावीर करो कल्याण',
    artist: 'Lover',
    category: 'Lover',
    year: 2024,
    color: '#8f241f',
    grade: 'YouTube',
    firstTrack: 'हे महावीर करो कल्याण',
    youtubeId: '0LHzoW8weoY',
    cover: 'https://i.ytimg.com/vi/0LHzoW8weoY/hqdefault.jpg',
    isVideoThumb: true,
    motif: 'rings',
    illustrated: true,
    wallIndex: 1,
    shelfIndex: 1,
    spineHeight: 108,
    tilt: 0.4,
    textColor: '#f6f3ec',
    motifColor: 'rgb(172, 74, 68)',
  },

  // Category: Second
  {
    id: 'yt-shukriya',
    title: 'मुझे तूने मालिक बहुत कुछ दिया है तेरा शुक्रिया है',
    artist: 'Second',
    category: 'Second',
    year: 2024,
    color: '#2c6e6a',
    grade: 'YouTube',
    firstTrack: 'मुझे तूने मालिक बहुत कुछ दिया है तेरा शुक्रिया है',
    youtubeId: 'ITTVdt26AEQ',
    cover: 'https://i.ytimg.com/vi/ITTVdt26AEQ/hqdefault.jpg',
    isVideoThumb: true,
    motif: 'wave',
    illustrated: true,
    wallIndex: 2,
    shelfIndex: 2,
    spineHeight: 114,
    tilt: -0.25,
    textColor: '#f6f3ec',
    motifColor: 'rgb(84, 146, 142)',
  },
  {
    id: 'yt-teri-marzi',
    title: 'Teri Marzi Ka Gulam',
    artist: 'Second',
    category: 'Second',
    year: 2024,
    color: '#24325c',
    grade: 'YouTube',
    firstTrack: 'Teri Marzi Ka Gulam',
    youtubeId: 'u-0srpo4i1g',
    cover: 'https://i.ytimg.com/vi/u-0srpo4i1g/hqdefault.jpg',
    isVideoThumb: true,
    motif: 'dots',
    illustrated: true,
    wallIndex: 3,
    shelfIndex: 3,
    spineHeight: 106,
    tilt: 0.55,
    textColor: '#f6f3ec',
    motifColor: 'rgb(74, 92, 140)',
  },
  {
    id: 'yt-ye-chamak',
    title: 'Ye Chamak Ye Dhamak',
    artist: 'Second',
    category: 'Second',
    year: 2024,
    color: '#9a6d18',
    grade: 'YouTube',
    firstTrack: 'Ye Chamak Ye Dhamak',
    youtubeId: '0CDzccWQVbs',
    cover: 'https://i.ytimg.com/vi/0CDzccWQVbs/hqdefault.jpg',
    isVideoThumb: true,
    motif: 'stripes',
    illustrated: true,
    wallIndex: 4,
    shelfIndex: 4,
    spineHeight: 110,
    tilt: -0.4,
    textColor: '#f6f3ec',
    motifColor: 'rgb(184, 144, 62)',
  },
];

export const WALL_RECORDS: AlbumRecord[] = SHELF_RECORDS;
