// ai.js — Mira, the Ash Warden: a readable, greedy lane-duel opponent.
// Her hand is face up and her intent is announced, so every play she makes
// can be read and countered: she shores up lanes you are winning, presses
// lanes she can break through, and saves nothing she can afford to use.

import { LANES, lanePower, LANE_CAPACITY } from './engine.js';

const ABILITY_VALUE = { shield: 2.2, splash: 2.4, draw: 2.6, heal: 1.8, thorns: 1.6, spark: 1.7 };

// Score one possible play: raw body, home-lane and rally bonuses, blocking
// a lane you threaten, and pressing a lane that is open to your hero.
export function scoreAiPlay(state, card, laneIndex) {
  const foe = state.foe;
  let score = card.atk * 1.5 + card.hp * 0.9 + (ABILITY_VALUE[card.ability] || 0);
  if (card.faction === LANES[laneIndex].home || card.faction === 'star') score += 1.6;
  const kin = foe.lanes[laneIndex].filter((c) => c.faction === card.faction || c.faction === 'star');
  if (kin.length > 0) score += 1.8;

  const yourPower = lanePower(state, 'you', laneIndex);
  const herPower = lanePower(state, 'foe', laneIndex);
  const yourCards = state.you.lanes[laneIndex].length;
  const herCards = foe.lanes[laneIndex].length;

  if (yourCards > 0 && herCards === 0) score += 3.2; // plug a leak to her hero
  if (yourPower > herPower + 2) score += 2.0; // shore up a losing lane
  if (yourCards === 0) score += card.atk * 0.9; // open lane: face damage
  if (card.ability === 'heal' && foe.life <= 10) score += 2.5;
  if (card.ability === 'splash' && yourCards >= 2) score += 2.5;
  if (card.ability === 'spark' && yourCards >= 1) score += 1.2;
  score -= card.cost * 0.35; // prefer efficient bodies early
  return score;
}

// The single best play Mira can afford right now, or null to pass.
export function chooseAiPlay(state) {
  let best = null;
  state.foe.hand.forEach((card, handIndex) => {
    if (card.cost > state.foe.energy) return;
    for (let laneIndex = 0; laneIndex < LANES.length; laneIndex += 1) {
      if (state.foe.lanes[laneIndex].length >= LANE_CAPACITY) continue;
      const score = scoreAiPlay(state, card, laneIndex);
      if (!best || score > best.score) best = { handIndex, laneIndex, score, card };
    }
  });
  return best;
}

// What Mira is visibly planning, announced above her hand each round.
export function aiIntent(state) {
  const openThreat = [0, 1, 2].find(
    (i) => state.you.lanes[i].length > 0 && state.foe.lanes[i].length === 0,
  );
  if (openThreat !== undefined) {
    return `Mira eyes ${LANES[openThreat].name} — she must plug that lane or bleed.`;
  }
  const pressured = [0, 1, 2].find((i) => lanePower(state, 'you', i) > lanePower(state, 'foe', i) + 3);
  if (pressured !== undefined) {
    return `Mira is losing ${LANES[pressured].name} and will shore it up.`;
  }
  const breakthrough = [0, 1, 2].find(
    (i) => state.foe.lanes[i].length > 0 && state.you.lanes[i].length === 0,
  );
  if (breakthrough !== undefined) {
    return `Mira will press ${LANES[breakthrough].name} — block it or take the hit.`;
  }
  const big = state.foe.hand.find((card) => card.cost >= 5 && card.cost <= state.foe.maxEnergy + 2);
  if (big) return `Mira is saving energy for ${big.name} (${big.cost}◆).`;
  return 'Mira studies the lanes, weighing home ground and rallies.';
}
