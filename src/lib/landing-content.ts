export type Language = 'am' | 'om' | 'en'

type LandingCopy = {
  languageName: string
  nav: { home: string; vision: string; values: string; gallery: string }
  eyebrow: string
  title: string
  lead: string
  explore: string
  introLabel: string
  introTitle: string
  introBody: string
  visionLabel: string
  visionTitle: string
  visionBody: string
  valuesLabel: string
  valuesTitle: string
  values: Array<{ title: string; body: string }>
  galleryLabel: string
  galleryTitle: string
  galleryBody: string
  footer: string
}

export const landingCopy: Record<Language, LandingCopy> = {
  am: {
    languageName: 'አማርኛ',
    nav: { home: 'መነሻ', vision: 'ራዕይ', values: 'እሴቶች', gallery: 'ማዕከለ ስዕላት' },
    eyebrow: 'የአዲስ አበባ ደቡባዊ መግቢያ',
    title: 'አቃቂ ቃሊቲ',
    lead: 'ማህበረሰብ፣ ኢንዱስትሪ እና አረንጓዴ ቦታዎች በአንድ ላይ የሚያድጉበት ክፍለ ከተማ።',
    explore: 'ክፍለ ከተማውን ይወቁ',
    introLabel: 'ስለ አቃቂ ቃሊቲ',
    introTitle: 'በሰዎቹና በቦታው የሚገለጽ ክፍለ ከተማ',
    introBody:
      'አቃቂ ቃሊቲ የአዲስ አበባ ደቡባዊ ክፍል ሲሆን የመኖሪያ ሰፈሮችን፣ የኢንዱስትሪ ቀጠናዎችን እና በማደግ ላይ ያሉ የህዝብ ቦታዎችን ያገናኛል። ይህ ገጽ የክፍለ ከተማውን መልክ፣ ዕድገት እና የማህበረሰብ ሕይወት ያሳያል።',
    visionLabel: 'ራዕያችን',
    visionTitle: 'ተደራሽ፣ አሳታፊ እና ለኑሮ ምቹ አቃቂ ቃሊቲ',
    visionBody:
      'ነዋሪዎች በውሳኔ ሂደት የሚሳተፉበት፣ የህዝብ ቦታዎች የሚጠበቁበት እና አገልግሎት በግልጽነት የሚሰጥበት ክፍለ ከተማ ማየት።',
    valuesLabel: 'የምንከተላቸው እሴቶች',
    valuesTitle: 'የጋራ እድገት የሚመራባቸው መርሆዎች',
    values: [
      { title: 'ተሳትፎ', body: 'የነዋሪዎችን ድምጽ መስማትና በጋራ መሥራት።' },
      { title: 'ግልጽነት', body: 'መረጃን ግልጽ፣ ቀላል እና ተደራሽ ማድረግ።' },
      { title: 'ፍትሃዊነት', body: 'ለሁሉም ማህበረሰቦች እኩል ትኩረት መስጠት።' },
      { title: 'አገልግሎት', body: 'ሰዎችንና የዕለት ተዕለት ፍላጎታቸውን ቀዳሚ ማድረግ።' },
    ],
    galleryLabel: 'የአቃቂ ቃሊቲ ገጽታ',
    galleryTitle: 'ቦታዎች፣ ሰዎች እና የጋራ ጊዜያት',
    galleryBody: 'ከክፍለ ከተማው አስተዳደር ግቢና የማህበረሰብ ዝግጅቶች የተወሰዱ ፎቶዎች።',
    footer: 'አቃቂ ቃሊቲ ክፍለ ከተማ ብልፅግና ፓርቲ (ህ\u2060/\u2060ግ)',
  },
  om: {
    languageName: 'Afaan Oromoo',
    nav: {
      home: 'Fuula jalqabaa',
      vision: 'Mul’ata',
      values: 'Duudhaa',
      gallery: 'Kuusaa suuraa',
    },
    eyebrow: 'Karra kibbaa Finfinnee',
    title: 'Aqaaqii Qaallittii',
    lead: 'Kutaa magaalaa hawaasni, industiriin fi iddoowwan magariisaa waliin guddatan.',
    explore: 'Kutaa magaalichaa baruuf',
    introLabel: 'Waa’ee Aqaaqii Qaallittii',
    introTitle: 'Kutaa magaalaa namootaa fi iddoowwan isaatiin beekamu',
    introBody:
      'Aqaaqii Qaallittiin kutaa kibbaa Finfinnee keessatti argama. Naannolee jireenyaa, iddoowwan industirii fi iddoowwan uummataa guddachaa jiran walitti fida. Fuulli kun bifa kutaa magaalichaa, guddina isaa fi jireenya hawaasaa agarsiisa.',
    visionLabel: 'Mul’ata keenya',
    visionTitle:
      'Aqaaqii Qaallittii dhaqqabamaa, hirmaachisaa fi jireenyaaf mijataa',
    visionBody:
      'Kutaa magaalaa jiraattonni murtii keessatti hirmaatan, iddoowwan uummataa eegaman, tajaajilli iftoominaan kennamu ijaaruu.',
    valuesLabel: 'Duudhaa keenya',
    valuesTitle: 'Qajeelfamoota guddina waloo keenya',
    values: [
      {
        title: 'Hirmaannaa',
        body: 'Sagalee jiraattotaa dhaggeeffachuu fi waliin hojjechuu.',
      },
      {
        title: 'Iftoomina',
        body: 'Odeeffannoo ifaa, salphaa fi dhaqqabamaa taasisuu.',
      },
      {
        title: 'Haqa qabeessummaa',
        body: 'Hawaasa hundaaf xiyyeeffannoo walqixa kennuu.',
      },
      {
        title: 'Tajaajila',
        body: 'Namootaa fi fedhii isaanii guyyaa guyyaa dursa kennuu.',
      },
    ],
    galleryLabel: 'Bifa Aqaaqii Qaallittii',
    galleryTitle: 'Iddoowwan, namootaa fi yeroo waliin dabarsine',
    galleryBody:
      'Suuraalee mooraa bulchiinsa kutaa magaalichaa fi sagantaalee hawaasaa irraa fudhataman.',
    footer: 'Paartii Badhaadhinaa Kutaa Magaalaa Aqaaqii Qaallittii (QU)',
  },
  en: {
    languageName: 'English',
    nav: {
      home: 'Home',
      vision: 'Vision',
      values: 'Values',
      gallery: 'Gallery',
    },
    eyebrow: 'Addis Ababa’s southern gateway',
    title: 'Akaki Kality',
    lead: 'A sub-city where community, industry, and greener public spaces grow together.',
    explore: 'Explore the sub-city',
    introLabel: 'About Akaki Kality',
    introTitle: 'A sub-city shaped by its people and its place',
    introBody:
      'Akaki Kality sits at the southern edge of Addis Ababa, connecting residential communities, industrial areas, and growing public spaces. This page offers a view of the places, progress, and community life that give the sub-city its character.',
    visionLabel: 'Our vision',
    visionTitle: 'An accessible, participatory, and liveable Akaki Kality',
    visionBody:
      'To build a sub-city where residents take part in decisions, public places are cared for, and services are delivered with openness and respect.',
    valuesLabel: 'What guides us',
    valuesTitle: 'Principles for shared progress',
    values: [
      {
        title: 'Participation',
        body: 'Listen to residents and work with the community.',
      },
      {
        title: 'Openness',
        body: 'Make information clear, simple, and accessible.',
      },
      {
        title: 'Fairness',
        body: 'Give every community equal care and attention.',
      },
      { title: 'Service', body: 'Put people and their everyday needs first.' },
    ],
    galleryLabel: 'Scenes from Akaki Kality',
    galleryTitle: 'Places, people, and shared moments',
    galleryBody:
      'Photographs from the sub-city administration grounds and community events.',
    footer: 'Akaki Kality Sub-City Prosperity Party (PR)',
  },
}

