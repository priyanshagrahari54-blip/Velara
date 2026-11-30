// =============================================================================
// UTTAR PRADESH MAP DATA — Geographic layout of all major UP cities
// Coordinates are in game units, Lucknow at origin (0,0).
// North = +Z, South = -Z, East = +X, West = -X
// World spans ~1200x1200 units (UP ~240km E-W, 340km N-S, scaled)
// =============================================================================

export const UP_EXTENT = 600; // half-world size (1200x1200 total)

// All major UP cities with scaled positions + landmark data
export const UP_CITIES = [
  {
    name: 'Lucknow', code: 'LKO', x: 0, z: 0,
    type: 'capital', size: 'metro',
    population: '36L', district: 'Lucknow',
    desc: 'Nawabon ki shahar — City of Nawabs',
    landmarks: ['imambara', 'rumi_gate', 'clock_tower'],
    buildings: 60, radius: 55,
    style: 'nawabi',  // Indo-Islamic architecture
    colors: [0x8a7a5a, 0x6a5a4a, 0x9a8a6a, 0x7a6a5a],
    river: 'gomti',
  },
  {
    name: 'Kanpur', code: 'KNP', x: -20, z: -90,
    type: 'industrial', size: 'metro',
    population: '30L', district: 'Kanpur Nagar',
    desc: 'Leather City — Manchester of the East',
    landmarks: ['green_park', 'moti_jheel'],
    buildings: 45, radius: 45,
    style: 'industrial',
    colors: [0x6a6a6a, 0x5a5a5a, 0x7a7a7a, 0x4a4a4a],
    river: 'ganga',
  },
  {
    name: 'Agra', code: 'AGR', x: -280, z: -130,
    type: 'heritage', size: 'metro',
    population: '17L', district: 'Agra',
    desc: 'Taj Mahal ki nagri — City of the Taj',
    landmarks: ['taj_mahal', 'agra_fort', 'fatehpur_sikri'],
    buildings: 40, radius: 50,
    style: 'mughal',
    colors: [0xc8a878, 0xa88858, 0xb89868, 0x9a7848],
    river: 'yamuna',
  },
  {
    name: 'Varanasi', code: 'VNS', x: 290, z: -40,
    type: 'spiritual', size: 'metro',
    population: '12L', district: 'Varanasi',
    desc: 'Kashi — Spiritual capital of India',
    landmarks: ['kashi_temple', 'ghats', 'sarnath'],
    buildings: 38, radius: 42,
    style: 'temple',
    colors: [0x8a6a3a, 0x6a5a2a, 0x9a7a4a, 0x7a6a3a],
    river: 'ganga',
  },
  {
    name: 'Prayagraj', code: 'PRY', x: 180, z: -100,
    type: 'pilgrimage', size: 'city',
    population: '12L', district: 'Prayagraj',
    desc: 'Sangam — Triveni Sangam nagri',
    landmarks: ['sangam', 'allahabad_fort'],
    buildings: 30, radius: 38,
    style: 'colonial',
    colors: [0x8a8a7a, 0x7a7a6a, 0x9a9a8a, 0x6a6a5a],
    rivers: ['ganga', 'yamuna'],
  },
  {
    name: 'Ayodhya', code: 'AYD', x: 120, z: 170,
    type: 'pilgrimage', size: 'town',
    population: '5L', district: 'Ayodhya',
    desc: 'Ram Janmabhoomi — Birthplace of Lord Ram',
    landmarks: ['ram_mandir', 'kanak_bhavan'],
    buildings: 20, radius: 28,
    style: 'temple',
    colors: [0xaa8a4a, 0x8a6a3a, 0x9a7a4a, 0x7a5a2a],
    river: 'saryu',
  },
  {
    name: 'Mathura', code: 'MTH', x: -310, z: -95,
    type: 'pilgrimage', size: 'city',
    population: '5L', district: 'Mathura',
    desc: 'Krishna Janmabhoomi — Birthplace of Krishna',
    landmarks: ['krishna_temple'],
    buildings: 22, radius: 30,
    style: 'temple',
    colors: [0x8a6a4a, 0x6a5a3a, 0x9a7a5a, 0x7a6a4a],
    river: 'yamuna',
  },
  {
    name: 'Vrindavan', code: 'VRN', x: -320, z: -88,
    type: 'pilgrimage', size: 'town',
    population: '2L', district: 'Mathura',
    desc: "Krishna playground — ISKCON Vrindavan",
    landmarks: ['iskcon_temple'],
    buildings: 15, radius: 22,
    style: 'temple',
    colors: [0x9a8a6a, 0x8a7a5a, 0xaa9a7a, 0x7a6a4a],
    river: 'yamuna',
  },
  {
    name: 'Jhansi', code: 'JHS', x: -160, z: -260,
    type: 'historic', size: 'city',
    population: '5L', district: 'Jhansi',
    desc: 'Rani Lakshmibai ki shahar — City of the Warrior Queen',
    landmarks: ['jhansi_fort'],
    buildings: 25, radius: 32,
    style: 'fort',
    colors: [0x8a7a6a, 0x6a5a4a, 0x7a6a5a, 0x9a8a7a],
  },
  {
    name: 'Aligarh', code: 'ALG', x: -190, z: -35,
    type: 'education', size: 'city',
    population: '9L', district: 'Aligarh',
    desc: 'AMU — Aligarh Muslim University',
    landmarks: ['amu_gate'],
    buildings: 28, radius: 33,
    style: 'institutional',
    colors: [0x7a7a8a, 0x6a6a7a, 0x8a8a9a, 0x5a5a6a],
  },
  {
    name: 'Bareilly', code: 'BLY', x: -60, z: 190,
    type: 'trade', size: 'city',
    population: '10L', district: 'Bareilly',
    desc: 'Bans (bamboo) City — Jhumka nagri',
    landmarks: ['jhumka_chowk'],
    buildings: 26, radius: 32,
    style: 'mixed',
    colors: [0x7a6a8a, 0x6a5a7a, 0x8a7a9a, 0x5a4a6a],
  },
  {
    name: 'Meerut', code: 'MRT', x: -310, z: 130,
    type: 'historic', size: 'city',
    population: '14L', district: 'Meerut',
    desc: '1857 Kranti ki shuruaat — First War of Independence',
    landmarks: ['augarnath_temple'],
    buildings: 28, radius: 34,
    style: 'mixed',
    colors: [0x8a8a7a, 0x7a7a6a, 0x9a9a8a, 0x6a6a5a],
  },
  {
    name: 'Ghaziabad', code: 'GZB', x: -290, z: 105,
    type: 'industrial', size: 'city',
    population: '23L', district: 'Ghaziabad',
    desc: 'NCR satellite — Gateway to UP',
    landmarks: [],
    buildings: 35, radius: 38,
    style: 'modern',
    colors: [0x6a6a7a, 0x5a5a6a, 0x7a7a8a, 0x4a4a5a],
  },
  {
    name: 'Noida', code: 'NOI', x: -300, z: 98,
    type: 'modern', size: 'city',
    population: '7L', district: 'Gautam Buddh Nagar',
    desc: 'New Okhla Industrial — IT hub',
    landmarks: [],
    buildings: 32, radius: 35,
    style: 'modern',
    colors: [0x5a6a8a, 0x4a5a7a, 0x6a7a9a, 0x3a4a6a],
  },
  {
    name: 'Gorakhpur', code: 'GRP', x: 240, z: 250,
    type: 'trade', size: 'city',
    population: '6L', district: 'Gorakhpur',
    desc: 'Gorakhnath Mandir — NE UP ka kendra',
    landmarks: ['gorakhnath_temple'],
    buildings: 24, radius: 30,
    style: 'mixed',
    colors: [0x7a8a6a, 0x6a7a5a, 0x8a9a7a, 0x5a6a4a],
    river: 'rohi',
  },
  {
    name: 'Moradabad', code: 'MDB', x: -150, z: 150,
    type: 'trade', size: 'city',
    population: '9L', district: 'Moradabad',
    desc: 'Brass City — Pital nagri',
    landmarks: [],
    buildings: 24, radius: 30,
    style: 'industrial',
    colors: [0x8a7a5a, 0x6a5a3a, 0x7a6a4a, 0x9a8a6a],
  },
  {
    name: 'Saharanpur', code: 'SRE', x: -300, z: 230,
    type: 'trade', size: 'city',
    population: '9L', district: 'Saharanpur',
    desc: 'Wood carving city — Timber hub',
    landmarks: [],
    buildings: 22, radius: 28,
    style: 'mixed',
    colors: [0x7a6a5a, 0x6a5a4a, 0x8a7a6a, 0x5a4a3a],
  },
  {
    name: 'Firozabad', code: 'FBD', x: -220, z: -105,
    type: 'trade', size: 'town',
    population: '6L', district: 'Firozabad',
    desc: 'Glass City — Bangle capital',
    landmarks: [],
    buildings: 18, radius: 24,
    style: 'industrial',
    colors: [0x6a8a7a, 0x5a7a6a, 0x7a9a8a, 0x4a6a5a],
  },
  {
    name: 'Etawah', code: 'ETW', x: -110, z: -145,
    type: 'town', size: 'town',
    population: '3L', district: 'Etawah',
    desc: 'Lion Safari — Chambal ravines',
    landmarks: [],
    buildings: 15, radius: 22,
    style: 'rural',
    colors: [0x7a7a5a, 0x6a6a4a, 0x8a8a6a, 0x5a5a3a],
  },
  {
    name: 'Sultanpur', code: 'SLN', x: 80, z: -50,
    type: 'town', size: 'town',
    population: '2L', district: 'Sultanpur',
    desc: 'Bird Sanctuary — Avian paradise',
    landmarks: [],
    buildings: 12, radius: 20,
    style: 'rural',
    colors: [0x6a7a5a, 0x5a6a4a, 0x7a8a6a, 0x4a5a3a],
  },
  {
    name: 'Mau', code: 'MAU', x: 210, z: 50,
    type: 'town', size: 'town',
    population: '2L', district: 'Mau',
    desc: 'Saree City — Textile hub',
    landmarks: [],
    buildings: 14, radius: 22,
    style: 'industrial',
    colors: [0x7a6a6a, 0x6a5a5a, 0x8a7a7a, 0x5a4a4a],
  },
  {
    name: 'Azamgarh', code: 'AZM', x: 170, z: 40,
    type: 'town', size: 'town',
    population: '5L', district: 'Azamgarh',
    desc: 'Cultural center — Shibli College',
    landmarks: [],
    buildings: 14, radius: 20,
    style: 'rural',
    colors: [0x6a7a6a, 0x5a6a5a, 0x7a8a7a, 0x4a5a4a],
  },
  {
    name: 'Faizabad', code: 'FZD', x: 135, z: 175,
    type: 'historic', size: 'town',
    population: '2L', district: 'Ayodhya',
    desc: 'Old capital of Awadh',
    landmarks: [],
    buildings: 12, radius: 18,
    style: 'nawabi',
    colors: [0x8a7a6a, 0x6a5a4a, 0x9a8a7a, 0x7a6a5a],
  },
];

