// Data source. Abhi static JSON (data/games.json). Future me isi file se koi aur source judega.
const Store = (() => {
  let cache = null;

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

  return { all, byId };
})();
