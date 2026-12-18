// render.js — every pixel of Emberfall Duels: duelist bars, both hands,
// the three lanes, cards in three sizes, and the title / end overlays.
// Cards are pure DOM + inline SVG, so the game needs no image files.

import { ABILITIES, FACTIONS, cardById, instantiate } from './cards.js';
import { LANES, MAX_ROUNDS, attackBonus, lanePower } from './engine.js';
import { aiIntent } from './ai.js';
import { isMuted } from './sound.js';

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// One bold shape per faction: flame, wave-drop, leaf-spike, star.
export function factionIcon(faction, size = 40) {
  const paths = {
    ember: 'M50 2 C54 18 66 24 70 38 C78 30 80 20 79 10 C92 26 96 42 90 62 C84 84 68 97 50 97 C32 97 15 84 10 63 C5 42 16 24 30 12 C29 24 33 32 39 38 C38 24 43 12 50 2 Z',
    tide: 'M50 3 C60 24 86 42 86 65 A36 32 0 1 1 14 65 C14 42 40 24 50 3 Z M30 70 Q40 61 50 70 T70 70',
    thorn: 'M50 4 C74 22 86 48 78 78 C60 92 34 92 20 76 C14 46 28 18 50 4 Z M50 14 L50 86 M50 40 L70 28 M50 58 L30 46',
    star: 'M50 2 L61 38 L99 38 L68 60 L80 97 L50 74 L20 97 L32 60 L1 38 L39 38 Z',
  };
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true">`
    + `<path d="${paths[faction]}" fill="currentColor" stroke="rgba(0,0,0,.35)" stroke-width="3" stroke-linejoin="round"/></svg>`;
}

function energyOrbs(duelist) {
  const wrap = el('span', 'orbs');
  for (let i = 0; i < duelist.maxEnergy; i += 1) {
    wrap.append(el('span', i < duelist.energy ? 'orb full' : 'orb spent', '◆'));
  }
  return wrap;
}

function lifeBadge(duelist, className) {
  const badge = el('span', `life-badge ${className}`);
  badge.append(el('span', 'heart', '♥'), el('strong', '', String(duelist.life)));
  return badge;
}

// A card face in one of three sizes: 'hand' (yours, full text), 'mini'
// (Mira's face-up hand) and 'board' (standing in a lane).
export function cardElement(card, size, extras = {}) {
  const faction = FACTIONS[card.faction];
  const node = el('article', `card size-${size} faction-${card.faction}`);
  if (extras.selected) node.classList.add('selected');
  if (extras.unaffordable) node.classList.add('unaffordable');
  if (card.justPlayed) node.classList.add('just-played');
  if (card.hurtFlash) node.classList.add('hurt');
  node.style.setProperty('--faction', faction.color);
  node.style.setProperty('--faction-deep', faction.deep);
  node.style.setProperty('--faction-soft', faction.soft);
  node.title = `${card.name} — ${faction.name}, cost ${card.cost}, ${card.atk} attack, ${card.hp} health`
    + (card.ability ? `, ${ABILITIES[card.ability].label}: ${ABILITIES[card.ability].text}` : '');

  const top = el('div', 'card-top');
  top.append(el('span', 'cost-gem', String(card.cost)));
  top.append(el('span', 'card-name', card.name));
  const chip = el('span', 'faction-chip');
  chip.innerHTML = factionIcon(card.faction, size === 'mini' ? 14 : 17);
  top.append(chip);
  node.append(top);

  const art = el('div', 'card-art');
  art.innerHTML = factionIcon(card.faction, size === 'hand' ? 54 : size === 'board' ? 28 : 22);
  if (card.shieldUp) art.append(el('span', 'shield-chip', '⛨ SHIELD'));
  node.append(art);

  if (card.ability) {
    const ability = ABILITIES[card.ability];
    const line = el('div', 'card-ability');
    line.append(el('strong', '', ability.label));
    if (size === 'hand') line.append(el('span', '', ` — ${ability.text}`));
    node.append(line);
  } else if (size === 'hand') {
    node.append(el('div', 'card-ability plain', card.flavour));
  }

  const stats = el('div', 'card-stats');
  const atkShown = extras.effectiveAtk !== undefined ? extras.effectiveAtk : card.atk;
  const atk = el('span', 'stat atk', `⚔ ${atkShown}`);
  if (extras.bonus > 0) atk.append(el('small', 'bonus', `+${extras.bonus}`));
  const hp = el('span', `stat hp${card.hp < card.maxHp ? ' damaged' : ''}`, `♥ ${card.hp}`);
  stats.append(atk, hp);
  node.append(stats);
  return node;
}

