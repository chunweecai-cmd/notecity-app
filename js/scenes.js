// Usage scenes. One engine, four entry contexts: school, company, government, community training.
export const SCENES = {
  school: { label: 'School / university', emoji: '🎓', speaker: 'a lecture', unit: 'classmates', group: 'class', districts: 'school', adult: false, sample: 'school' },
  work: { label: 'Company training', emoji: '💼', speaker: 'a manager briefing or training', unit: 'teammates', group: 'team', districts: 'work', adult: true, sample: 'work' },
  gov: { label: 'Government / public service', emoji: '🏛️', speaker: 'an official briefing or policy training', unit: 'colleagues', group: 'office', districts: 'work', adult: true, sample: 'gov' },
  community: { label: 'Community & evening classes', emoji: '🌱', speaker: 'a community class or workshop', unit: 'learners', group: 'cohort', districts: 'school', adult: true, sample: 'community' }
};
export const sceneOf = mode => SCENES[mode] || SCENES.school;
export const isOrgScene = mode => !!sceneOf(mode).adult;

// Circles: study groups organized by what people are learning, not by city.
export const TRACKS = [
  { id: 'apbio', name: 'AP Biology', emoji: '🧬', kw: ['cell', 'atp', 'dna', 'gene', 'enzyme', 'respiration'] },
  { id: 'apush', name: 'AP US History', emoji: '🏛️', kw: ['war', 'president', 'revolution', 'treaty', 'century'] },
  { id: 'gcse', name: 'GCSE Science', emoji: '🔬', kw: ['photosynthesis', 'force', 'energy', 'number', 'equation'] },
  { id: 'alevel', name: 'A-Levels', emoji: '📘', kw: ['derivative', 'integral', 'momentum', 'poem', 'theory'] },
  { id: 'ielts', name: 'IELTS / TOEFL', emoji: '🌍', kw: ['synonym', 'essay', 'listening', 'vocabulary', 'grammar'] },
  { id: 'mcat', name: 'Pre-med / MCAT', emoji: '🩺', kw: ['blood', 'hormone', 'metabolism', 'diagnosis', 'pharmac'] },
  { id: 'nursing', name: 'Nursing & first aid', emoji: '🚑', kw: ['cpr', 'wound', 'patient', 'dose', 'bleeding'] },
  { id: 'cyber', name: 'Cyber & data privacy', emoji: '🔐', kw: ['password', 'phishing', 'privacy', 'consent', 'breach'] },
  { id: 'food', name: 'Food safety & retail', emoji: '🥗', kw: ['food', 'allergen', 'sanitiz', 'temperature', 'handwash'] },
  { id: 'onboard', name: 'New-hire onboarding', emoji: '🧑‍💼', kw: ['policy', 'payroll', 'handbook', 'benefit', 'schedule'] }
];

export function trackFor(texts) {
  const t = texts.join(' ').toLowerCase();
  let best = null, score = 0;
  for (const tr of TRACKS) {
    const s = tr.kw.filter(k => t.includes(k)).length;
    if (s > score) { score = s; best = tr; }
  }
  return best;
}
