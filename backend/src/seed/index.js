/**
 * WanderAI — Demo Data Seed Script
 * Plan Smarter. Travel Better. Powered by AI.
 *
 * Seeds DEMO data only. SAFE TO RE-RUN.
 *
 * This script is idempotent and non-destructive to real user data. It owns a
 * fixed set of demo accounts on the `@demo.wanderai` domain. On every run it
 * FIRST deletes those demo users (their plans and expenses cascade away via the
 * associations wired in models/index.js), then re-inserts a fresh, curated set
 * of public travel plans, a handful of expenses, and recomputes denormalized
 * totals. It NEVER truncates tables and NEVER touches rows that don't belong to
 * the demo accounts.
 *
 * Usage:  npm run seed
 */

'use strict';

require('dotenv').config();

const { Op } = require('sequelize');
const {
  sequelize,
  User,
  TravelPlan,
  Expense,
  syncDatabase,
} = require('../models');

/** Shared plaintext password for every demo account (model hook hashes it). */
const DEMO_PASSWORD = 'Demo1234!';

/** Domain that marks an account as demo-owned and thus safe to wipe/re-seed. */
const DEMO_DOMAIN = '@demo.wanderai';

/**
 * Demo user accounts. `key` is used to link plans to their author below.
 * Emails all live on DEMO_DOMAIN so they can be safely deleted and re-created.
 */
const DEMO_USERS = [
  {
    key: 'maya',
    name: 'Maya Fernandes',
    email: `maya${DEMO_DOMAIN}`,
    bio: 'Slow traveller chasing quiet streets, good coffee, and better sunsets.',
  },
  {
    key: 'kenji',
    name: 'Kenji Nakamura',
    email: `kenji${DEMO_DOMAIN}`,
    bio: '食いしん坊. I plan whole trips around where to eat next.',
  },
  {
    key: 'aisha',
    name: 'Aisha Rahman',
    email: `aisha${DEMO_DOMAIN}`,
    bio: 'Trail runner and mountain addict. If it has switchbacks, I am in.',
  },
  {
    key: 'diego',
    name: 'Diego Morales',
    email: `diego${DEMO_DOMAIN}`,
    bio: 'Photographer documenting markets, ruins, and the people in between.',
  },
  {
    key: 'lena',
    name: 'Lena Kowalski',
    email: `lena${DEMO_DOMAIN}`,
    bio: 'Family-first planner. Five suitcases, two kids, zero regrets.',
  },
];

/**
 * Build a realistic day-by-day itinerary array of the requested length.
 * Each day cycles through the supplied theme templates so the text stays
 * concise but destination-appropriate.
 *
 * @param {number} duration  Number of days (array length must equal this).
 * @param {object[]} dayTemplates  Per-day content, cycled if shorter than duration.
 * @param {number} dailyBudget  Estimated daily spend to stamp on each day.
 * @param {string} currencySymbol  Symbol/prefix used in budget strings.
 * @returns {object[]} Array of day objects.
 */
function buildDays(duration, dayTemplates, dailyBudget, currencySymbol) {
  const days = [];
  for (let i = 0; i < duration; i += 1) {
    const t = dayTemplates[i % dayTemplates.length];
    days.push({
      day: i + 1,
      title: t.title,
      theme: t.theme,
      morning: t.morning,
      afternoon: t.afternoon,
      evening: t.evening,
      accommodation: t.accommodation,
      estimatedDailyBudget: `${currencySymbol}${dailyBudget}`,
    });
  }
  return days;
}

/**
 * Assemble a full itinerary JSON object matching the schema the app expects.
 *
 * @param {object} cfg  Plan configuration (see PLAN_SEEDS entries).
 * @returns {object} The itinerary JSON blob.
 */
function buildItinerary(cfg) {
  return {
    overview: cfg.overview,
    highlights: cfg.highlights,
    bestTimeToVisit: cfg.bestTimeToVisit,
    localLanguage: cfg.localLanguage,
    currency: cfg.currency,
    itinerary: buildDays(
      cfg.duration,
      cfg.dayTemplates,
      cfg.dailyBudget,
      cfg.currencySymbol
    ),
    cuisine: cfg.cuisines,
    packingList: {
      essentials: cfg.packing.essentials,
      clothing: cfg.packing.clothing,
      electronics: ['Phone + charger', 'Power bank', 'Universal travel adapter'],
      documents: ['Passport', 'Travel insurance', 'Booking confirmations'],
    },
    budgetBreakdown: cfg.budgetBreakdown,
    travelTips: cfg.travelTips,
    emergencyContacts: cfg.emergencyContacts,
  };
}

/**
 * Reusable day-template sets. Kept generic-but-evocative so buildDays can cycle
 * through them for any trip length without hand-writing every single day.
 */