function renderOpponentBar(state) {
  const bar = document.getElementById('opponentBar');
  bar.replaceChildren();
  const who = el('div', 'duelist-id');
  who.append(el('span', 'avatar foe-avatar', 'M'));
  const names = el('span', 'duelist-names');
  names.append(el('strong', '', 'Mira, Ash Warden'), el('small', '', 'her hand is face up — read her plan'));
  who.append(names, lifeBadge(state.foe, 'foe-life'));
  bar.append(who);

  const centre = el('div', 'bar-centre');
  centre.append(el('span', 'intent', aiIntent(state)));
  bar.append(centre);

  const meta = el('div', 'duelist-meta');
  meta.append(el('span', 'meta-label', 'Her energy'), energyOrbs(state.foe));
  meta.append(el('span', 'deck-count', `Deck ${state.foe.deck.length}`));
  bar.append(meta);
}

function renderOpponentHand(state) {
  const row = document.getElementById('opponentHand');
  row.replaceChildren();
  row.append(el('span', 'hand-label foe-label', 'MIRA’S HAND'));
  const cards = el('div', 'hand-cards');
  for (const card of state.foe.hand) cards.append(cardElement(card, 'mini'));
  if (state.foe.hand.length === 0) cards.append(el('span', 'empty-hand', 'no cards — she is spent'));
  row.append(cards);
  row.append(el('span', 'hand-label foe-label', `${state.foe.hand.length} cards`));
}

function renderLanes(state, ui, handlers) {
  const main = document.getElementById('lanes');
  main.replaceChildren();
  LANES.forEach((lane, laneIndex) => {
    const panel = el('section', `lane lane-${lane.home}`);
    if (ui.selectedUid !== null && state.turn === 'you' && !ui.busy) panel.classList.add('targetable');
    panel.addEventListener('click', () => handlers.onLane(laneIndex));

    const head = el('div', 'lane-head');
    const title = el('span', 'lane-title');
    title.innerHTML = factionIcon(lane.home, 18);
    title.append(el('strong', '', lane.name));
    head.append(title);
    const score = el('span', 'lane-score');
    score.append(
      el('span', 'score foe-score', `⚔ ${lanePower(state, 'foe', laneIndex)}`),
      el('span', 'score-vs', 'vs'),
      el('span', 'score your-score', `⚔ ${lanePower(state, 'you', laneIndex)}`),
    );
    head.append(score);
    panel.append(head);
    panel.append(el('div', 'lane-motto', `${lane.motto} · Star is wild · kin rally +1`));

    for (const side of ['foe', 'you']) {
      const row = el('div', `lane-row ${side}-row`);
      const cards = state[side].lanes[laneIndex];
      cards.forEach((card) => {
        const bonus = attackBonus(state, side, laneIndex, card);
        row.append(cardElement(card, 'board', {
          bonus,
          effectiveAtk: card.atk + bonus,
        }));
      });
      for (let i = cards.length; i < 3; i += 1) {
        row.append(el('div', 'empty-slot', side === 'you' && ui.selectedUid !== null ? 'play here' : '·'));
      }
      panel.append(row);
      if (side === 'foe') panel.append(el('div', 'lane-divider', '⚔  strikes across  ⚔'));
    }
    main.append(panel);
  });
}

function renderPlayerPanel(state) {
  const panel = document.getElementById('playerPanel');
  panel.replaceChildren();
  const who = el('div', 'duelist-id');
  who.append(el('span', 'avatar your-avatar', '◆'));
  const names = el('span', 'duelist-names');
  names.append(el('strong', '', 'You'), el('small', '', 'challenger of Emberfall'));
  who.append(names, lifeBadge(state.you, 'your-life'));
  panel.append(who);
  const energy = el('div', 'energy-line');
  energy.append(el('span', 'meta-label', `Energy ${state.you.energy}/${state.you.maxEnergy}`), energyOrbs(state.you));
  panel.append(energy);
  panel.append(el('div', 'deck-count', `Deck ${state.you.deck.length} · Hand ${state.you.hand.length}`));
}

function renderPlayerHand(state, ui, handlers) {
  const row = document.getElementById('playerHand');
  row.replaceChildren();
  state.you.hand.forEach((card, index) => {
    const node = cardElement(card, 'hand', {
      selected: ui.selectedUid === card.uid,
      unaffordable: card.cost > state.you.energy,
    });
    node.append(el('span', 'key-hint', String(index + 1)));
    node.addEventListener('click', () => handlers.onSelectCard(index));
    row.append(node);
  });
  if (state.you.hand.length === 0) row.append(el('span', 'empty-hand', 'Your hand is empty — end the turn and draw.'));
}

function renderActionPanel(state, ui, handlers) {
  const panel = document.getElementById('actionPanel');
  panel.replaceChildren();
  const end = el('button', 'end-turn', ui.busy ? 'Mira plays…' : 'End Turn ⚔');
  end.disabled = ui.busy || state.turn !== 'you' || state.phase !== 'play';
  end.addEventListener('click', handlers.onEndTurn);
  panel.append(end);
  panel.append(el('div', 'controls-hint', 'Click a card, then a lane · keys 1–8, Q/W/E · Space ends turn'));
  const mute = el('button', 'mute-button', isMuted() ? '🔇 Sound off (M)' : '🔊 Sound on (M)');
  mute.addEventListener('click', handlers.onMute);
  panel.append(mute);
}

