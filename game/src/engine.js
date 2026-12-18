// engine.js — match state and rules for Emberfall Duels.
// Three lanes, two heroes at 24 life. On your turn you spend energy to play
// cards into lanes; when you end the turn your cards strike across their
// lane — the first enemy there, or the enemy hero if the lane is open.
// A card in its home lane gains +1 attack, Star cards are wild, and two or
// more cards of one faction in a lane rally each other for +1 attack.

import { buildDeck, seededRng } from './cards.js';

export const LANES = [
  { name: 'Ember Rise', home: 'ember', motto: 'Ember cards strike +1 here' },
  { name: 'Tide Hollow', home: 'tide', motto: 'Tide cards strike +1 here' },
  { name: 'Thorn Vale', home: 'thorn', motto: 'Thorn cards strike +1 here' },
];

export const MAX_LIFE = 24;
export const MAX_ROUNDS = 12;
export const LANE_CAPACITY = 3;

function makeDuelist(name, title, deck) {
  return {
    name, title,
    life: MAX_LIFE, maxLife: MAX_LIFE,
    energy: 0, maxEnergy: 0,
    deck, hand: [],
    lanes: [[], [], []],
    cardsPlayed: 0, damageDealt: 0,
  };
}

export function createMatch(seed) {
  const rng = seededRng(seed);
  const state = {
    seed,
    round: 1,
    turn: 'you',
    phase: 'play',
    winner: null,
    you: makeDuelist('You', 'the Emberfall challenger', buildDeck(rng)),
    foe: makeDuelist('Mira', 'Ash Warden of the Vale', buildDeck(rng)),
    log: ['Mira shuffles her deck and smiles. “Three lanes. No mercy.”'],
  };
  drawCards(state, 'you', 5);
  drawCards(state, 'foe', 5);
  beginTurn(state, 'you', false);
  return state;
}

export function otherSide(side) {
  return side === 'you' ? 'foe' : 'you';
}

export function drawCards(state, side, count) {
  const duelist = state[side];
  for (let i = 0; i < count; i += 1) {
    if (duelist.deck.length === 0) {
      duelist.life -= 1;
      pushLog(state, `${duelist.name} has no cards left — fatigue bites for 1.`);
    } else if (duelist.hand.length < 8) {
      duelist.hand.push(duelist.deck.pop());
    }
  }
}

export function pushLog(state, text) {
  state.log.push(text);
  if (state.log.length > 6) state.log.shift();
}

// Energy grows by one each round, from 3 up to 8, and refills every turn.
export function beginTurn(state, side, draw = true) {
  const duelist = state[side];
  state.turn = side;
  duelist.maxEnergy = Math.min(3 + state.round - 1, 8);
  duelist.energy = duelist.maxEnergy;
  if (draw) drawCards(state, side, 1);
}

// Home-lane bonus plus same-faction rally; Star counts as every faction.
export function attackBonus(state, side, laneIndex, card) {
  const laneCards = state[side].lanes[laneIndex];
  let bonus = 0;
  if (card.faction === LANES[laneIndex].home || card.faction === 'star') bonus += 1;
  const kin = laneCards.filter((c) => c !== card && (c.faction === card.faction || c.faction === 'star' || card.faction === 'star'));
  if (kin.length >= 1 && laneCards.length >= 2) bonus += 1;
  return bonus;
}

export function effectiveAttack(state, side, laneIndex, card) {
  return card.atk + attackBonus(state, side, laneIndex, card);
}

export function lanePower(state, side, laneIndex) {
  return state[side].lanes[laneIndex]
    .reduce((sum, card) => sum + effectiveAttack(state, side, laneIndex, card), 0);
}

export function canPlay(state, side, card, laneIndex) {
  const duelist = state[side];
  return state.phase === 'play'
    && duelist.energy >= card.cost
    && duelist.lanes[laneIndex].length < LANE_CAPACITY;
}

