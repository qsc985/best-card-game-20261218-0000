// main.js — Emberfall Duels controller: match flow, mouse + keyboard input,
// Mira's turn sequence, and deterministic ?shot= scenes for screenshots.
//   ?shot=play|title|win|lose&seed=N   renders that exact screen
//   ?seed=N                            deals a repeatable duel

import { cardById, instantiate } from './cards.js';
import {
  beginTurn, checkForWinner, createMatch, playCard, pushLog, resolveCombat,
} from './engine.js';
import { chooseAiPlay } from './ai.js';
import { renderEnd, renderTable, renderTitle } from './render.js';
import { playCue, toggleMute } from './sound.js';

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed')) || 20261218;

let state = createMatch(seed);
const ui = { selectedUid: null, busy: false };
let toastTimer = null;

const sleep = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function showToast(text, ms = 1300) {
  const toast = document.getElementById('toast');
  toast.textContent = text;
  toast.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), ms);
}

function render() {
  renderTable(state, ui, handlers);
}

// One-shot animation flags would replay on every redraw, so clear them
// shortly after the landing / hurt animation has had its moment.
function scheduleFlagClear() {
  setTimeout(() => {
    for (const side of ['you', 'foe']) {
      for (const lane of state[side].lanes) {
        for (const card of lane) { card.justPlayed = false; card.hurtFlash = false; }
      }
    }
    render();
  }, 520);
}

function selectedIndex() {
  return state.you.hand.findIndex((card) => card.uid === ui.selectedUid);
}

function onSelectCard(index) {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'play') return;
  const card = state.you.hand[index];
  if (!card) return;
  if (ui.selectedUid === card.uid) {
    ui.selectedUid = null;
  } else if (card.cost > state.you.energy) {
    showToast(`${card.name} needs ${card.cost}◆ — you have ${state.you.energy}◆`, 1100);
    playCue('hurt');
    return;
  } else {
    ui.selectedUid = card.uid;
    playCue('select');
  }
  render();
}

function onLane(laneIndex) {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'play') return;
  const index = selectedIndex();
  if (index < 0) return;
  const card = state.you.hand[index];
  if (state.you.lanes[laneIndex].length >= 3) {
    showToast('That lane is full — three cards at most.', 1100);
    playCue('hurt');
    return;
  }
  if (playCard(state, 'you', index, laneIndex)) {
    ui.selectedUid = null;
    playCue(card.ability === 'heal' ? 'heal' : card.ability === 'draw' ? 'draw' : 'play');
    render();
    scheduleFlagClear();
    if (state.winner) finishDuel();
  }
}

async function onEndTurn() {
  if (ui.busy || state.turn !== 'you' || state.phase !== 'play') return;
  ui.busy = true;
  ui.selectedUid = null;
  playCue('endTurn');
  showToast('⚔ Your cards strike!', 900);
  resolveCombat(state, 'you');
  render();
  scheduleFlagClear();
  playCue('strike');
  await sleep(1050);
  if (state.winner) { finishDuel(); return; }

  beginTurn(state, 'foe', true);
  pushLog(state, 'Mira draws and considers the lanes…');
  showToast('Mira’s turn', 900);
  render();
  await sleep(800);

  let play = chooseAiPlay(state);
  while (play && !state.winner) {
    playCard(state, 'foe', play.handIndex, play.laneIndex);
    playCue('play');
    render();
    scheduleFlagClear();
    await sleep(780);
    play = chooseAiPlay(state);
  }

  showToast('⚔ Mira’s cards strike!', 900);
  resolveCombat(state, 'foe');
  render();
  scheduleFlagClear();
  playCue('strike');
  await sleep(1050);
  if (state.winner) { finishDuel(); return; }

  state.round += 1;
  if (checkForWinner(state)) { finishDuel(); return; }
  beginTurn(state, 'you', true);
  ui.busy = false;
  pushLog(state, `Round ${state.round}: you draw, energy refills to ${state.you.maxEnergy}◆.`);
  showToast(`Round ${state.round} — your move`, 1000);
  render();
}

function finishDuel() {
  ui.busy = false;
  render();
  renderEnd(state, handlers);
  document.getElementById('endScreen').classList.remove('hidden');
  playCue(state.winner === 'you' ? 'win' : 'lose');
}

