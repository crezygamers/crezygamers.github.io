// Game page: poster, Play button, sandboxed iframe player
const app = $('#app');
const gameId = new URLSearchParams(location.search).get('id');

function showError(title, text) {
  app.innerHTML = `
    <div class="empty">${icon('info')}<h2>${title}</h2><p>${text}</p>
    <a class="btn" href="index.html">Home jayein</a></div>`;
}

// Pehle poster dikhta hai, Play dabane par iframe chalta hai
function showPoster(g) {
  $('#player').innerHTML = `
    <img class="player-poster" src="${esc(g.poster)}" alt="" />
    <button class="play-btn" id="playBtn" type="button">${icon('play', 'fill')}<span>Play</span></button>`;
  $('#playBtn').addEventListener('click', () => startGame(g));
  $('#bar').hidden = true;
}

function startGame(g) {
  // Sirf games/<slug>/index.html jaisa path allow hai
  if (!/^games\/[a-z0-9-]+\/index\.html$/.test(g.entry)) {
    toast('Game ka path galat hai');
    return;
  }
  try {
    Store.recordPlay(g.id);
    $('#localPlays').textContent = `Aapke plays: ${Store.localPlays(g.id)}`;
  } catch (err) {
    console.error(err);
    toast('Game chala, lekin local play count save nahi hua');
  }
  // allow-same-origin nahi: game store ki cookies, storage ya DOM tak nahi pahunch sakta
  $('#player').innerHTML = `
    <iframe title="${esc(g.title)}" src="${esc(g.entry)}"
      sandbox="allow-scripts allow-pointer-lock"
      allow="fullscreen; gamepad"></iframe>`;
  $('#bar').hidden = false;
}

function bindBar(g) {
  $('#reloadBtn').addEventListener('click', () => {
    const frame = $('#player iframe');
    if (frame) frame.src = frame.src;
  });

  $('#fsBtn').addEventListener('click', () => {
    const player = $('#player');
    if (!player.requestFullscreen) return toast('Is device par fullscreen support nahi hai');
    player.requestFullscreen().catch(() => toast('Fullscreen nahi ho paya'));
  });

  // Report GitHub Issues par jayega: backend ki zarurat nahi
  $('#reportBtn').href = 'https://github.com/crezygamers/crezygamers.github.io/issues/new?' +
    new URLSearchParams({
      labels: 'bug',
      title: `Report: ${g.id}`,
      body: `Game: ${g.title}\nKya problem hai:\n`
    });

  $('#closeBtn').addEventListener('click', () => showPoster(g));
}

async function init() {
  if (!gameId) return showError('Game ID nahi mila', 'Home se koi game chunein.');

  let g;
  try {
    g = await Store.byId(gameId);
  } catch (err) {
    console.error(err);
    return showError('Game load nahi hua', 'Local par server se kholein. README dekhein.');
  }
  if (!g) return showError('Game nahi mila', 'Ho sakta hai ye hata diya gaya ho.');

  document.title = `${g.title} – CrezyGamers`;
  $('#crumb').textContent = g.title;
  const saved = Store.isFavorite(g.id);

  app.innerHTML = `
    <div class="game-hero"><img src="${esc(g.poster)}" alt="" /></div>

    <div class="game-head">
      <img class="poster" src="${esc(g.poster)}" alt="${esc(g.title)} poster" />
      <div>
        <h1>${esc(g.title)}</h1>
        <p class="muted">${esc(g.developer)} · ${esc(g.category)}</p>
        <p class="muted">${icon('star', 'fill sm')} ${ratingText(g.rating)} · ${Number(g.plays || 0).toLocaleString('en-IN')} plays</p>
        <p class="muted" id="localPlays">Aapke plays: ${Store.localPlays(g.id)}</p>
        <button class="btn ghost" id="favoriteBtn" type="button" aria-pressed="${saved}">
          ${icon('star', 'fill sm')} <span id="favoriteLabel">${saved ? 'Saved' : 'Save game'}</span>
        </button>
      </div>
    </div>

    <div class="player" id="player"></div>

    <div class="player-bar" id="bar" hidden>
      <button class="iconbtn" id="reloadBtn" type="button" aria-label="Reload">${icon('rotate')}</button>
      <button class="iconbtn" id="fsBtn" type="button" aria-label="Fullscreen">${icon('maximize')}</button>
      <a class="iconbtn" id="reportBtn" href="#" target="_blank" rel="noopener" aria-label="Report karein">${icon('flag')}</a>
      <button class="iconbtn" id="closeBtn" type="button" aria-label="Game band karein">${icon('close')}</button>
    </div>

    <section class="block">
      <h2>About</h2>
      <p>${esc(g.description)}</p>
      <h2>Controls</h2>
      <p>${esc(g.controls)}</p>
    </section>

    <section class="block" id="similar"></section>`;

  showPoster(g);
  bindBar(g);
  $('#favoriteBtn').addEventListener('click', () => {
    try {
      const saved = Store.toggleFavorite(g.id);
      $('#favoriteBtn').setAttribute('aria-pressed', String(saved));
      $('#favoriteLabel').textContent = saved ? 'Saved' : 'Save game';
      toast(saved ? 'Saved games me add hua' : 'Saved games se hataya');
    } catch (err) {
      console.error(err);
      toast('Game save nahi ho paya. Browser storage check karein');
    }
  });

  const all = await Store.all();
  const similar = all.filter(x => x.id !== g.id && x.category === g.category).slice(0, 10);
  if (similar.length) {
    $('#similar').innerHTML = `<h2>Similar games</h2>
      <div class="row">${similar.map(cardHTML).join('')}</div>`;
  }
}

init();
