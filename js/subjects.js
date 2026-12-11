// One-tap starter lectures for visitors with no material to hand ("I don't have notes" is the #1 reason
// people leave before their first note). Our own text, so no copyright tick is needed for these.
import { SAMPLES } from './data.js';

export const SUBJECTS = [
  { id: 'bio', label: 'Biology', icon: '🧬', ...SAMPLES.school },
  {
    id: 'psych', label: 'Psychology', icon: '🧠', title: 'Psych 101 · Memory and Forgetting',
    text: `Memory has three stages: encoding, storage and retrieval. Encoding is how information gets into memory in the first place, and attention is required for it. Short-term memory holds about seven items for roughly twenty seconds unless they are rehearsed. Long-term memory has an almost unlimited capacity and can last for decades. The forgetting curve, described by Hermann Ebbinghaus, shows that most forgetting happens within the first day after learning. Spaced repetition fights the forgetting curve by reviewing material at increasing intervals, such as one, three, seven and fourteen days. The testing effect means that retrieving information from memory strengthens it more than rereading does. Interference happens when old and new memories compete: proactive interference is when old learning blocks new learning, and retroactive interference is when new learning disrupts old memories. Sleep helps consolidate memories, moving them from fragile short-term traces into stable long-term storage.`
  },
  {
    id: 'econ', label: 'Economics', icon: '📈', title: 'Econ 101 · Supply and Demand',
    text: `The law of demand states that when the price of a good rises, the quantity demanded falls, all else being equal. The law of supply states that when the price rises, producers are willing to supply more. The equilibrium price is where the quantity supplied equals the quantity demanded. A shortage happens when the price is below equilibrium, so quantity demanded is greater than quantity supplied. A surplus happens when the price is above equilibrium. A change in price causes a movement along the demand curve, while a change in income, tastes or the price of related goods shifts the whole curve. Substitutes are goods used in place of each other, so a rise in the price of one increases demand for the other. Complements are goods used together, so a rise in the price of one lowers demand for the other. Price elasticity of demand measures how strongly quantity demanded responds to a change in price; demand for necessities is usually inelastic.`
  },
  {
    id: 'chem', label: 'Chemistry', icon: '⚗️', title: 'Chem 101 · Acids and Bases',
    text: `An acid is a substance that donates hydrogen ions, and a base is a substance that accepts hydrogen ions. The pH scale runs from 0 to 14 and measures how acidic or basic a solution is. A pH of 7 is neutral, below 7 is acidic and above 7 is basic. Each step on the pH scale is a tenfold change in hydrogen ion concentration, so a pH of 3 is ten times more acidic than a pH of 4. Strong acids such as hydrochloric acid ionize completely in water, while weak acids such as acetic acid ionize only partly. Neutralization is the reaction between an acid and a base that produces water and a salt. Indicators such as litmus change colour depending on pH: litmus turns red in acid and blue in base. A buffer is a solution that resists changes in pH when small amounts of acid or base are added, and blood uses buffers to stay close to a pH of 7.4.`
  }
];

export const subjectById = id => SUBJECTS.find(s => s.id === id);