// Damage to a card on the table; a raised shield swallows the whole hit.
export function damageCard(state, ownerSide, laneIndex, card, amount, sourceName) {
  if (amount <= 0) return;
  if (card.shieldUp) {
    card.shieldUp = false;
    pushLog(state, `${card.name}'s shield shatters, blocking ${sourceName}.`);
    return;
  }
  card.hp -= amount;
  card.hurtFlash = true;
  pushLog(state, `${sourceName} hits ${card.name} for ${amount}.`);
  if (card.hp <= 0) {
    const lane = state[ownerSide].lanes[laneIndex];
    const at = lane.indexOf(card);
    if (at >= 0) lane.splice(at, 1);
    pushLog(state, `${card.name} falls.`);
  }
}

export function damageHero(state, side, amount, sourceName) {
  state[side].life -= amount;
  state[otherSide(side)].damageDealt += amount;
  pushLog(state, `${sourceName} strikes ${state[side].name} for ${amount}!`);
}

// Play a hand card into a lane and fire its arrival ability.
export function playCard(state, side, handIndex, laneIndex) {
  const duelist = state[side];
  const card = duelist.hand[handIndex];
  if (!card || !canPlay(state, side, card, laneIndex)) return false;
  duelist.hand.splice(handIndex, 1);
  duelist.energy -= card.cost;
  duelist.cardsPlayed += 1;
  card.justPlayed = true;
  duelist.lanes[laneIndex].push(card);
  pushLog(state, `${duelist.name} plays ${card.name} into ${LANES[laneIndex].name}.`);

  if (card.ability === 'draw') drawCards(state, side, 1);
  if (card.ability === 'heal') {
    duelist.life = Math.min(duelist.maxLife, duelist.life + 3);
    pushLog(state, `${card.name} mends ${duelist.name} back to ${duelist.life}.`);
  }
  if (card.ability === 'spark') {
    const foes = [...state[otherSide(side)].lanes[laneIndex]];
    for (const foe of foes) damageCard(state, otherSide(side), laneIndex, foe, 1, `${card.name}'s spark`);
  }
  checkForWinner(state);
  return true;
}

// The attacking side's cards strike lane by lane, front card first.
export function resolveCombat(state, attackerSide) {
  const defenderSide = otherSide(attackerSide);
  for (let laneIndex = 0; laneIndex < LANES.length; laneIndex += 1) {
    const attackers = [...state[attackerSide].lanes[laneIndex]];
    for (const attacker of attackers) {
      if (!state[attackerSide].lanes[laneIndex].includes(attacker)) continue;
      const power = effectiveAttack(state, attackerSide, laneIndex, attacker);
      const defenders = state[defenderSide].lanes[laneIndex];
      if (defenders.length === 0) {
        damageHero(state, defenderSide, power, attacker.name);
      } else {
        const front = defenders[0];
        if (attacker.ability === 'splash' && defenders.length > 1) {
          const splash = Math.ceil(power / 2);
          for (const extra of [...defenders.slice(1)]) {
            damageCard(state, defenderSide, laneIndex, extra, splash, `${attacker.name}'s splash`);
          }
        }
        damageCard(state, defenderSide, laneIndex, front, power, attacker.name);
        if (front.ability === 'thorns' && state[attackerSide].lanes[laneIndex].includes(attacker)) {
          damageCard(state, attackerSide, laneIndex, attacker, 1, `${front.name}'s thorns`);
        }
      }
      if (checkForWinner(state)) return;
    }
  }
}

export function checkForWinner(state) {
  if (state.winner) return true;
  if (state.foe.life <= 0 && state.you.life > 0) state.winner = 'you';
  else if (state.you.life <= 0) state.winner = 'foe';
  else if (state.round > MAX_ROUNDS) {
    if (state.you.life !== state.foe.life) {
      state.winner = state.you.life > state.foe.life ? 'you' : 'foe';
    } else {
      const yourPower = [0, 1, 2].reduce((s, i) => s + lanePower(state, 'you', i), 0);
      const foePower = [0, 1, 2].reduce((s, i) => s + lanePower(state, 'foe', i), 0);
      state.winner = yourPower >= foePower ? 'you' : 'foe';
    }
  }
  if (state.winner) state.phase = 'over';
  return Boolean(state.winner);
}