function startDuel(newSeed) {
  state = createMatch(newSeed);
  ui.selectedUid = null;
  ui.busy = false;
  document.getElementById('titleScreen').classList.add('hidden');
  document.getElementById('endScreen').classList.add('hidden');
  render();
  showToast('Round 1 — your move. Click a card, then a lane!', 1600);
  playCue('draw');
}

const handlers = {
  onSelectCard,
  onLane,
  onEndTurn,
  onStart: () => startDuel(seed),
  onRestart: () => startDuel(Math.floor(Math.random() * 1e9) + 1),
  onMute: () => { toggleMute(); render(); },
};

document.addEventListener('keydown', (event) => {
  const titleOpen = !document.getElementById('titleScreen').classList.contains('hidden');
  const endOpen = !document.getElementById('endScreen').classList.contains('hidden');
  if (event.key === 'm' || event.key === 'M') { handlers.onMute(); return; }
  if ((event.key === 'Enter' || event.key === ' ') && titleOpen) { event.preventDefault(); handlers.onStart(); return; }
  if ((event.key === 'Enter' || event.key === ' ') && endOpen) { event.preventDefault(); handlers.onRestart(); return; }
  if (titleOpen || endOpen) return;
  if (event.key >= '1' && event.key <= '8') onSelectCard(Number(event.key) - 1);
  else if (event.key === 'q' || event.key === 'Q') onLane(0);
  else if (event.key === 'w' || event.key === 'W') onLane(1);
  else if (event.key === 'e' || event.key === 'E') onLane(2);
  else if (event.key === 'Escape') { ui.selectedUid = null; render(); }
  else if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); onEndTurn(); }
});

// ---------- deterministic screenshot scenes ----------

function placed(id, hp) {
  const card = instantiate(cardById(id));
  if (hp !== undefined) card.hp = hp;
  return card;
}

// A rich mid-duel table: twelve cards standing, both hands full, shields up,
// rallies lit, one card selected and the lanes glowing as targets.
function presetMidDuel() {
  const s = createMatch(seed);
  s.round = 4;
  s.turn = 'you';
  s.you.life = 14;
  s.foe.life = 11;
  s.you.maxEnergy = 6; s.you.energy = 5;
  s.foe.maxEnergy = 6; s.foe.energy = 4;
  s.you.deck = s.you.deck.slice(0, 12);
  s.foe.deck = s.foe.deck.slice(0, 11);
  s.you.cardsPlayed = 7;
  s.foe.cardsPlayed = 7;
  s.you.damageDealt = 9;
  s.foe.damageDealt = 6;
  s.foe.lanes = [
    [placed('ash-lancer'), placed('pyre-herald', 3)],
    [placed('tide-guard'), placed('mist-duelist', 2)],
    [placed('thorn-warden', 4), placed('briar-archer')],
  ];
  s.you.lanes = [
    [placed('cinder-imp'), placed('coal-brute', 3)],
    [placed('wave-caller'), placed('reef-singer', 2)],
    [placed('groveheart', 6), placed('lantern-moth')],
  ];
  s.you.hand = ['ember-titan', 'star-scribe', 'bramble-sprite', 'comet-knight', 'elder-oak'].map((id) => placed(id));
  s.foe.hand = ['deep-elder', 'void-herald', 'lantern-moth', 'ash-lancer', 'star-scribe'].map((id) => placed(id));
  s.log = ['Coal Brute smashed Pyre Herald for 6 — one more strike fells it. Comet Knight is ready.'];
  return s;
}

function bootShotScene(name) {
  state = presetMidDuel();
  if (name === 'play') {
    ui.selectedUid = state.you.hand[3].uid; // Comet Knight, ready to drop
    render();
  } else if (name === 'title') {
    render();
    renderTitle(handlers);
    document.getElementById('titleScreen').classList.remove('hidden');
  } else if (name === 'win' || name === 'lose') {
    state.round = 6;
    state.phase = 'over';
    if (name === 'win') {
      state.winner = 'you'; state.you.life = 9; state.foe.life = 0;
      state.you.cardsPlayed = 11; state.you.damageDealt = 20;
    } else {
      state.winner = 'foe'; state.you.life = 0; state.foe.life = 13;
      state.you.cardsPlayed = 9; state.you.damageDealt = 7;
    }
    render();
    renderEnd(state, handlers);
    document.getElementById('endScreen').classList.remove('hidden');
  }
}

if (shot) {
  bootShotScene(shot);
} else {
  render();
  renderTitle(handlers);
  document.getElementById('titleScreen').classList.remove('hidden');
}
