// Static content: sample notes, daily puzzle bank, districts, classmates.
// All text is original; no third-party textbook content.

export const SAMPLES = {
  school: {
    title: 'Bio 101 · Cellular Respiration',
    text: `Cellular respiration is the process cells use to turn glucose into usable energy in the form of ATP. ATP stands for adenosine triphosphate, and it acts as the energy currency of the cell. The process has three main stages: glycolysis, the Krebs cycle, and the electron transport chain. Glycolysis happens in the cytoplasm and splits one glucose molecule into two molecules of pyruvate. Glycolysis does not need oxygen and produces a net gain of two ATP. When oxygen is present, pyruvate moves into the mitochondria. The mitochondria are often called the powerhouse of the cell because most ATP is made there. The Krebs cycle takes place in the mitochondrial matrix and releases carbon dioxide as a waste product. The Krebs cycle also loads electrons onto carrier molecules called NADH and FADH2. The electron transport chain is found in the inner mitochondrial membrane. The electron transport chain uses the electrons from NADH to pump protons and drive ATP synthase. Oxygen is the final electron acceptor and combines with hydrogen to form water. Without oxygen, cells switch to fermentation, which regenerates NAD+ but yields far less ATP. In human muscle cells, fermentation produces lactic acid during intense exercise. In total, aerobic respiration can produce about 30 to 32 ATP from a single glucose molecule.`
  },
  work: {
    title: 'Store Training · Food Safety Basics',
    text: `Food safety training protects customers and keeps the store compliant with health inspections. The danger zone is the temperature range between 40°F and 140°F, where bacteria grow fastest. Cold food must be held at 40°F or below, and hot food must be held at 140°F or above. Cross-contamination happens when bacteria move from raw food to ready-to-eat food. Staff prevent cross-contamination by using separate cutting boards for raw meat and fresh produce. Handwashing must last at least 20 seconds with soap and warm water. Gloves are not a replacement for handwashing and must be changed after touching raw meat. The FIFO rule means first in, first out, so older stock is used before newer stock. Every container in the walk-in cooler needs a label with the product name and the date it was prepared. Allergens such as peanuts, milk, and shellfish must be listed clearly on the menu board. If a customer reports an allergic reaction, the shift manager must be informed immediately. A probe thermometer should be sanitized before and after every use. Cleaning removes visible dirt, while sanitizing reduces bacteria to safe levels.`
  },
  gov: {
    title: 'Public Service · Data Privacy Briefing',
    text: `Personal data is any information that can identify a living person, directly or indirectly. Special category data includes health records, biometrics, ethnicity and political opinions, and needs a stronger legal basis. Informed consent means the person understands what data is collected, why, and how to withdraw. Data minimisation means collecting only what the service actually needs. Every caseworker must record the purpose of processing before entering a client record. A data breach is any accidental loss, theft or unauthorised disclosure of personal data. Suspected breaches must be reported to the privacy officer within 24 hours of discovery. Access to client records follows least privilege, so staff only open files they need for an active case. Records must be deleted when the retention period ends, unless a legal hold applies. A subject access request is a resident asking for a copy of their own data, and it must be answered within one month. Automated decisions that significantly affect a person require a human review. Sensitive information should never be sent by ordinary email; use the secure portal instead.`
  },
  community: {
    title: 'Community Course · First Aid Basics',
    text: `The first steps in an emergency are DRSABCD: danger, response, send for help, airway, breathing, CPR and defibrillation. Call emergency services as soon as the person is unresponsive and not breathing normally. Chest compressions should be about five to six centimetres deep and given at 100 to 120 per minute. An automated external defibrillator gives voice prompts and analyses the heart rhythm, and it will not shock a healthy heart. The recovery position keeps the airway open for an unconscious person who is breathing. Severe bleeding is controlled with direct pressure on the wound using a clean dressing. A burn should be cooled with running water for at least twenty minutes and never covered with ice. For choking in a conscious adult, give five back blows and then five abdominal thrusts. Do not move a person with a suspected spinal injury unless they are in danger. Shock can follow serious injury, and signs include pale skin, fast breathing and confusion. St John and the Red Cross run free first aid courses in most communities.`
  }
};