// Rivers flowing through UP (simplified paths as point arrays)
export const UP_RIVERS = [
  {
    name: 'Ganga', width: 18,
    path: [ // NW to SE through UP
      [-400, 280], [-320, 200], [-280, 100], [-220, 20], [-180, -40],
      [-150, -80], [-100, -120], [-40, -110], [0, -90], [40, -100],
      [100, -120], [160, -110], [200, -80], [250, -50], [300, -20],
      [350, -60], [400, -120], [450, -200],
    ],
    color: 0x4a6a8a,
  },
  {
    name: 'Yamuna', width: 12,
    path: [ // NW to S, joins Ganga at Prayagraj
      [-380, 150], [-340, 50], [-310, -95], [-290, -130], [-250, -110],
      [-200, -120], [-150, -110], [-100, -120], [50, -110], [100, -105],
      [150, -100], [180, -100], // joins Ganga at Sangam (Prayagraj)
    ],
    color: 0x3a5a7a,
  },
  {
    name: 'Gomti', width: 8,
    path: [ // Through Lucknow
      [-80, 60], [-40, 30], [0, 0], [40, -20], [80, -40], [120, -60],
    ],
    color: 0x4a6a7a,
  },
  {
    name: 'Saryu', width: 10,
    path: [ // Through Ayodhya
      [80, 200], [100, 180], [120, 170], [140, 160], [160, 140],
    ],
    color: 0x5a7a8a,
  },
  {
    name: 'Ghaghara', width: 16,
    path: [ // NE through Gorakhpur
      [120, 320], [160, 280], [200, 250], [240, 240], [280, 200], [320, 160],
    ],
    color: 0x4a6a8a,
  },
];

