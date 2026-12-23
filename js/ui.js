// Shared helpers
const $ = (sel, root = document) => root.querySelector(sel);

// User-given text ko HTML me safely dikhane ke liye
function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastTimer;
function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
}

function ratingText(rating) {
  return rating ? Number(rating).toFixed(1) : 'New';
}

function cardHTML(g) {
  return `
    <a class="card" href="game.html?id=${encodeURIComponent(g.id)}">
      <img src="${esc(g.poster)}" alt="" loading="lazy" width="150" height="200" />
      <div class="card-title">${esc(g.title)}</div>
      <div class="card-meta">${icon('star', 'fill sm')} ${ratingText(g.rating)} · ${esc(g.category)}</div>
    </a>`;
}
