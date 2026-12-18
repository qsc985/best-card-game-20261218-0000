// cards.js — the four factions, the card pool, and seeded deck building.
// Every card is told apart by colour AND shape: Ember is an orange flame,
// Tide a blue wave-drop, Thorn a green leaf-spike, Star a violet star.

export const FACTIONS = {
  ember: { name: 'Ember', color: '#ff7a33', deep: '#8a2f0d', soft: '#ffe3d1', shape: 'flame' },
  tide: { name: 'Tide', color: '#2fb3e8', deep: '#0d4d73', soft: '#d8f2fd', shape: 'wave' },
  thorn: { name: 'Thorn', color: '#4fc463', deep: '#175c2a', soft: '#dcf6df', shape: 'leaf' },
  star: { name: 'Star', color: '#b78cff', deep: '#4b2a86', soft: '#ecdefc', shape: 'star' },
};

// Ability keywords, shown on the card face with a one-line explanation.
export const ABILITIES = {
  shield: { label: 'Shield', text: 'Blocks the first hit' },
  splash: { label: 'Splash', text: 'Hits the whole lane' },
  draw: { label: 'Insight', text: 'Draw a card' },
  heal: { label: 'Mend', text: 'Heal your hero 3' },
  thorns: { label: 'Thorns', text: 'Attackers take 1' },
  spark: { label: 'Spark', text: 'Zaps the lane for 1' },
};

// id, name, faction, cost, attack, health, ability (or null), flavour line.
const POOL_ROWS = [
  ['cinder-imp', 'Cinder Imp', 'ember', 1, 2, 1, 'spark', 'It giggles as it burns.'],
  ['ash-lancer', 'Ash Lancer', 'ember', 2, 3, 2, null, 'First through the smoke.'],
  ['pyre-herald', 'Pyre Herald', 'ember', 3, 2, 4, 'draw', 'Reads fortunes in cinders.'],
  ['coal-brute', 'Coal Brute', 'ember', 4, 5, 4, null, 'Slow, then all at once.'],
  ['ember-titan', 'Ember Titan', 'ember', 6, 7, 6, 'splash', 'The mountain stands up.'],
  ['reef-singer', 'Reef Singer', 'tide', 1, 1, 3, 'heal', 'Her song knits wounds.'],
  ['tide-guard', 'Tide Guard', 'tide', 2, 1, 5, 'shield', 'The shore does not move.'],
  ['mist-duelist', 'Mist Duelist', 'tide', 3, 4, 3, null, 'Gone before the splash.'],
  ['wave-caller', 'Wave Caller', 'tide', 4, 4, 4, 'draw', 'The sea answers letters.'],
  ['deep-elder', 'Deep Elder', 'tide', 7, 6, 9, 'shield', 'Older than the coastline.'],
  ['bramble-sprite', 'Bramble Sprite', 'thorn', 1, 1, 2, 'thorns', 'Mind the prickles.'],
  ['briar-archer', 'Briar Archer', 'thorn', 3, 4, 2, 'spark', 'Every arrow a seed.'],
  ['thorn-warden', 'Thorn Warden', 'thorn', 3, 2, 5, 'shield', 'Roots hold the gate.'],
  ['groveheart', 'Groveheart', 'thorn', 5, 4, 7, 'heal', 'A heartbeat in the wood.'],
  ['elder-oak', 'Elder Oak', 'thorn', 6, 5, 9, 'thorns', 'It remembers every axe.'],
  ['lantern-moth', 'Lantern Moth', 'star', 1, 2, 1, null, 'Chases a brighter dark.'],
  ['star-scribe', 'Star Scribe', 'star', 2, 1, 3, 'draw', 'Writes tomorrow early.'],
  ['comet-knight', 'Comet Knight', 'star', 4, 5, 3, 'spark', 'Arrives loudly, leaves fast.'],
  ['astral-oracle', 'Astral Oracle', 'star', 5, 3, 6, 'draw', 'Sees three turns ahead.'],
  ['void-herald', 'Void Herald', 'star', 7, 8, 7, 'splash', 'The sky opens its eye.'],
];

export const CARD_POOL = POOL_ROWS.map(([id, name, faction, cost, atk, hp, ability, flavour]) =>
  ({ id, name, faction, cost, atk, hp, ability, flavour }));

export function cardById(id) {
  return CARD_POOL.find((card) => card.id === id);
}

// A small deterministic RNG so a seed always deals the same duel.
export function seededRng(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

let instanceCounter = 0;

// A live copy of a pool card, with its own current health and shield state.
export function instantiate(card) {
  instanceCounter += 1;
  return {
    uid: instanceCounter,
    id: card.id,
    name: card.name,
    faction: card.faction,
    cost: card.cost,
    atk: card.atk,
    hp: card.hp,
    maxHp: card.hp,
    ability: card.ability,
    flavour: card.flavour,
    shieldUp: card.ability === 'shield',
    justPlayed: false,
    hurtFlash: false,
  };
}

// Each duelist brings 24 cards: every pool card once, plus a second copy of
// the cheap openers, shuffled by the match seed.
export function buildDeck(rng) {
  const cheap = CARD_POOL.filter((card) => card.cost <= 2);
  const cards = [...CARD_POOL, ...cheap.slice(0, 4)].map(instantiate);
  for (let i = cards.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}
