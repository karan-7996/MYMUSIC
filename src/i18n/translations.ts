export type LangCode = 'en' | 'gu' | 'hi';

export const LANG_OPTIONS: Array<{ code: LangCode; short: string; name: string }> = [
  { code: 'en', short: 'EN', name: 'English' },
  { code: 'gu', short: 'ગુ', name: 'ગુજરાતી' },
  { code: 'hi', short: 'हि', name: 'हिन्दी' },
];

export interface Translations {
  // Brand & common
  brandTitle: string;
  brandSubtitle: string;
  wall: string;
  shelf: string;
  back: string;
  login: string;
  library: string;
  open: string;
  play: string;
  pause: string;
  cancel: string;
  delete: string;
  create: string;
  all: string;
  liked: string;
  songSingular: string;
  songPlural: string;
  albumSingular: string;
  albumPlural: string;

  // Shelf Hero
  selectAlbumToOpen: string;
  noAlbumsYet: string;
  createAlbum: string;
  emptyAlbumMeta: string;

  // Record Wall
  guest: string;
  loginAddSongs: string;
  manageLibrary: string;
  pullRecordHint: string;
  noSongsInAlbum: (album: string) => string;
  addSongBtn: string;
  noNotifications: string;
  weatherLabel: string;

  // Library Modal
  personalLibraryTag: string;
  albumsAndSongs: string;
  loginWithEmail: string;
  enterEmailHeading: string;
  emailHelperText: string;
  continueBtn: string;
  savedOnDevice: string;
  jsonActive: string;
  switchAccount: string;
  tabAddSong: string;
  tabAlbums: string;
  tabSongs: string;
  quickStart: string;
  starterBannerText: string;
  loadStarterBtn: string;
  youtubeLinkLabel: string;
  invalidYoutubeUrl: string;
  duplicateLinkMsg: (album: string, title: string) => string;
  readyId: (id: string) => string;
  uniqueLinkVerified: string;
  songTitleLabel: string;
  songTitlePlaceholder: string;
  albumLabel: string;
  createAlbumInline: string;
  createAlbumFirstHint: string;
  addSongToAlbumBtn: string;
  newAlbumPlaceholder: string;
  noAlbumsHint: string;
  emptyAlbumLockHint: string;
  noSongsInFilter: string;
  confirmDeleteTag: string;
  confirmDeleteAlbum: (name: string) => string;
  confirmDeleteSong: (title: string) => string;
  confirmDeleteAlbumDesc: string;
  confirmDeleteSongDesc: (album: string) => string;
  changePhoto: string;
  removePhoto: string;
  photoUpdated: string;
  photoRemoved: string;
}

