const themeToggle = document.querySelector('#theme-toggle');
const themeColor = document.querySelector('meta[name="theme-color"]');
const root = document.documentElement;

function updateThemeButton() {
  const dark = root.dataset.theme === 'dark';
  themeToggle.setAttribute('aria-pressed', dark);
  themeToggle.firstElementChild.textContent = dark ? '☀︎' : '☾';
  themeColor.content = dark ? '#111318' : '#f4f6fb';
}

themeToggle.addEventListener('click', () => {
  root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
  updateThemeButton();
  try {
    localStorage.setItem('matchup-theme', root.dataset.theme);
  } catch {
    // Keep the current theme when storage is unavailable.
  }
});
updateThemeButton();

const state = new Set([2, 6]);
let attacking = false;
const swapMode = document.querySelector('#swap-mode');
const modeLabel = document.querySelector('#mode-label');
const attackNote = document.querySelector('#attack-note');
const picker = document.querySelector('#type-picker');
const selected = document.querySelector('#selected');
const clear = document.querySelector('#clear');
const results = document.querySelector('#results');
const emptyResults = document.querySelector('#empty-results');
const bestTypes = document.querySelector('#best-types');
const riskTypes = document.querySelector('#risk-types');
const lowTypes = document.querySelector('#low-types');
const immuneTypes = document.querySelector('#immune-types');

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content !== undefined) node.textContent = content;
  return node;
}

function typeLabel(node, index) {
  const icon = element('span', 'icon');
  icon.style.setProperty('--icon', index);
  icon.setAttribute('aria-hidden', 'true');
  node.append(icon, element('span', '', types[index]));
  return node;
}

const buttons = types.map((_, index) => {
  const button = typeLabel(element('button', 'type-button'), index);
  button.type = 'button';
  button.addEventListener('click', () => {
    if (state.has(index)) {
      state.delete(index);
    } else {
      if (state.size === 2) state.delete(state.values().next().value);
      state.add(index);
    }
    update();
  });
  picker.append(button);
  return button;
});

function renderGroups(container, values, symbol, include) {
  const groups = new Map();
  values.forEach((rank, index) => {
    if (!include(rank, index)) return;
    if (!groups.has(rank)) groups.set(rank, []);
    groups.get(rank).push(index);
  });

  container.replaceChildren();
  container.hidden = !groups.size;
  const sortedRanks = [...groups.keys()].sort((a, b) => b - a);
  for (const rank of sortedRanks) {
    const multiplier = '×' + Number((1.4 ** rank).toFixed(3));
    const line = element('div', 'match-group');
    const metric = element('div', 'metric');
    const icon = element('span', 'status-icon', symbol);
    icon.setAttribute('aria-hidden', 'true');
    icon.title = container.getAttribute('aria-label');
    metric.append(icon, element('strong', 'multiplier', multiplier));

    const chips = element('ul', 'type-list');
    for (const index of groups.get(rank)) {
      chips.append(typeLabel(element('li', 'pill'), index));
    }
    line.append(metric, chips);
    container.append(line);
  }
}

function update() {
  const side = attacking ? '我方屬性' : '對手屬性';
  const targets = [...state];
  modeLabel.textContent = side;
  swapMode.setAttribute('aria-pressed', attacking);
  picker.setAttribute('aria-label', '選擇' + side);
  attackNote.hidden = !attacking;
  emptyResults.textContent = `選擇${side}後，就能查看相剋結果。`;
  bestTypes.setAttribute('aria-label', attacking ? '我方攻擊效果絕佳的對手' : '攻擊效果絕佳');
  riskTypes.setAttribute('aria-label', attacking ? '能剋制我方的對手' : '會被對手克制');
  lowTypes.setAttribute('aria-label', attacking ? '我方攻擊效果不好的對手' : '攻擊效果不好');
  immuneTypes.setAttribute('aria-label', attacking ? '我方招式原本無效的對手' : '原本無效的相剋');
  selected.replaceChildren();
  for (const index of targets) selected.append(typeLabel(element('span', 'pill'), index));
  if (!targets.length) selected.append(element('span', 'empty', '尚未選擇'));
  clear.disabled = !targets.length;
  buttons.forEach((button, index) => button.setAttribute('aria-pressed', state.has(index)));
  results.hidden = !targets.length;
  emptyResults.hidden = Boolean(targets.length);
  if (!targets.length) return;

  // Hits against a dual-type Pokémon multiply. When choosing a move,
  // each move uses one type, so take the better option.
  const combinedHits = ranks.map(row => targets.reduce((total, index) => total + row[index], 0));
  const bestMoves = types.map((_, index) => Math.max(...targets.map(attack => ranks[attack][index])));
  const damage = attacking ? bestMoves : combinedHits;
  const taken = attacking ? combinedHits : bestMoves;

  // Check the original immunity instead of confusing it with stacked resistance.
  const hasImmunity = attacking
    ? bestMoves.map(rank => rank === -2)
    : ranks.map(row => targets.some(index => row[index] === -2));
  renderGroups(bestTypes, damage, '↑', rank => rank > 0);
  renderGroups(riskTypes, taken, '!', rank => rank > 0);
  renderGroups(lowTypes, damage, '↓', (rank, index) => rank < 0 && !hasImmunity[index]);
  renderGroups(immuneTypes, damage, '✕', (_, index) => hasImmunity[index]);
}

swapMode.addEventListener('click', () => {
  attacking = !attacking;
  update();
});

clear.addEventListener('click', () => {
  state.clear();
  update();
});
update();
