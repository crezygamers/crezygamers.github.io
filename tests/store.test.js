const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function createStore(storage = new Map(), failWrites = false) {
  const context = {
    console: { error() {} },
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => {
        if (failWrites) throw new Error('Storage disabled');
        storage.set(key, value);
      }
    }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('js/store.js', 'utf8'), context);
  return vm.runInContext('Store', context);
}

test('favorites toggle and remain saved in local storage', () => {
  const storage = new Map();
  const store = createStore(storage);

  assert.equal(store.toggleFavorite('snake-classic'), true);
  assert.equal(store.isFavorite('snake-classic'), true);
  assert.equal(store.toggleFavorite('snake-classic'), false);
  assert.deepEqual(Array.from(store.favoriteIds()), []);
  assert.ok(storage.has('cg-user-data-v1'));
});

test('recent games are unique, newest first, and capped at ten', () => {
  const store = createStore();

  for (let i = 0; i < 12; i++) store.recordPlay(`game-${i}`);
  store.recordPlay('game-11');

  assert.deepEqual(Array.from(store.recentIds()), [
    'game-11', 'game-10', 'game-9', 'game-8', 'game-7',
    'game-6', 'game-5', 'game-4', 'game-3', 'game-2'
  ]);
  assert.equal(store.localPlays('game-11'), 2);
});

test('corrupt local data falls back safely and storage write failures surface', () => {
  const corrupt = new Map([['cg-user-data-v1', '{broken']]);
  const store = createStore(corrupt);
  assert.deepEqual(Array.from(store.favoriteIds()), []);

  const unavailable = createStore(new Map(), true);
  assert.throws(() => unavailable.toggleFavorite('snake-classic'), /Browser storage/);
});
