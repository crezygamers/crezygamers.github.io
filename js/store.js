// Data source. Abhi static JSON (data/games.json). Future me isi file se koi aur source judega.
const Store = (() => {
  const USER_DATA_KEY = 'cg-user-data-v1';
  let cache = null;

  function readUserData() {
    try {
      const data = JSON.parse(localStorage.getItem(USER_DATA_KEY) || '{}');
      return {
        favorites: Array.isArray(data.favorites) ? [...new Set(data.favorites.filter(id => typeof id === 'string'))] : [],
        recent: Array.isArray(data.recent) ? [...new Set(data.recent.filter(id => typeof id === 'string'))].slice(0, 10) : [],
        plays: data.plays && typeof data.plays === 'object' && !Array.isArray(data.plays) ? data.plays : {}
      };
    } catch (err) {
      console.error('Local game data load nahi hua', err);
      return { favorites: [], recent: [], plays: {} };
    }
  }

  function writeUserData(data) {
    try {
      localStorage.setItem(USER_DATA_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('Local game data save nahi hua', err);
      throw new Error('Browser storage me game data save nahi ho paya');
    }
  }

  function isFavorite(id) {
    return readUserData().favorites.includes(id);
  }

  function toggleFavorite(id) {
    const data = readUserData();
    const index = data.favorites.indexOf(id);
    if (index === -1) data.favorites.unshift(id);
    else data.favorites.splice(index, 1);
    writeUserData(data);
    return index === -1;
  }

  function favoriteIds() {
    return readUserData().favorites;
  }

  function recentIds() {
    return readUserData().recent;
  }

  function localPlays(id) {
    const count = Number(readUserData().plays[id]);
    return Number.isSafeInteger(count) && count > 0 ? count : 0;
  }

  function recordPlay(id) {
    const data = readUserData();
    data.recent = [id, ...data.recent.filter(recentId => recentId !== id)].slice(0, 10);
    const previousCount = Number(data.plays[id]);
    data.plays[id] = Number.isSafeInteger(previousCount) && previousCount > 0 ? previousCount + 1 : 1;
    writeUserData(data);
    return data.plays[id];
  }

  async function all() {
    if (!cache) {
      const res = await fetch('data/games.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`games.json load nahi hua (${res.status})`);
      const { games } = await res.json();
      cache = games.filter(g => g.status === 'approved'); // pending games live nahi jayenge
    }
    return cache;
  }

  async function byId(id) {
    return (await all()).find(g => g.id === id) || null;
  }

  return { all, byId, isFavorite, toggleFavorite, favoriteIds, recentIds, localPlays, recordPlay };
})();
