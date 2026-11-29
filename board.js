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

const multipliers = ranks.map(row => row.map(rank => rank === -2 ? 0 : 2 ** rank));
const state = new Set([2, 6]);
const defenderState = new Set();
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
const defenderMatchup = document.querySelector('#defender-matchup');
const defenderSummary = document.querySelector('#defender-summary');
const defenderDamage = document.querySelector('#defender-damage');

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

function buildPicker(container, selection) {
  return types.map((_, index) => {
    const button = typeLabel(element('button', 'type-button'), index);
    button.type = 'button';
    button.addEventListener('click', () => {
      if (selection.has(index)) {
        selection.delete(index);
      } else {
        if (selection.size === 2) selection.delete(selection.values().next().value);
        selection.add(index);
      }
      update();
    });
    container.append(button);
    return button;
  });
}

const buttons = buildPicker(picker, state);
const defenderButtons = buildPicker(document.querySelector('#defender-picker'), defenderState);

const multiplierLabels = {
  0: '0×',
  0.25: '¼×',
  0.5: '½×',
  1: '1×',
  2: '2×',
  4: '4×',
};

function renderGroups(container, values, symbol, include) {
  const groups = new Map();
  values.forEach((multiplier, index) => {
    if (!include(multiplier)) return;
    if (!groups.has(multiplier)) groups.set(multiplier, []);
    groups.get(multiplier).push(index);
  });

  container.replaceChildren();
  container.hidden = !groups.size;
  const sortedMultipliers = [...groups.keys()].sort((a, b) => b - a);
  for (const multiplier of sortedMultipliers) {
    const line = element('div', 'match-group');
    const metric = element('div', 'metric');
    const icon = element('span', 'status-icon', symbol);
    icon.setAttribute('aria-hidden', 'true');
    icon.title = container.getAttribute('aria-label');
    metric.append(icon, element('strong', 'multiplier', multiplierLabels[multiplier]));

    const chips = element('ul', 'type-list');
    for (const index of groups.get(multiplier)) {
      chips.append(typeLabel(element('li', 'pill'), index));
    }
    line.append(metric, chips);
    container.append(line);
  }
}

function damageAgainst(attack, defenders) {
  return defenders.reduce((total, defense) => total * multipliers[attack][defense], 1);
}

function renderDefenderMatchup(attackers) {
  defenderMatchup.hidden = !attacking;
  if (!attacking) return;

  const defenders = [...defenderState];
  defenderSummary.textContent = defenders.length
    ? '指定對手：' + defenders.map(index => types[index]).join('＋')
    : '指定對手（可選兩種屬性）';
  defenderButtons.forEach((button, index) =>
    button.setAttribute('aria-pressed', defenderState.has(index))
  );

  defenderDamage.hidden = !attackers.length || !defenders.length;
  defenderDamage.replaceChildren();
  if (defenderDamage.hidden) return;

  defenderDamage.append(element('span', '', '打出傷害'));
  const moves = attackers.map(index => ({index, damage: damageAgainst(index, defenders)}));
  moves.sort((a, b) => b.damage - a.damage);
  const list = element('ul', 'type-list');
  for (const move of moves) {
    const chip = typeLabel(element('li', 'pill'), move.index);
    chip.append(element('strong', 'defender-multiplier', multiplierLabels[move.damage]));
    list.append(chip);
  }
  defenderDamage.append(list);
}

function update() {
  const side = attacking ? '我方屬性' : '對手屬性';
  const targets = [...state];
  modeLabel.textContent = side;
  swapMode.setAttribute('aria-pressed', attacking);
  picker.setAttribute('aria-label', '選擇' + side);
  attackNote.hidden = !attacking;
  renderDefenderMatchup(targets);
  emptyResults.textContent = `選擇${side}後，就能查看相剋結果。`;
  bestTypes.setAttribute('aria-label', attacking ? '我方攻擊效果絕佳的對手' : '攻擊效果絕佳');
  riskTypes.setAttribute('aria-label', attacking ? '能剋制我方的對手' : '會被對手克制');
  lowTypes.setAttribute('aria-label', attacking ? '我方攻擊效果不好的對手' : '攻擊效果不好');
  immuneTypes.setAttribute('aria-label', attacking ? '我方招式沒有效果的對手' : '沒有效果的相剋');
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
  const combinedHits = types.map((_, index) => damageAgainst(index, targets));
  const bestMoves = types.map((_, index) =>
    Math.max(...targets.map(attack => multipliers[attack][index]))
  );
  const damage = attacking ? bestMoves : combinedHits;
  const taken = attacking ? combinedHits : bestMoves;

  renderGroups(bestTypes, damage, '↑', value => value > 1);
  renderGroups(riskTypes, taken, '!', value => value > 1);
  renderGroups(lowTypes, damage, '↓', value => value > 0 && value < 1);
  renderGroups(immuneTypes, damage, '✕', value => value === 0);
}

swapMode.addEventListener('click', () => {
  attacking = !attacking;
  update();
});

clear.addEventListener('click', () => {
  state.clear();
  defenderState.clear();
  update();
});
update();