export const CDN_BASE =
  'https://cdn.jsdelivr.net/gh/lulacoder/subcity@main/public'

export const galleryImages = [
  {
    src: '/images/rebika/public-square.webp',
    alt: 'Public square and administration buildings',
  },
  {
    src: '/images/rebika/facility-collage.webp',
    alt: 'Public facility and community infrastructure',
  },
  {
    src: '/images/rebika/development-collage.webp',
    alt: 'Development projects and public services',
  },
  {
    src: '/images/rebika/public-building-one.webp',
    alt: 'Public service building illuminated at night',
  },
  {
    src: '/images/rebika/public-building-two.webp',
    alt: 'Public compound and gardens at night',
  },
  {
    src: '/images/rebika/public-building-three.webp',
    alt: 'Institutional building and landscaped perimeter',
  },
  {
    src: `${CDN_BASE}/images/subcity-office.webp`,
    alt: 'Akaki Kality Prosperity Party (PR) office and gardens',
  },
  {
    src: `${CDN_BASE}/images/community-welcome.webp`,
    alt: 'Community welcome at the party compound',
  },
  {
    src: `${CDN_BASE}/images/cultural-celebration.webp`,
    alt: 'Cultural program with the community',
  },
  {
    src: `${CDN_BASE}/images/administration-office.webp`,
    alt: 'An office inside the administration building',
  },
  {
    src: `${CDN_BASE}/images/security-monitoring.webp`,
    alt: 'Security monitoring system at the compound',
  },
] as const
