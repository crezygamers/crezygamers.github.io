// Home page: search, categories, rows
const CATEGORIES = ['Sab', 'Saved', 'Action', 'Puzzle', 'Arcade', 'Racing', 'Quiz'];
const state = { cat: 'Sab', q: '' };
let games = [];

function renderChips() {
  $('#chips').innerHTML = CATEGORIES.map(c =>
    `<button class="chip" type="button" data-cat="${c}" aria-pressed="${c === state.cat}">${c}</button>`
  ).join('');
}

function section(title, iconName, list) {
  if (!list.length) return '';
  return `
    <section>
      <div class="row-head">${icon(iconName)}<h2>${title}</h2></div>
      <div class="row">${list.map(cardHTML).join('')}</div>
    </section>`;
}

function emptyState() {
  return `
    <div class="empty">
      ${icon('gamepad')}
      <h2>Abhi koi game nahi</h2>
      <p>Pehla game upload karke store shuru karein.</p>
      <a class="btn" href="upload.html">${icon('plus', 'sm')} Game upload karein</a>
    </div>`;
}

function render() {
  const app = $('#app');
  const q = state.q.trim().toLowerCase();
  const searching = q !== '' || state.cat !== 'Sab';

  if (searching) {
    const savedIds = state.cat === 'Saved' ? new Set(Store.favoriteIds()) : null;
    const list = games.filter(g =>
      (state.cat === 'Sab' || (savedIds ? savedIds.has(g.id) : g.category === state.cat)) &&
      (!q || g.title.toLowerCase().includes(q) || (g.developer || '').toLowerCase().includes(q)));

    app.innerHTML = list.length
      ? `<div class="row-head"><h2>${list.length} game${list.length > 1 ? 's' : ''}</h2></div>
         <div class="grid">${list.map(cardHTML).join('')}</div>`
      : `<div class="empty">${icon('search')}<h2>Kuch nahi mila</h2><p>Dusra naam ya category try karein.</p></div>`;
    return;
  }

  if (!games.length) {
    app.innerHTML = emptyState();
    return;
  }

  const byRating = [...games].sort((a, b) => b.rating - a.rating);
  const trending = [...games].sort((a, b) => b.plays - a.plays);
  const newest = [...games].sort((a, b) => new Date(b.addedAt) - new Date(a.addedAt));
  const recent = Store.recentIds().map(id => games.find(g => g.id === id)).filter(Boolean);
  const f = byRating[0];

  app.innerHTML = `
    <a class="banner" href="game.html?id=${encodeURIComponent(f.id)}">
      <img src="${esc(f.poster)}" alt="" />
      <div class="banner-body">
        <span class="tag">Featured</span>
        <h1>${esc(f.title)}</h1>
        <p>${esc(f.description)}</p>
        <span class="btn">${icon('play', 'fill sm')} Abhi khelo</span>
      </div>
    </a>
    ${section('Dobara khelein', 'rotate', recent)}
    ${section('Trending', 'trending', trending)}
    ${section('Naye games', 'clock', newest)}
    ${section('Top rated', 'star', byRating)}`;
}

async function init() {
  $('#app').innerHTML = `<div class="skeleton sk-hero"></div><div class="skeleton sk-row"></div>`;
  try {
    games = await Store.all();
  } catch (err) {
    console.error(err);
    $('#app').innerHTML = `
      <div class="empty">${icon('info')}<h2>Games load nahi hue</h2>
      <p>Local par server se kholein. README me "Local test" dekhein.</p></div>`;
    return;
  }
  renderChips();
  render();
}

$('#chips').addEventListener('click', e => {
  const btn = e.target.closest('[data-cat]');
  if (!btn) return;
  state.cat = btn.dataset.cat;
  renderChips();
  render();
});

$('#search').addEventListener('input', e => {
  state.q = e.target.value;
  render();
});

document.querySelectorAll('[data-action="search"]').forEach(el =>
  el.addEventListener('click', e => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    $('#search').focus();
  }));

init();