function renderStatusBar(state) {
  const bar = document.getElementById('statusBar');
  bar.replaceChildren();
  const pips = el('span', 'round-pips');
  pips.append(el('strong', '', `Round ${Math.min(state.round, MAX_ROUNDS)}/${MAX_ROUNDS} `));
  for (let i = 1; i <= MAX_ROUNDS; i += 1) {
    pips.append(el('span', i < state.round ? 'pip done' : i === state.round ? 'pip now' : 'pip', '●'));
  }
  bar.append(pips);
  bar.append(el('span', 'log-line', state.log[state.log.length - 1] || ''));
  bar.append(el('span', 'turn-banner', state.phase === 'over'
    ? 'The duel is decided'
    : state.turn === 'you' ? '▶ Your move' : '▶ Mira moves'));
}

// The title screen: name, a fan of one champion per faction, how to play.
export function renderTitle(handlers) {
  const screen = document.getElementById('titleScreen');
  screen.replaceChildren();
  const box = el('div', 'title-box');
  box.append(el('div', 'title-kicker', 'A THREE-LANE CARD DUEL'));
  box.append(el('h1', 'game-title', 'EMBERFALL DUELS'));
  box.append(el('p', 'title-sub', 'Out-read Mira, the Ash Warden. Her hand is face up — yours is the trap.'));

  const fan = el('div', 'title-fan');
  for (const id of ['ember-titan', 'deep-elder', 'groveheart', 'astral-oracle']) {
    fan.append(cardElement(instantiate(cardById(id)), 'hand'));
  }
  box.append(fan);

  const how = el('div', 'how-to');
  const steps = [
    ['1 · Play cards', 'Spend ◆ energy, click a card then a lane. Home lanes and kin rallies add +1 ⚔.'],
    ['2 · Strike across', 'End your turn and your cards hit the first enemy in their lane — or Mira herself.'],
    ['3 · Break 24 life', 'Shields, splashes, thorns and mends swing lanes. First hero to fall loses.'],
  ];
  for (const [head, body] of steps) {
    const step = el('div', 'how-step');
    step.append(el('strong', '', head), el('p', '', body));
    how.append(step);
  }
  box.append(how);

  const legend = el('div', 'faction-legend');
  for (const [key, faction] of Object.entries(FACTIONS)) {
    const item = el('span', `legend-item faction-${key}`);
    item.innerHTML = factionIcon(key, 20);
    item.append(el('span', '', key === 'star' ? 'Star (wild)' : faction.name));
    legend.append(item);
  }
  box.append(legend);

  const start = el('button', 'start-button', '▶  Start the Duel');
  start.addEventListener('click', handlers.onStart);
  box.append(start);
  box.append(el('div', 'controls-hint light', 'Mouse or keys 1–8 + Q/W/E · Space ends turn · M mutes'));
  screen.append(box);
}

// Win and loss share one flourish panel over the final table.
export function renderEnd(state, handlers) {
  const screen = document.getElementById('endScreen');
  screen.replaceChildren();
  const won = state.winner === 'you';
  const box = el('div', `end-box ${won ? 'won' : 'lost'}`);
  box.append(el('div', 'end-kicker', won ? 'THE VALE BOWS TO YOU' : 'THE ASH WARDEN PREVAILS'));
  box.append(el('h1', 'end-title', won ? '🏆 VICTORY' : '💀 DEFEAT'));
  box.append(el('p', 'end-sub', won
    ? 'Mira lowers her banner. “Again,” she says, already shuffling.'
    : 'Your banner falls in the ash. Mira deals you back in.'));

  const stats = el('div', 'end-stats');
  const rows = [
    ['Final life', `You ${Math.max(state.you.life, 0)} ♥ — Mira ${Math.max(state.foe.life, 0)} ♥`],
    ['Rounds', String(Math.min(state.round, MAX_ROUNDS))],
    ['Cards you played', String(state.you.cardsPlayed)],
    ['Damage you dealt', String(state.you.damageDealt)],
  ];
  for (const [label, value] of rows) {
    const row = el('div', 'stat-row');
    row.append(el('span', '', label), el('strong', '', value));
    stats.append(row);
  }
  box.append(stats);

  const again = el('button', 'start-button', '↻  Duel Again');
  again.addEventListener('click', handlers.onRestart);
  box.append(again);
  box.append(el('div', 'controls-hint light', 'Press Enter to duel again'));
  screen.append(box);
}

// Redraw the whole table from state; cheap enough at this size and keeps
// every number on screen honest after each play.
export function renderTable(state, ui, handlers) {
  renderOpponentBar(state);
  renderOpponentHand(state);
  renderLanes(state, ui, handlers);
  renderPlayerPanel(state);
  renderPlayerHand(state, ui, handlers);
  renderActionPanel(state, ui, handlers);
  renderStatusBar(state);
}