// Daily City Puzzle bank (original questions). 5 picked per day, same for everyone.
export const DAILY = [
  ['Which organelle makes most of a cell\'s ATP?', ['Nucleus', 'Mitochondria', 'Ribosome', 'Golgi body'], 1],
  ['What gas do plants absorb for photosynthesis?', ['Oxygen', 'Nitrogen', 'Carbon dioxide', 'Helium'], 2],
  ['DNA is shaped like a…', ['Single helix', 'Double helix', 'Triangle', 'Ring'], 1],
  ['What is the chemical symbol for sodium?', ['So', 'Sd', 'Na', 'Sn'], 2],
  ['Which law says every action has an equal and opposite reaction?', ['Newton\'s 1st', 'Newton\'s 2nd', 'Newton\'s 3rd', 'Ohm\'s law'], 2],
  ['What is the unit of electrical resistance?', ['Volt', 'Ohm', 'Watt', 'Ampere'], 1],
  ['When demand rises and supply stays the same, price usually…', ['Falls', 'Rises', 'Stays fixed', 'Becomes zero'], 1],
  ['GDP measures…', ['A country\'s total output', 'Government debt', 'Population', 'Inflation only'], 0],
  ['Opportunity cost is…', ['The price tag', 'The next best alternative given up', 'A tax', 'Total profit'], 1],
  ['Which data structure works first-in, first-out?', ['Stack', 'Queue', 'Tree', 'Graph'], 1],
  ['What does CPU stand for?', ['Central Processing Unit', 'Core Power Unit', 'Computer Program Utility', 'Central Print Unit'], 0],
  ['Binary 101 equals which decimal number?', ['3', '4', '5', '6'], 2],
  ['The Magna Carta was sealed in…', ['1066', '1215', '1492', '1776'], 1],
  ['Who was the first President of the United States?', ['Lincoln', 'Jefferson', 'Washington', 'Adams'], 2],
  ['The Industrial Revolution began in…', ['France', 'Britain', 'Japan', 'Canada'], 1],
  ['A haiku traditionally has how many lines?', ['2', '3', '4', '5'], 1],
  ['Which word is a synonym of "brief"?', ['Lengthy', 'Short', 'Loud', 'Bright'], 1],
  ['"Their", "there" and "they\'re" are examples of…', ['Antonyms', 'Homophones', 'Acronyms', 'Idioms'], 1],
  ['What is 15% of 200?', ['15', '20', '30', '35'], 2],
  ['The derivative of x² is…', ['x', '2x', 'x³', '2'], 1],
  ['A triangle\'s interior angles add up to…', ['90°', '180°', '270°', '360°'], 1],
  ['Which blood cells fight infection?', ['Red blood cells', 'White blood cells', 'Platelets', 'Plasma'], 1],
  ['Water boils at sea level at…', ['50°C', '90°C', '100°C', '120°C'], 2],
  ['Which planet is known as the Red Planet?', ['Venus', 'Mars', 'Jupiter', 'Mercury'], 1],
  ['Photosynthesis mainly happens in the…', ['Roots', 'Chloroplasts', 'Mitochondria', 'Stem cells'], 1],
  ['A "bear market" means prices are…', ['Rising', 'Falling', 'Frozen', 'Doubling'], 1],
  ['In a sentence, the verb usually shows…', ['A place', 'An action or state', 'A name', 'A number'], 1],
  ['Which is a renewable energy source?', ['Coal', 'Natural gas', 'Wind', 'Oil'], 2]
];