// Highway network (city code pairs + road type)
export const UP_HIGHWAYS = [
  // NH-19 (Delhi-Agra-Kanpur-Varanasi corridor)
  { from: 'MTH', to: 'AGR', type: 'nh', name: 'NH-19' },
  { from: 'AGR', to: 'FBD', type: 'nh', name: 'NH-19' },
  { from: 'FBD', to: 'ETW', type: 'nh', name: 'NH-19' },
  { from: 'ETW', to: 'KNP', type: 'nh', name: 'NH-19' },
  { from: 'KNP', to: 'PRY', type: 'nh', name: 'NH-19' },
  { from: 'PRY', to: 'VNS', type: 'nh', name: 'NH-19' },
  // Agra-Lucknow Expressway
  { from: 'AGR', to: 'LKO', type: 'expressway', name: 'ALE' },
  // Lucknow-Varanasi via Sultanpur
  { from: 'LKO', to: 'SLN', type: 'nh', name: 'NH-731' },
  { from: 'SLN', to: 'PRY', type: 'nh', name: 'NH-731' },
  // Lucknow-Ayodhya-Gorakhpur (NH-30)
  { from: 'LKO', to: 'AYD', type: 'nh', name: 'NH-30' },
  { from: 'AYD', to: 'GRP', type: 'nh', name: 'NH-30' },
  // Delhi-Meerut-Ghaziabad-Noida
  { from: 'MRT', to: 'GZB', type: 'nh', name: 'NH-9' },
  { from: 'GZB', to: 'NOI', type: 'nh', name: 'Noida Link' },
  // Mathura-Vrindavan
  { from: 'MTH', to: 'VRN', type: 'state', name: 'SH' },
  // Aligarh connections
  { from: 'ALG', to: 'MTH', type: 'state', name: 'SH' },
  { from: 'ALG', to: 'KNP', type: 'state', name: 'SH' },
  // Bareilly-Moradabad
  { from: 'BLY', to: 'MDB', type: 'nh', name: 'NH-24' },
  { from: 'MDB', to: 'MRT', type: 'nh', name: 'NH-9' },
  // Saharanpur connections
  { from: 'SRE', to: 'MDB', type: 'state', name: 'SH' },
  { from: 'SRE', to: 'MRT', type: 'state', name: 'SH' },
  // Jhansi-Kanpur
  { from: 'JHS', to: 'ETW', type: 'nh', name: 'NH-27' },
  // Ayodhya-Faizabad
  { from: 'AYD', to: 'FZD', type: 'state', name: 'SH' },
  // Varanasi-Azamgarh-Mau
  { from: 'VNS', to: 'AZM', type: 'state', name: 'SH' },
  { from: 'AZM', to: 'MAU', type: 'state', name: 'SH' },
];

// Districts (for minimap display)
export const UP_DISTRICTS = [
  { name: 'Awadh', cities: ['LKO', 'FZD'], color: 0x4a6a8a },
  { name: 'Kanpur-Bundelkhand', cities: ['KNP', 'JHS', 'ETW'], color: 0x6a8a4a },
  { name: 'Agra-Braj', cities: ['AGR', 'MTH', 'VRN', 'FBD'], color: 0x8a7a4a },
  { name: 'Prayagraj-Varanasi', cities: ['PRY', 'VNS', 'AZM', 'MAU', 'SLN'], color: 0x8a5a4a },
  { name: 'Ayodhya-Gorakhpur', cities: ['AYD', 'GRP'], color: 0x5a7a5a },
  { name: 'NCR-Meerut', cities: ['GZB', 'NOI', 'MRT', 'SRE', 'MDB', 'BLY'], color: 0x5a5a8a },
  { name: 'Aligarh', cities: ['ALG'], color: 0x7a5a7a },
];