const DAY_TEMPLATES = {
  city: [
    {
      title: 'Arrival & first impressions',
      theme: 'Orientation',
      morning: 'Land, drop bags, and grab a local breakfast near the hotel.',
      afternoon: 'Easy walking loop through the historic centre to get your bearings.',
      evening: 'Sunset viewpoint, then a relaxed dinner of regional classics.',
      accommodation: 'Boutique hotel in the old town',
    },
    {
      title: 'Landmarks & lanes',
      theme: 'Culture',
      morning: 'Visit the headline monument early to beat the crowds.',
      afternoon: 'Wander backstreets, galleries, and independent shops.',
      evening: 'Neighbourhood bistro recommended by locals.',
      accommodation: 'Boutique hotel in the old town',
    },
    {
      title: 'Markets & flavours',
      theme: 'Food',
      morning: 'Guided food-market crawl with plenty of tastings.',
      afternoon: 'Hands-on cooking class using morning-market ingredients.',
      evening: 'Wine or tea bar to compare the day\'s discoveries.',
      accommodation: 'Boutique hotel in the old town',
    },
    {
      title: 'Day trip out of town',
      theme: 'Nature',
      morning: 'Scenic train or drive to a nearby village or coast.',
      afternoon: 'Short hike or waterfront stroll with a picnic lunch.',
      evening: 'Return to the city; casual street-food dinner.',
      accommodation: 'Boutique hotel in the old town',
    },
    {
      title: 'Museums & rooftops',
      theme: 'Arts',
      morning: 'Flagship museum or gallery you have been saving.',
      afternoon: 'Coffee and people-watching in a leafy plaza.',
      evening: 'Rooftop bar for skyline views and small plates.',
      accommodation: 'Boutique hotel in the old town',
    },
    {
      title: 'Slow morning & departure prep',
      theme: 'Leisure',
      morning: 'Sleep in, then a long brunch and last-minute souvenirs.',
      afternoon: 'Revisit a favourite spot or unwind at a spa/park.',
      evening: 'Farewell dinner at the trip\'s best-reviewed table.',
      accommodation: 'Boutique hotel in the old town',
    },
  ],
  nature: [
    {
      title: 'Arrival & basecamp',
      theme: 'Orientation',
      morning: 'Pick up rental, stock up on trail snacks and water.',
      afternoon: 'Settle into the lodge and scout a gentle warm-up trail.',
      evening: 'Hearty dinner and gear check for tomorrow.',
      accommodation: 'Mountain lodge with valley views',
    },
    {
      title: 'Signature hike',
      theme: 'Adventure',
      morning: 'Early start for the marquee day hike.',
      afternoon: 'Summit or viewpoint lunch, then descend at an easy pace.',
      evening: 'Soak tired legs, then a big plate of comfort food.',
      accommodation: 'Mountain lodge with valley views',
    },
    {
      title: 'Water & wildlife',
      theme: 'Nature',
      morning: 'Kayak, boat, or lakeside walk spotting local wildlife.',
      afternoon: 'Waterfall or hot-spring stop to cool off/warm up.',
      evening: 'Stargazing session away from town lights.',
      accommodation: 'Mountain lodge with valley views',
    },
    {
      title: 'Adrenaline day',
      theme: 'Adventure',
      morning: 'Optional zipline, rafting, or via ferrata with a guide.',
      afternoon: 'Recover with a scenic drive and roadside viewpoints.',
      evening: 'Local brewery or teahouse to swap stories.',
      accommodation: 'Mountain lodge with valley views',
    },
    {
      title: 'Culture & craft',
      theme: 'Culture',
      morning: 'Visit a nearby village, farm, or artisan workshop.',
      afternoon: 'Sample regional produce and pick up handmade souvenirs.',
      evening: 'Slow dinner featuring farm-to-table ingredients.',
      accommodation: 'Mountain lodge with valley views',
    },
    {
      title: 'Final trail & departure',
      theme: 'Leisure',
      morning: 'Short sunrise walk to a favourite lookout.',
      afternoon: 'Pack up, return the rental, and grab a farewell meal.',
      evening: 'Travel onward / overnight before the flight home.',
      accommodation: 'Mountain lodge with valley views',
    },
  ],
  beach: [
    {
      title: 'Arrival & sand between toes',
      theme: 'Leisure',
      morning: 'Check in, then straight to the nearest beach to unwind.',
      afternoon: 'Swim, read, and nap under a palm.',
      evening: 'Beachfront seafood grill at sunset.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
    {
      title: 'Reef & water play',
      theme: 'Adventure',
      morning: 'Snorkel or dive trip over a nearby reef.',
      afternoon: 'Paddleboard or surf lesson in calmer water.',
      evening: 'Sunset cruise with drinks and small bites.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
    {
      title: 'Culture & temples',
      theme: 'Culture',
      morning: 'Visit local temples or heritage sites early.',
      afternoon: 'Village walk and traditional craft market.',
      evening: 'Cultural dinner-and-dance performance.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
    {
      title: 'Island hop',
      theme: 'Nature',
      morning: 'Boat out to a quieter neighbouring island.',
      afternoon: 'Lagoon swim and beach picnic.',
      evening: 'Return for a laid-back BBQ on the sand.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
    {
      title: 'Wellness & flavours',
      theme: 'Relaxation',
      morning: 'Sunrise yoga, then a long spa session.',
      afternoon: 'Cooking class featuring coastal cuisine.',
      evening: 'Rooftop cocktails overlooking the bay.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
    {
      title: 'Last swim & departure',
      theme: 'Leisure',
      morning: 'One more beach morning and slow breakfast.',
      afternoon: 'Souvenir shopping and pack-up.',
      evening: 'Farewell dinner at the bay\'s best table.',
      accommodation: 'Beachfront villa with a plunge pool',
    },
  ],
};

/**
 * Curated public plans. Each is authored by a demo user (via `userKey`) and
 * carries enough variety in style/budget/likes to make sorting meaningful.
 * `expenses` (when present) drive a few real Expense rows + totalExpenses.
 */
const PLAN_SEEDS = [
  {
    userKey: 'kenji',
    title: 'Kyoto in Cherry-Blossom Season',
    destination: 'Kyoto',
    country: 'Japan',
    duration: 6,
    budget: 2400,
    budgetType: 'moderate',
    travelStyle: 'culture',
    companions: 'couple',
    startDate: '2025-04-02',
    likes: 248,
    coverImage: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e',
    description:
      'Temples, tea houses, and sakura-lined canals across six unhurried days in Japan\'s old capital.',
    overview:
      'A culture-forward week balancing UNESCO temples, kaiseki dinners, and slow strolls beneath the blossoms.',
    bestTimeToVisit: 'Late March to early April for cherry blossoms',
    localLanguage: 'Japanese',
    currency: 'JPY',
    currencySymbol: '¥',
    dailyBudget: 18000,
    templateKey: 'city',
    highlights: ['Fushimi Inari at dawn', 'Arashiyama bamboo grove', 'Gion tea house evening', 'Philosopher\'s Path sakura'],
    cuisines: ['Kaiseki', 'Yudofu', 'Matcha sweets', 'Nishiki Market street food'],
    packing: {
      essentials: ['Comfortable walking shoes', 'Cash (many temples are cash-only)', 'Reusable water bottle'],
      clothing: ['Light layers', 'Rain shell', 'Modest temple-appropriate wear'],
    },
    budgetBreakdown: { accommodation: 720, food: 600, transport: 300, activities: 480, misc: 300 },
    travelTips: [
      'Buy an IC card for effortless bus and train travel.',
      'Reserve popular kaiseki restaurants weeks ahead.',
      'Visit headline temples right at opening to avoid crowds.',
    ],
    emergencyContacts: ['Police: 110', 'Fire/Ambulance: 119', 'Japan Visitor Hotline: 050-3816-2787'],
    expenses: [
      { category: 'accommodation', amount: 720, description: 'Machiya townhouse, 3 nights', date: '2025-04-02' },
      { category: 'food', amount: 180, description: 'Kaiseki dinner for two', date: '2025-04-03' },
      { category: 'transport', amount: 60, description: 'Bus + subway IC top-ups', date: '2025-04-04' },
      { category: 'activities', amount: 90, description: 'Tea ceremony experience', date: '2025-04-05' },
    ],
  },
  {
    userKey: 'maya',
    title: 'Bali Slow Escape',
    destination: 'Bali',
    country: 'Indonesia',
    duration: 8,
    budget: 1600,
    budgetType: 'moderate',
    travelStyle: 'relaxation',
    companions: 'couple',
    startDate: '2025-06-10',
    likes: 187,
    coverImage: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4',
    description: 'Rice terraces, reef snorkels, and beachfront sunsets across eight easy days.',
    overview: 'A restorative eight days split between Ubud\'s greenery and Uluwatu\'s cliffs and beaches.',
    bestTimeToVisit: 'April to October (dry season)',
    localLanguage: 'Indonesian / Balinese',
    currency: 'IDR',
    currencySymbol: 'Rp',
    dailyBudget: 1200000,
    templateKey: 'beach',
    highlights: ['Tegallalang rice terraces', 'Uluwatu cliff temple', 'Nusa Penida day trip', 'Sunrise yoga in Ubud'],
    cuisines: ['Nasi campur', 'Babi guling', 'Fresh grilled seafood', 'Tropical smoothie bowls'],
    packing: {
      essentials: ['Reef-safe sunscreen', 'Insect repellent', 'Sarong for temples'],
      clothing: ['Swimwear', 'Light breathable clothes', 'Temple cover-up'],
    },
    budgetBreakdown: { accommodation: 480, food: 400, transport: 240, activities: 320, misc: 160 },
    travelTips: [
      'Hire a private driver for full-day exploring; it is inexpensive.',
      'Carry a sarong and sash for temple visits.',
      'Book Nusa Penida boats a day ahead in peak season.',
    ],
    emergencyContacts: ['Police: 110', 'Ambulance: 118', 'Tourist Police Bali: 0361-754599'],
    expenses: [
      { category: 'accommodation', amount: 480, description: 'Ubud villa, 4 nights', date: '2025-06-10' },
      { category: 'activities', amount: 75, description: 'Nusa Penida snorkel tour', date: '2025-06-13' },
      { category: 'food', amount: 120, description: 'Beach club lunches', date: '2025-06-14' },
    ],
  },
  {
    userKey: 'aisha',
    title: 'Iceland Ring of Fire & Ice',
    destination: 'Reykjavik',
    country: 'Iceland',
    duration: 7,
    budget: 3200,
    budgetType: 'luxury',
    travelStyle: 'adventure',
    companions: 'friends',
    startDate: '2025-09-05',
    likes: 213,
    coverImage: 'https://images.unsplash.com/photo-1504829857797-ddff29c27927',
    description: 'Waterfalls, glaciers, black-sand beaches, and northern lights on a week-long loop.',
    overview: 'An adventure-packed week chasing waterfalls, glacier lagoons, and the aurora along the south coast.',
    bestTimeToVisit: 'September for aurora with milder weather',
    localLanguage: 'Icelandic',
    currency: 'ISK',
    currencySymbol: 'kr',
    dailyBudget: 32000,
    templateKey: 'nature',
    highlights: ['Jokulsarlon glacier lagoon', 'Seljalandsfoss & Skogafoss', 'Reynisfjara black beach', 'Aurora hunting'],
    cuisines: ['Lamb soup', 'Fresh Arctic char', 'Skyr', 'Rye bread from geothermal ovens'],
    packing: {
      essentials: ['Waterproof hiking boots', 'Thermal base layers', 'Swimsuit for hot springs'],
      clothing: ['Windproof shell', 'Fleece mid-layers', 'Warm hat and gloves'],
    },
    budgetBreakdown: { accommodation: 960, food: 700, transport: 700, activities: 540, misc: 300 },
    travelTips: [
      'Rent a 4x4 and check road conditions daily.',
      'Fuel up whenever you pass a station on remote stretches.',
      'Download an aurora forecast app and stay flexible at night.',
    ],
    emergencyContacts: ['Emergency: 112', 'ICE-SAR Search & Rescue: 112'],
  },
  {
    userKey: 'maya',
    title: 'Lisbon Tiles & Trams',
    destination: 'Lisbon',
    country: 'Portugal',
    duration: 5,
    budget: 1100,
    budgetType: 'budget',
    travelStyle: 'culture',
    companions: 'solo',
    startDate: '2025-05-18',
    likes: 96,
    coverImage: 'https://images.unsplash.com/photo-1585208798174-6cedd86e019a',
    description: 'Hilltop miradouros, pastel de nata, and fado nights across five sunlit days.',
    overview: 'Five days wandering Alfama\'s lanes, riding the 28 tram, and catching fado in candlelit taverns.',
    bestTimeToVisit: 'May and September for warm, uncrowded days',
    localLanguage: 'Portuguese',
    currency: 'EUR',
    currencySymbol: '\u20ac',
    dailyBudget: 90,
    templateKey: 'city',
    highlights: ['Tram 28 ride', 'Belem Tower & pasteis', 'Alfama fado night', 'Sintra day trip'],
    cuisines: ['Pastel de nata', 'Bacalhau a bras', 'Grilled sardines', 'Ginjinha cherry liqueur'],
    packing: {
      essentials: ['Comfortable shoes for hills', 'Refillable water bottle', 'Sun hat'],
      clothing: ['Light layers', 'Evening cardigan', 'Sunglasses'],
    },
    budgetBreakdown: { accommodation: 300, food: 300, transport: 100, activities: 250, misc: 150 },
    travelTips: [
      'Buy a rechargeable Viva Viagem card for trams and metro.',
      'Visit Belem early to beat the pastel de nata queues.',
      'Wear grippy shoes; the calcada pavements get slippery.',
    ],
    emergencyContacts: ['Emergency: 112', 'Tourism Police Lisbon: 213 421 634'],
  },
  {
    userKey: 'diego',
    title: 'Marrakesh Souks & Sahara',
    destination: 'Marrakesh',
    country: 'Morocco',
    duration: 6,
    budget: 1400,
    budgetType: 'moderate',
    travelStyle: 'adventure',
    companions: 'friends',
    startDate: '2025-10-12',
    likes: 154,
    coverImage: 'https://images.unsplash.com/photo-1597212618440-806262de4f6b',
    description: 'Medina mazes, riad rooftops, and a night under Sahara stars.',
    overview: 'Six days balancing the sensory rush of the medina with a desert overnight in the dunes.',
    bestTimeToVisit: 'October and April for comfortable temperatures',
    localLanguage: 'Arabic / Berber / French',
    currency: 'MAD',
    currencySymbol: 'DH',
    dailyBudget: 900,
    templateKey: 'city',
    highlights: ['Jemaa el-Fnaa at dusk', 'Majorelle Garden', 'Atlas Mountains day trip', 'Sahara camp overnight'],
    cuisines: ['Lamb tagine', 'Couscous', 'Harira soup', 'Mint tea'],
    packing: {
      essentials: ['Scarf for sun and dust', 'Cash for the souks', 'Hand sanitiser'],
      clothing: ['Modest layers', 'Warm layer for desert nights', 'Sturdy sandals'],
    },
    budgetBreakdown: { accommodation: 360, food: 320, transport: 300, activities: 260, misc: 160 },
    travelTips: [
      'Agree a price before any taxi ride or guided tour.',
      'Haggling is expected in the souks; start low and stay friendly.',
      'Bring layers for the sharp temperature drop in the desert.',
    ],
    emergencyContacts: ['Police: 190', 'Ambulance: 150', 'Tourist Police: 19'],
  },
  {
    userKey: 'aisha',
    title: 'Queenstown Adrenaline Week',
    destination: 'Queenstown',
    country: 'New Zealand',
    duration: 7,
    budget: 2900,
    budgetType: 'luxury',
    travelStyle: 'adventure',
    companions: 'friends',
    startDate: '2025-02-08',
    likes: 172,
    coverImage: 'https://images.unsplash.com/photo-1589802829985-817e51171b92',
    description: 'Bungy, jetboats, alpine hikes, and lakeside wineries in adventure capital of the world.',
    overview: 'A high-octane week mixing jaw-dropping alpine scenery with the region\'s famous adrenaline sports.',
    bestTimeToVisit: 'February for warm days and long light',
    localLanguage: 'English / Maori',
    currency: 'NZD',
    currencySymbol: 'NZ$',
    dailyBudget: 380,
    templateKey: 'nature',
    highlights: ['Kawarau bungy jump', 'Shotover jetboat', 'Ben Lomond track', 'Milford Sound day trip'],
    cuisines: ['Green-lipped mussels', 'Fergburger', 'Central Otago pinot noir', 'Hokey pokey ice cream'],
    packing: {
      essentials: ['Layered activewear', 'Trail shoes', 'Reusable water bottle'],
      clothing: ['Waterproof jacket', 'Warm mid-layer', 'Sun protection'],
    },
    budgetBreakdown: { accommodation: 900, food: 600, transport: 500, activities: 600, misc: 300 },
    travelTips: [
      'Book Milford Sound cruises and bungy slots in advance.',
      'Mountain weather changes fast; always carry a shell.',
      'Self-drive gives the most flexibility for day trips.',
    ],
    emergencyContacts: ['Emergency: 111'],
  },
  {
    userKey: 'kenji',
    title: 'Rome for Food Lovers',
    destination: 'Rome',
    country: 'Italy',
    duration: 5,
    budget: 1500,
    budgetType: 'moderate',
    travelStyle: 'foodie',
    companions: 'couple',
    startDate: '2025-05-03',
    likes: 205,
    coverImage: 'https://images.unsplash.com/photo-1552832230-c0197dd311b5',
    description: 'Carbonara, cacio e pepe, and gelato between the Colosseum and Trastevere.',
    overview: 'Five delicious days pairing ancient ruins with the city\'s best trattorias and markets.',
    bestTimeToVisit: 'May and October for mild weather',
    localLanguage: 'Italian',
    currency: 'EUR',
    currencySymbol: '\u20ac',
    dailyBudget: 130,
    templateKey: 'city',
    highlights: ['Colosseum & Forum', 'Testaccio food market', 'Trastevere dinner crawl', 'Vatican Museums'],
    cuisines: ['Cacio e pepe', 'Carbonara', 'Supplì', 'Gelato'],
    packing: {
      essentials: ['Comfortable shoes', 'Refillable bottle for nasoni fountains', 'Crossbody bag'],
      clothing: ['Smart-casual dinner outfit', 'Light layers', 'Shoulder cover for churches'],
    },
    budgetBreakdown: { accommodation: 450, food: 500, transport: 100, activities: 300, misc: 150 },
    travelTips: [
      'Book Colosseum and Vatican tickets online to skip lines.',
      'Eat where the menu is seasonal and not translated into six languages.',
      'Refill your bottle at the free nasoni fountains around the city.',
    ],
    emergencyContacts: ['Emergency: 112', 'Ambulance: 118'],
  },
  {
    userKey: 'diego',
    title: 'Bangkok Street-Food Sprint',
    destination: 'Bangkok',
    country: 'Thailand',
    duration: 4,
    budget: 700,
    budgetType: 'budget',
    travelStyle: 'foodie',
    companions: 'solo',
    startDate: '2025-07-20',
    likes: 68,
    coverImage: 'https://images.unsplash.com/photo-1508009603885-50cf7c579365',
    description: 'Temples at dawn, boat noodles at noon, and rooftop views after dark.',
    overview: 'A fast, flavour-packed four days through temples, canals, and legendary street-food lanes.',
    bestTimeToVisit: 'November to February (cool, dry season)',
    localLanguage: 'Thai',
    currency: 'THB',
    currencySymbol: '\u0e3f',
    dailyBudget: 1400,
    templateKey: 'city',
    highlights: ['Wat Arun at sunrise', 'Chatuchak market', 'Chinatown food crawl', 'Chao Phraya boat ride'],
    cuisines: ['Pad thai', 'Boat noodles', 'Mango sticky rice', 'Som tam'],
    packing: {
      essentials: ['Handheld fan', 'Sunscreen', 'Small cash notes for street stalls'],
      clothing: ['Lightweight breathable clothes', 'Temple-appropriate cover-up', 'Sandals'],
    },
    budgetBreakdown: { accommodation: 160, food: 200, transport: 100, activities: 140, misc: 100 },
    travelTips: [
      'Use the BTS Skytrain and river boats to dodge traffic.',
      'Dress modestly for temples; cover shoulders and knees.',
      'Follow the busiest street stalls for the freshest food.',
    ],
    emergencyContacts: ['Emergency: 191', 'Tourist Police: 1155', 'Ambulance: 1669'],
  },
  {
    userKey: 'diego',
    title: 'Cusco & the Inca Trail',
    destination: 'Cusco',
    country: 'Peru',
    duration: 8,
    budget: 2100,
    budgetType: 'moderate',
    travelStyle: 'adventure',
    companions: 'friends',
    startDate: '2025-06-01',
    likes: 198,
    coverImage: 'https://images.unsplash.com/photo-1526392060635-9d6019884377',
    description: 'Acclimatise in Cusco, trek the Andes, and summit the sunrise at Machu Picchu.',
    overview: 'Eight days from cobblestone Cusco through the Sacred Valley to the classic Inca Trail finish.',
    bestTimeToVisit: 'May to September (dry season)',
    localLanguage: 'Spanish / Quechua',
    currency: 'PEN',
    currencySymbol: 'S/',
    dailyBudget: 260,
    templateKey: 'nature',
    highlights: ['Machu Picchu at sunrise', 'Sacred Valley ruins', 'Rainbow Mountain', 'Cusco San Pedro market'],
    cuisines: ['Ceviche', 'Lomo saltado', 'Aji de gallina', 'Quinoa soup'],
    packing: {
      essentials: ['Broken-in hiking boots', 'Altitude remedies', 'Rain poncho'],
      clothing: ['Layered trekking clothes', 'Warm hat and gloves', 'Sun hat'],
    },
    budgetBreakdown: { accommodation: 560, food: 420, transport: 420, activities: 500, misc: 200 },
    travelTips: [
      'Spend two days acclimatising in Cusco before trekking.',
      'Book the Inca Trail permit months in advance.',
      'Carry small soles in cash for markets and tips.',
    ],
    emergencyContacts: ['Emergency: 105', 'Tourist Police: 0800-22221'],
  },
  {
    userKey: 'lena',
    title: 'Cape Town Family Adventure',
    destination: 'Cape Town',
    country: 'South Africa',
    duration: 9,
    budget: 3000,
    budgetType: 'moderate',
    travelStyle: 'family',
    companions: 'family',
    startDate: '2025-12-15',
    likes: 121,
    coverImage: 'https://images.unsplash.com/photo-1580060839134-75a5edca2e99',
    description: 'Table Mountain, penguins, safaris, and beaches the whole family will love.',
    overview: 'Nine well-paced days mixing city icons, wildlife, and kid-friendly beaches around the Cape.',
    bestTimeToVisit: 'December to February (warm, dry summer)',
    localLanguage: 'English / Afrikaans / Xhosa',
    currency: 'ZAR',
    currencySymbol: 'R',
    dailyBudget: 3800,
    templateKey: 'nature',
    highlights: ['Table Mountain cableway', 'Boulders Beach penguins', 'Cape Point', 'Aquila safari day trip'],
    cuisines: ['Braai', 'Bobotie', 'Cape Malay curry', 'Fresh line fish'],
    packing: {
      essentials: ['High-SPF sunscreen', 'Refillable bottles for the kids', 'Daypack'],
      clothing: ['Swimwear', 'Layers for windy afternoons', 'Comfortable walking shoes'],
    },
    budgetBreakdown: { accommodation: 900, food: 700, transport: 600, activities: 500, misc: 300 },
    travelTips: [
      'Book the Table Mountain cableway on a clear, low-wind morning.',
      'Rent a car; the Cape is spread out and family-friendly to drive.',
      'Keep valuables out of sight and stick to well-travelled areas.',
    ],
    emergencyContacts: ['Emergency: 112 (mobile)', 'Police: 10111', 'Ambulance: 10177'],
  },
  {
    userKey: 'lena',
    title: 'Hanoi & Halong Family Trip',
    destination: 'Hanoi',
    country: 'Vietnam',
    duration: 6,
    budget: 1300,
    budgetType: 'budget',
    travelStyle: 'family',
    companions: 'family',
    startDate: '2025-11-02',
    likes: 84,
    coverImage: 'https://images.unsplash.com/photo-1509030450996-dd1a26dda341',
    description: 'Old Quarter buzz, water-puppet shows, and an overnight cruise in Halong Bay.',
    overview: 'Six days pairing Hanoi\'s lively streets with a restful overnight cruise among Halong\'s karsts.',
    bestTimeToVisit: 'October to December for cool, dry weather',
    localLanguage: 'Vietnamese',
    currency: 'VND',
    currencySymbol: '\u20ab',
    dailyBudget: 1800000,
    templateKey: 'city',
    highlights: ['Old Quarter walk', 'Water-puppet theatre', 'Halong Bay overnight cruise', 'Train Street coffee'],
    cuisines: ['Pho', 'Bun cha', 'Banh mi', 'Egg coffee'],
    packing: {
      essentials: ['Rain jacket', 'Motion-sickness tablets for the cruise', 'Small first-aid kit'],
      clothing: ['Light layers', 'Comfortable walking shoes', 'Modest wear for temples'],
    },
    budgetBreakdown: { accommodation: 360, food: 300, transport: 300, activities: 240, misc: 100 },
    travelTips: [
      'Cross the busy streets slowly and steadily; traffic flows around you.',
      'Pick a reputable Halong cruise operator for safety and comfort.',
      'Carry small notes; many stalls cannot break large bills.',
    ],
    emergencyContacts: ['Police: 113', 'Fire: 114', 'Ambulance: 115'],
  },
  {
    userKey: 'maya',
    title: 'Barcelona Art & Beach',
    destination: 'Barcelona',
    country: 'Spain',
    duration: 5,
    budget: 1350,
    budgetType: 'moderate',
    travelStyle: 'culture',
    companions: 'couple',
    startDate: '2025-06-22',
    likes: 143,
    coverImage: 'https://images.unsplash.com/photo-1583422409516-2895a77efded',
    description: 'Gaudi masterpieces, tapas crawls, and Mediterranean beach afternoons.',
    overview: 'Five days weaving Modernista landmarks with Gothic lanes, tapas, and easy beach time.',
    bestTimeToVisit: 'May, June, and September',
    localLanguage: 'Spanish / Catalan',
    currency: 'EUR',
    currencySymbol: '\u20ac',
    dailyBudget: 120,
    templateKey: 'city',
    highlights: ['Sagrada Familia', 'Park Guell', 'Gothic Quarter tapas', 'Barceloneta beach'],
    cuisines: ['Tapas', 'Paella', 'Pan con tomate', 'Crema catalana'],
    packing: {
      essentials: ['Anti-theft crossbody bag', 'Comfortable shoes', 'Sunscreen'],
      clothing: ['Beachwear', 'Light layers', 'Evening outfit for dinners'],
    },
    budgetBreakdown: { accommodation: 400, food: 400, transport: 100, activities: 300, misc: 150 },
    travelTips: [
      'Book Sagrada Familia and Park Guell tickets ahead of time.',
      'Stay alert for pickpockets on La Rambla and the metro.',
      'Dinner starts late; embrace the 9pm tapas rhythm.',
    ],
    emergencyContacts: ['Emergency: 112', 'Local Police: 092'],
  },
  {
    userKey: 'kenji',
    title: 'Istanbul Bosphorus Crossroads',
    destination: 'Istanbul',
    country: 'Turkey',
    duration: 5,
    budget: 1150,
    budgetType: 'moderate',
    travelStyle: 'culture',
    companions: 'solo',
    startDate: '2025-09-14',
    likes: 112,
    coverImage: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200',
    description: 'Where Europe meets Asia: mosques, bazaars, ferries, and endless mezze.',
    overview: 'Five days spanning two continents through grand mosques, spice markets, and Bosphorus ferries.',
    bestTimeToVisit: 'April to May and September to October',
    localLanguage: 'Turkish',
    currency: 'TRY',
    currencySymbol: '\u20ba',
    dailyBudget: 2500,
    templateKey: 'city',
    highlights: ['Hagia Sophia & Blue Mosque', 'Grand Bazaar', 'Bosphorus ferry', 'Basilica Cistern'],
    cuisines: ['Meze', 'Kebabs', 'Simit', 'Turkish delight & tea'],
    packing: {
      essentials: ['Scarf for mosque visits', 'Comfortable shoes', 'Small cash for markets'],
      clothing: ['Modest layers', 'Light jacket', 'Sun protection'],
    },
    budgetBreakdown: { accommodation: 350, food: 300, transport: 150, activities: 250, misc: 100 },
    travelTips: [
      'Get an Istanbulkart for ferries, trams, and buses.',
      'Dress modestly and carry a scarf for mosque visits.',
      'Take a sunset Bosphorus ferry for the best-value city views.',
    ],
    emergencyContacts: ['Emergency: 112', 'Tourism Police: 0212 527 4503'],
  },
  {
    userKey: 'aisha',
    title: 'Swiss Alps Hiking Sampler',
    destination: 'Interlaken',
    country: 'Switzerland',
    duration: 6,
    budget: 2600,
    budgetType: 'luxury',
    travelStyle: 'adventure',
    companions: 'couple',
    startDate: '2025-07-10',
    likes: 159,
    coverImage: 'https://images.unsplash.com/photo-1531366936337-7c912a4589a7',
    description: 'Cable cars, alpine lakes, and postcard trails in the Bernese Oberland.',
    overview: 'Six days of ridgeline hikes, turquoise lakes, and cog railways from a scenic Interlaken base.',
    bestTimeToVisit: 'July to September for open high trails',
    localLanguage: 'German / French',
    currency: 'CHF',
    currencySymbol: 'CHF ',
    dailyBudget: 360,
    templateKey: 'nature',
    highlights: ['Jungfraujoch railway', 'Lake Brienz boat', 'Schynige Platte trail', 'Lauterbrunnen valley'],
    cuisines: ['Fondue', 'Rosti', 'Raclette', 'Swiss chocolate'],
    packing: {
      essentials: ['Hiking poles', 'Refillable bottle', 'Layered rain protection'],
      clothing: ['Trail shoes', 'Warm mid-layer', 'Sun hat and glasses'],
    },
    budgetBreakdown: { accommodation: 780, food: 560, transport: 560, activities: 400, misc: 300 },
    travelTips: [
      'Consider a regional travel pass for trains and cable cars.',
      'Start high-altitude hikes early to beat afternoon clouds.',
      'Pack a picnic; mountain restaurants are pricey.',
    ],
    emergencyContacts: ['Emergency: 112', 'Alpine Rescue: 1414'],
  },
  {
    userKey: 'diego',
    title: 'Mexico City Culture & Cuisine',
    destination: 'Mexico City',
    country: 'Mexico',
    duration: 5,
    budget: 950,
    budgetType: 'budget',
    travelStyle: 'foodie',
    companions: 'friends',
    startDate: '2025-11-15',
    likes: 74,
    coverImage: 'https://images.unsplash.com/photo-1518659526054-190340b32735',
    description: 'Murals, markets, tacos al pastor, and a day trip to the pyramids.',
    overview: 'Five days of world-class museums, street tacos, and a sunrise climb at Teotihuacan.',
    bestTimeToVisit: 'March to May; November for festivals',
    localLanguage: 'Spanish',
    currency: 'MXN',
    currencySymbol: '$',
    dailyBudget: 1600,
    templateKey: 'city',
    highlights: ['Teotihuacan pyramids', 'Frida Kahlo Museum', 'Coyoacan market', 'Xochimilco trajineras'],
    cuisines: ['Tacos al pastor', 'Chiles en nogada', 'Tamales', 'Churros con chocolate'],
    packing: {
      essentials: ['Sunscreen for high altitude', 'Refillable water bottle', 'Small daypack'],
      clothing: ['Light layers', 'Comfortable walking shoes', 'Evening jacket'],
    },
    budgetBreakdown: { accommodation: 250, food: 300, transport: 120, activities: 180, misc: 100 },
    travelTips: [
      'Take the metro or authorised ride apps rather than street cabs.',
      'Book Frida Kahlo Museum tickets online in advance.',
      'Ease into the 2,200m altitude on your first day.',
    ],
    emergencyContacts: ['Emergency: 911', 'Tourist Assistance: 078'],
  },
];

/**
 * Delete every demo user (and cascade their plans + expenses) so the seed can
 * safely re-run without duplicating data or affecting real accounts.
 * @returns {Promise<number>} Count of demo users removed.
 */
async function purgeDemoData() {
  const emails = DEMO_USERS.map((u) => u.email);
  const removed = await User.destroy({ where: { email: { [Op.in]: emails } } });
  return removed;
}

/**
 * Insert all demo users, plans, and a handful of expenses; recompute
 * per-plan totalExpenses and per-user totalTrips.
 * @returns {Promise<{users:number, plans:number, expenses:number}>}
 */
async function insertDemoData() {
  // Create users (plaintext password -> hashed by the beforeSave hook).
  const usersByKey = {};
  for (const spec of DEMO_USERS) {
    const user = await User.create({
      name: spec.name,
      email: spec.email,
      password: DEMO_PASSWORD,
      bio: spec.bio,
      avatar: null,
      totalTrips: 0,
    });
    usersByKey[spec.key] = user;
  }

  let planCount = 0;
  let expenseCount = 0;
  const planCountByUser = {};

  for (const cfg of PLAN_SEEDS) {
    const author = usersByKey[cfg.userKey];
    if (!author) {
      throw new Error(`Plan "${cfg.title}" references unknown demo user key "${cfg.userKey}".`);
    }

    const itinerary = buildItinerary({
      ...cfg,
      dayTemplates: DAY_TEMPLATES[cfg.templateKey],
    });

    const plan = await TravelPlan.create({
      title: cfg.title,
      destination: cfg.destination,
      country: cfg.country,
      duration: cfg.duration,
      budget: cfg.budget,
      budgetType: cfg.budgetType,
      travelStyle: cfg.travelStyle,
      companions: cfg.companions,
      startDate: cfg.startDate,
      description: cfg.description,
      coverImage: cfg.coverImage || null,
      isPublic: true,
      aiGenerated: true,
      likes: cfg.likes,
      userId: author.id,
      itinerary,
      highlights: cfg.highlights,
      cuisines: cfg.cuisines,
      packingList: [
        ...cfg.packing.essentials,
        ...cfg.packing.clothing,
      ],
      totalExpenses: 0,
    });
    planCount += 1;
    planCountByUser[cfg.userKey] = (planCountByUser[cfg.userKey] || 0) + 1;

    // Attach expenses to the subset of plans that define them.
    if (Array.isArray(cfg.expenses) && cfg.expenses.length > 0) {
      let total = 0;
      for (const e of cfg.expenses) {
        await Expense.create({
          planId: plan.id,
          userId: author.id,
          category: e.category,
          amount: e.amount,
          currency: cfg.currency,
          description: e.description,
          date: e.date,
        });
        expenseCount += 1;
        total += Number(e.amount);
      }
      plan.totalExpenses = total;
      await plan.save();
    }
  }

  // Stamp each demo user's trip count to match the plans they authored.
  for (const spec of DEMO_USERS) {
    const count = planCountByUser[spec.key] || 0;
    usersByKey[spec.key].totalTrips = count;
    await usersByKey[spec.key].save();
  }

  return { users: DEMO_USERS.length, plans: planCount, expenses: expenseCount };
}

/**
 * Orchestrate the seed run: connect, ensure schema, purge old demo rows,
 * insert fresh demo data, report a summary, and exit cleanly.
 */
async function run() {
  try {
    console.log('WanderAI seed — connecting to the database...');
    await sequelize.authenticate();
    await syncDatabase();

    const removed = await purgeDemoData();
    if (removed > 0) {
      console.log(`Cleared ${removed} existing demo user(s) (plans + expenses cascaded).`);
    }

    const summary = await insertDemoData();

    console.log('\nDemo data seeded successfully:');
    console.log(`  Users:    ${summary.users}`);
    console.log(`  Plans:    ${summary.plans} (all public)`);
    console.log(`  Expenses: ${summary.expenses}`);
    console.log(`\nDemo login password for every account: ${DEMO_PASSWORD}`);
    console.log('Demo accounts:');
    for (const u of DEMO_USERS) {
      console.log(`  - ${u.email}`);
    }

    await sequelize.close();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    try {
      await sequelize.close();
    } catch (closeErr) {
      console.error('Also failed closing the connection:', closeErr);
    }
    process.exit(1);
  }
}

run();