export const DISTRICTS = {
  school: [
    { id: 'hospital', name: 'Hospital Ward', icon: 'fa-heartbeat', color: 'rose', npc: 'maya', words: ['cell', 'protein', 'dna', 'organ', 'atp', 'enzyme', 'glucose', 'blood', 'bio', 'mitochondria', 'tissue', 'gene'] },
    { id: 'market', name: 'Market Square', icon: 'fa-shopping-basket', color: 'amber', npc: 'leo', words: ['price', 'demand', 'supply', 'market', 'cost', 'gdp', 'econom', 'tax', 'trade', 'profit', 'inflation'] },
    { id: 'startup', name: 'Startup Park', icon: 'fa-code', color: 'sky', npc: 'ada', words: ['code', 'algorithm', 'data', 'function', 'array', 'computer', 'program', 'binary', 'network', 'software'] },
    { id: 'museum', name: 'History Museum', icon: 'fa-university', color: 'violet', npc: 'sam', words: ['war', 'empire', 'king', 'century', 'revolution', 'treaty', 'president', 'ancient', 'colon'] },
    { id: 'library', name: 'Old Library', icon: 'fa-book', color: 'emerald', npc: 'sam', words: [] }
  ],
  work: [
    { id: 'safety', name: 'Safety Yard', icon: 'fa-shield', color: 'rose', npc: 'jo', words: ['safety', 'food', 'temperature', 'hazard', 'allergen', 'clean', 'sanitiz', 'compliance'] },
    { id: 'sales', name: 'Sales Floor', icon: 'fa-line-chart', color: 'amber', npc: 'leo', words: ['customer', 'sale', 'price', 'revenue', 'upsell', 'service', 'refund'] },
    { id: 'onboard', name: 'Onboarding Hub', icon: 'fa-id-badge', color: 'sky', npc: 'jo', words: ['policy', 'benefit', 'payroll', 'handbook', 'schedule', 'team'] },
    { id: 'hall', name: 'Leadership Hall', icon: 'fa-bullhorn', color: 'violet', npc: 'ada', words: ['strategy', 'goal', 'quarter', 'okr', 'vision', 'meeting'] },
    { id: 'archive', name: 'Archive', icon: 'fa-archive', color: 'emerald', npc: 'jo', words: [] }
  ]
};

export const CLASSMATES = ['Jordan', 'Priya', 'Mateo', 'Chloe', 'Ethan', 'Aisha', 'Liam', 'Sofia', 'Noah', 'Mei', 'Oliver', 'Zara', 'Lucas', 'Hana', 'Ben', 'Amara'];
export const DEPARTMENTS = ['Front of House', 'Kitchen', 'Stockroom', 'Management'];

// Seed legends shown in "City Legends" (written as anonymous senior tips).
export const SEED_LEGENDS = [
  'The final always has one question that mixes glycolysis and fermentation. Practice both together.',
  'Draw the electron transport chain from memory once a day the week before the exam.',
  'Office hours on Thursday are the quietest — go then if you are stuck.',
  'Most points are lost on units. Write the unit next to every number.'
];

export const SHOP = [
  { id: 'lantern', name: 'Paper Lanterns', icon: '🏮', cost: 40 },
  { id: 'tree', name: 'Cherry Tree', icon: '🌸', cost: 60 },
  { id: 'fountain', name: 'Fountain', icon: '⛲', cost: 90 },
  { id: 'bench', name: 'Study Bench', icon: '🪑', cost: 30 },
  { id: 'rocket', name: 'Rocket Statue', icon: '🚀', cost: 120 },
  { id: 'dragon', name: 'Dragon Kite', icon: '🐉', cost: 150 }
];

export const SEASON_REWARDS = ['🎒 Backpack skin', '🏮 Lantern street', '🦊 Fox guardian skin', '🌙 Night sky theme', '🎨 Mural wall', '🐉 Dragon gate', '🌸 Spring plaza', '⭐ Star badge', '🏯 Pagoda tower', '👑 Season crown'];