export const TRANSLATIONS: Record<LangCode, Translations> = {
  en: {
    brandTitle: 'Record Wall',
    brandSubtitle: 'MUSIC ARCHIVE',
    wall: 'WALL',
    shelf: 'SHELF',
    back: 'BACK',
    login: 'LOGIN',
    library: 'LIBRARY',
    open: 'OPEN',
    play: 'PLAY',
    pause: 'PAUSE',
    cancel: 'Cancel',
    delete: 'Delete',
    create: 'Create',
    all: 'All',
    liked: 'Liked',
    songSingular: 'SONG',
    songPlural: 'SONGS',
    albumSingular: 'ALBUM',
    albumPlural: 'ALBUMS',

    selectAlbumToOpen: 'SELECT AN ALBUM TO OPEN',
    noAlbumsYet: 'No albums yet',
    createAlbum: 'Create Album',
    emptyAlbumMeta: 'Empty album — add songs in Library',

    guest: 'Guest',
    loginAddSongs: 'Login / Add Songs',
    manageLibrary: 'Manage Library',
    pullRecordHint: 'Pull a record from the shelf',
    noSongsInAlbum: (album) => `No songs in "${album}" yet`,
    addSongBtn: '+ Add Song',
    noNotifications: 'No new notifications',
    weatherLabel: 'Little bit cloudy',

    personalLibraryTag: 'PERSONAL JSON LIBRARY',
    albumsAndSongs: 'Albums & Songs',
    loginWithEmail: 'LOGIN WITH EMAIL',
    enterEmailHeading: 'Enter your email to start',
    emailHelperText:
      'No password or login popup needed. A personal JSON file is created automatically for your email so you can create albums, add YouTube songs (in English, Gujarati, Hindi, or any language), and save likes.',
    continueBtn: 'Continue',
    savedOnDevice: 'Saved on this device',
    jsonActive: 'JSON active',
    switchAccount: 'Switch',
    tabAddSong: 'Add Song',
    tabAlbums: 'Albums',
    tabSongs: 'Songs',
    quickStart: 'Quick Start',
    starterBannerText:
      'Your JSON library is ready. Load the 2 starter albums (Lover & Second) with 5 songs, or create your own album first.',
    loadStarterBtn: 'Load 5 Starter Songs',
    youtubeLinkLabel: 'YouTube Link',
    invalidYoutubeUrl: 'Please enter a valid YouTube link (watch, youtu.be, shorts, or embed).',
    duplicateLinkMsg: (album, title) =>
      `This link is already added in "${album}" (${title}) — duplicate links are not allowed.`,
    readyId: (id) => `Ready · ID ${id}`,
    uniqueLinkVerified: 'Unique link verified',
    songTitleLabel: 'Song Title',
    songTitlePlaceholder: 'English, ગુજરાતી, हिन्दी, or any language',
    albumLabel: 'Album',
    createAlbumInline: '+ Create Album',
    createAlbumFirstHint: 'First create an album in the Albums tab.',
    addSongToAlbumBtn: 'Add Song to Album',
    newAlbumPlaceholder: 'New album name (e.g. Bhajan, Pop, Gujarati)',
    noAlbumsHint: 'No albums yet. Create your first album above.',
    emptyAlbumLockHint: 'Lock icon = albums can only be deleted when empty (0 songs).',
    noSongsInFilter: 'No songs in this filter.',
    confirmDeleteTag: 'Confirm Delete',
    confirmDeleteAlbum: (name) => `Delete album "${name}"?`,
    confirmDeleteSong: (title) => `Remove "${title}"?`,
    confirmDeleteAlbumDesc: 'This empty album will be removed from your JSON library.',
    confirmDeleteSongDesc: (album) => `This song will be removed from "${album}".`,
    changePhoto: 'Change profile photo',
    removePhoto: 'Remove photo',
    photoUpdated: 'Profile photo saved in your JSON library.',
    photoRemoved: 'Profile photo removed.',
  },

  gu: {
    brandTitle: 'રેકોર્ડ વોલ',
    brandSubtitle: 'MUSIC ARCHIVE',
    wall: 'વોલ',
    shelf: 'શેલ્ફ',
    back: 'પાછા',
    login: 'લોગિન',
    library: 'લાઈબ્રેરી',
    open: 'ખોલો',
    play: 'પ્લે',
    pause: 'પોઝ',
    cancel: 'રદ કરો',
    delete: 'ડિલીટ',
    create: 'બનાવો',
    all: 'બધા',
    liked: 'લાઈક',
    songSingular: 'ગીત',
    songPlural: 'ગીતો',
    albumSingular: 'આલ્બમ',
    albumPlural: 'આલ્બમ',

    selectAlbumToOpen: 'ખોલવા માટે કોઈ આલ્બમ પસંદ કરો',
    noAlbumsYet: 'હજી કોઈ આલ્બમ નથી',
    createAlbum: 'આલ્બમ બનાવો',
    emptyAlbumMeta: 'ખાલી આલ્બમ — લાઈબ્રેરીમાં ગીત ઉમેરો',

    guest: 'ગેસ્ટ',
    loginAddSongs: 'લોગિન / ગીત ઉમેરો',
    manageLibrary: 'લાઈબ્રેરી મેનેજ',
    pullRecordHint: 'શેલ્ફમાંથી રેકોર્ડ બહાર કાઢો',
    noSongsInAlbum: (album) => `"${album}" માં હજી કોઈ ગીત નથી`,
    addSongBtn: '+ ગીત ઉમેરો',
    noNotifications: 'કોઈ નવી નોટિફિકેશન નથી',
    weatherLabel: 'થોડું વાદળછાયું',

    personalLibraryTag: 'પર્સનલ JSON લાઈબ્રેરી',
    albumsAndSongs: 'આલ્બમ અને ગીતો',
    loginWithEmail: 'ઈમેલથી લોગિન',
    enterEmailHeading: 'શરૂ કરવા તમારો ઈમેલ લખો',
    emailHelperText:
      'કોઈ પાસવર્ડ કે પોપઅપની જરૂર નથી. તમારા ઈમેલ માટે આપમેળે પર્સનલ JSON ફાઈલ બની જશે — તમે ગુજરાતી, હિન્દી, અંગ્રેજી કે કોઈપણ ભાષામાં આલ્બમ અને ગીત ઉમેરી શકો છો.',
    continueBtn: 'આગળ વધો',
    savedOnDevice: 'આ ડિવાઈસમાં સેવ થયેલ',
    jsonActive: 'JSON સક્રિય',
    switchAccount: 'બદલો',
    tabAddSong: 'ગીત ઉમેરો',
    tabAlbums: 'આલ્બમ',
    tabSongs: 'ગીતો',
    quickStart: 'ઝડપી શરૂઆત',
    starterBannerText:
      'તમારી JSON લાઈબ્રેરી તૈયાર છે. 2 સ્ટાર્ટર આલ્બમ (Lover અને Second) ના 5 ગીત લોડ કરો, અથવા નવું આલ્બમ બનાવો.',
    loadStarterBtn: '5 સ્ટાર્ટર ગીતો લોડ કરો',
    youtubeLinkLabel: 'YouTube લિંક',
    invalidYoutubeUrl: 'કૃપા કરીને માન્ય YouTube લિંક નાખો (watch, youtu.be, shorts, કે embed).',
    duplicateLinkMsg: (album, title) =>
      `આ લિંક પહેલેથી "${album}" (${title}) માં ઉમેરાયેલ છે — ડુપ્લિકેટ લિંક મંજૂર નથી.`,
    readyId: (id) => `તૈયાર · ID ${id}`,
    uniqueLinkVerified: 'નવી લિંક ચકાસાઈ ગઈ',
    songTitleLabel: 'ગીતનું નામ',
    songTitlePlaceholder: 'ગુજરાતી, हिन्दी, English, અથવા કોઈપણ ભાષા',
    albumLabel: 'આલ્બમ',
    createAlbumInline: '+ નવું આલ્બમ',
    createAlbumFirstHint: 'પહેલા આલ્બમ ટેબમાં એક આલ્બમ બનાવો.',
    addSongToAlbumBtn: 'આલ્બમમાં ગીત ઉમેરો',
    newAlbumPlaceholder: 'નવું આલ્બમ નામ (દા.ત. ભજન, લોકગીત, Pop)',
    noAlbumsHint: 'હજી કોઈ આલ્બમ નથી. ઉપર નવું આલ્બમ બનાવો.',
    emptyAlbumLockHint: 'લોક આઇકન = આલ્બમ ખાલી (0 ગીત) હોય તો જ ડિલીટ થશે.',
    noSongsInFilter: 'આ ફિલ્ટરમાં કોઈ ગીત નથી.',
    confirmDeleteTag: 'ડિલીટ કન્ફર્મ',
    confirmDeleteAlbum: (name) => `"${name}" આલ્બમ ડિલીટ કરવું છે?`,
    confirmDeleteSong: (title) => `"${title}" દૂર કરવું છે?`,
    confirmDeleteAlbumDesc: 'આ ખાલી આલ્બમ તમારી JSON લાઈબ્રેરીમાંથી દૂર થશે.',
    confirmDeleteSongDesc: (album) => `આ ગીત "${album}" માંથી દૂર થશે.`,
    changePhoto: 'પ્રોફાઈલ ફોટો બદલો',
    removePhoto: 'ફોટો દૂર કરો',
    photoUpdated: 'પ્રોફાઈલ ફોટો તમારી JSON લાઈબ્રેરીમાં સેવ થયો.',
    photoRemoved: 'પ્રોફાઈલ ફોટો દૂર થયો.',
  },

  hi: {
    brandTitle: 'रिकॉर्ड वॉल',
    brandSubtitle: 'MUSIC ARCHIVE',
    wall: 'वॉल',
    shelf: 'शेल्फ',
    back: 'वापस',
    login: 'लॉगिन',
    library: 'लाइब्रेरी',
    open: 'खोलें',
    play: 'प्ले',
    pause: 'पॉज़',
    cancel: 'रद्द करें',
    delete: 'हटाएं',
    create: 'बनाएं',
    all: 'सभी',
    liked: 'पसंद',
    songSingular: 'गाना',
    songPlural: 'गाने',
    albumSingular: 'एल्बम',
    albumPlural: 'एल्बम',

    selectAlbumToOpen: 'खोलने के लिए कोई एल्बम चुनें',
    noAlbumsYet: 'अभी कोई एल्बम नहीं है',
    createAlbum: 'एल्बम बनाएं',
    emptyAlbumMeta: 'खाली एल्बम — लाइब्रेरी में गाना जोड़ें',

    guest: 'अतिथि',
    loginAddSongs: 'लॉगिन / गाना जोड़ें',
    manageLibrary: 'लाइब्रेरी मैनेज',
    pullRecordHint: 'शेल्फ से कोई रिकॉर्ड निकालें',
    noSongsInAlbum: (album) => `"${album}" में अभी कोई गाना नहीं है`,
    addSongBtn: '+ गाना जोड़ें',
    noNotifications: 'कोई नई सूचना नहीं है',
    weatherLabel: 'हल्के बादल',

    personalLibraryTag: 'पर्सनल JSON लाइब्रेरी',
    albumsAndSongs: 'एल्बम और गाने',
    loginWithEmail: 'ईमेल से लॉगिन',
    enterEmailHeading: 'शुरू करने के लिए ईमेल लिखें',
    emailHelperText:
      'किसी पासवर्ड या लॉगिन पॉपअप की ज़रूरत नहीं। आपके ईमेल के लिए अपने आप JSON फाइल बन जाएगी — हिंदी, गुजराती, अंग्रेजी या किसी भी भाषा में एल्बम और गाने जोड़ें।',
    continueBtn: 'आगे बढ़ें',
    savedOnDevice: 'इस डिवाइस में सहेजा गया',
    jsonActive: 'JSON सक्रिय',
    switchAccount: 'बदलें',
    tabAddSong: 'गाना जोड़ें',
    tabAlbums: 'एल्बम',
    tabSongs: 'गाने',
    quickStart: 'तुरंत शुरू करें',
    starterBannerText:
      'आपकी JSON लाइब्रेरी तैयार है। 2 स्टार्टर एल्बम (Lover और Second) के 5 गाने लोड करें, या नया एल्बम बनाएं।',
    loadStarterBtn: '5 स्टार्टर गाने लोड करें',
    youtubeLinkLabel: 'YouTube लिंक',
    invalidYoutubeUrl: 'कृपया सही YouTube लिंक डालें (watch, youtu.be, shorts, या embed)।',
    duplicateLinkMsg: (album, title) =>
      `यह लिंक पहले से "${album}" (${title}) में जुड़ा है — डुप्लीकेट लिंक की अनुमति नहीं है।`,
    readyId: (id) => `तैयार · ID ${id}`,
    uniqueLinkVerified: 'नया लिंक सत्यापित',
    songTitleLabel: 'गाने का नाम',
    songTitlePlaceholder: 'हिन्दी, ગુજરાતી, English, या कोई भी भाषा',
    albumLabel: 'एल्बम',
    createAlbumInline: '+ नया एल्बम',
    createAlbumFirstHint: 'पहले एल्बम टैब में एक एल्बम बनाएं।',
    addSongToAlbumBtn: 'एल्बम में गाना जोड़ें',
    newAlbumPlaceholder: 'नए एल्बम का नाम (जैसे भजन, पॉप, गुजराती)',
    noAlbumsHint: 'अभी कोई एल्बम नहीं है। ऊपर नया एल्बम बनाएं।',
    emptyAlbumLockHint: 'लॉक आइकन = एल्बम खाली (0 गाने) होने पर ही डिलीट होगा।',
    noSongsInFilter: 'इस फ़िल्टर में कोई गाना नहीं है।',
    confirmDeleteTag: 'डिलीट पुष्टि',
    confirmDeleteAlbum: (name) => `"${name}" एल्बम डिलीट करें?`,
    confirmDeleteSong: (title) => `"${title}" हटाएं?`,
    confirmDeleteAlbumDesc: 'यह खाली एल्बम आपकी JSON लाइब्रेरी से हटाया जाएगा।',
    confirmDeleteSongDesc: (album) => `यह गाना "${album}" से हटाया जाएगा।`,
    changePhoto: 'प्रोफ़ाइल फ़ोटो बदलें',
    removePhoto: 'फ़ोटो हटाएं',
    photoUpdated: 'प्रोफ़ाइल फ़ोटो आपकी JSON लाइब्रेरी में सेव हो गई।',
    photoRemoved: 'प्रोफ़ाइल फ़ोटो हटा दी गई।',
  },
};
