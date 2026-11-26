const gridBox = document.querySelector('#grid');
const dictBox = document.querySelector('#dict');
const results = document.querySelector('#results');
const count = document.querySelector('#count');

const presets = {
  example: {
    grid: ['o a a n', 'e t a e', 'i h k r', 'i f l v'],
    words: 'oath, pea, eat, rain',
  },
  repeated: {
    grid: ['c a t s', 'a r a t', 't a c o', 's t a r'],
    words: 'cat, car, cart, rata, star, start, taco, coat, act, art',
  },
  prefix: {
    grid: ['s t a r', 't a r t', 'a r t s', 'r t a s'],
    words: [
      'star', 'start', 'stare', 'stark', 'stair', 'staircase', 'tar', 'tart',
      'arts', 'art', 'rat', 'rate', 'rates', 'starters', 'tars', 'sat', 'sate',
      'state', 'states', 'taste', 'taster', 'tea', 'teas', 'ear', 'ears', 'are',
      'arets', 'rest', 'rests', 'test', 'tests',
    ].join(', '),
  },
};

let currentGrid = [];

function drawGrid(path = []) {
  const board = document.querySelector('#board');
  board.replaceChildren();
  const selected = new Set(path.map(([row, col]) => `${row},${col}`));

  currentGrid.forEach((row, rowIndex) => {
    row.forEach((letter, colIndex) => {
      const cell = document.createElement('span');
      const key = `${rowIndex},${colIndex}`;
      cell.className = `cell${selected.has(key) ? ' on-path' : ''}`;
      cell.textContent = letter;
      cell.title = `Row ${rowIndex + 1}, column ${colIndex + 1}`;
      board.append(cell);
    });
  });

  board.style.setProperty('--cols', currentGrid[0]?.length || 1);
}

function parseGrid() {
  const rows = gridBox.value
    .trim()
    .split(/\r?\n/)
    .map(line => line.trim().split(/[\s,]+/));

  const width = rows[0]?.length;
  if (
    !width ||
    rows.length > 10 ||
    width > 10 ||
    rows.some(row => row.length !== width || row.some(cell => !/^[a-z]$/.test(cell)))
  ) {
    throw new Error('Grid must be rectangular, lowercase, and at most 10 × 10.');
  }

  return rows;
}

function buildTrie(words) {
  const root = { next: new Map(), word: null };

  for (const word of words) {
    let node = root;
    for (const letter of word) {
      if (!node.next.has(letter)) {
        node.next.set(letter, { next: new Map(), word: null });
      }
      node = node.next.get(letter);
    }
    node.word = word;
  }

  return root;
}

function findWords(grid, words, trie) {
  const found = new Map();
  const visited = grid.map(row => row.map(() => false));
  const path = [];
  let steps = 0;
  let pruned = 0;

  function visit(row, col, parent) {
    if (
      row < 0 || row >= grid.length ||
      col < 0 || col >= grid[0].length ||
      visited[row][col]
    ) {
      return;
    }

    const node = parent.next.get(grid[row][col]);
    if (!node) {
      pruned += 1;
      return;
    }

    steps += 1;
    visited[row][col] = true;
    path.push([row, col]);

    if (node.word && !found.has(node.word)) {
      found.set(node.word, path.map(position => [...position]));
    }

    visit(row - 1, col, node);
    visit(row + 1, col, node);
    visit(row, col - 1, node);
    visit(row, col + 1, node);

    path.pop();
    visited[row][col] = false;
  }

  for (let row = 0; row < grid.length; row += 1) {
    for (let col = 0; col < grid[0].length; col += 1) {
      visit(row, col, trie);
    }
  }

  return { found, steps, pruned };
}

function renderResults(found) {
  results.replaceChildren();
  if (found.size === 0) {
    results.textContent = 'No words found. Try another grid or dictionary.';
    return;
  }

  for (const [word, path] of [...found].sort(([a], [b]) => a.localeCompare(b))) {
    const result = document.createElement('button');
    result.type = 'button';
    result.className = 'found';

    const name = document.createElement('b');
    name.textContent = word;

    const coordinates = document.createElement('span');
    coordinates.textContent = path
      .map(([row, col]) => `(${row + 1}, ${col + 1})`)
      .join(' → ');

    result.append(name, coordinates);
    result.addEventListener('click', () => drawGrid(path));
    results.append(result);
  }
}

function runSearch() {
  try {
    const grid = parseGrid();
    const words = [...new Set(
      dictBox.value.toLowerCase().split(/[\s,;]+/).filter(Boolean),
    )];

    if (words.length > 10000 || words.some(word => !/^[a-z]{1,10}$/.test(word))) {
      throw new Error('Use up to 10,000 lowercase words, each at most 10 letters.');
    }

    currentGrid = grid;
    drawGrid();

    const trie = buildTrie(words);
    const { found, steps, pruned } = findWords(grid, words, trie);
    count.textContent = found.size;
    document.querySelector('#summary').textContent =
      `${words.length.toLocaleString()} unique words · ` +
      `${steps.toLocaleString()} letter steps · ${pruned.toLocaleString()} prefixes pruned`;
    renderResults(found);
  } catch (error) {
    results.textContent = error.message;
    count.textContent = '!';
    document.querySelector('#summary').textContent = '';
    document.querySelector('#board').replaceChildren();
  }
}

function loadPreset(name) {
  gridBox.value = presets[name].grid.join('\n');
  dictBox.value = presets[name].words;
  runSearch();
}

document.querySelector('#search').addEventListener('click', runSearch);
document.querySelector('#example').addEventListener('click', () => loadPreset('example'));
document.querySelector('#repeated').addEventListener('click', () => loadPreset('repeated'));
document.querySelector('#prefix').addEventListener('click', () => loadPreset('prefix'));
document.querySelector('#reset').addEventListener('click', () => {
  gridBox.value = '';
  dictBox.value = '';
  currentGrid = [];
  drawGrid();
  results.textContent = 'Recovered words and routes will appear here.';
  count.textContent = '—';
  document.querySelector('#summary').textContent = '';
});

loadPreset('example');
