// Upload wizard. Koi backend nahi: ZIP browser me banta hai, user use GitHub Issue me attach karta hai,
// aap review karke repo me add karte hain.
const MAX_TOTAL = 15 * 1024 * 1024;
const MAX_POSTER_IN = 10 * 1024 * 1024;
const ALLOWED = /\.(html?|css|js|json|txt|md|png|jpe?g|gif|webp|svg|mp3|ogg|wav|woff2?|ttf|otf)$/i;
const SAFE_NAME = /^[A-Za-z0-9._-]+$/;
const DRAFT_KEY = 'cg-upload-draft';
const TEXT_FIELDS = ['title', 'developer', 'category', 'description', 'controls'];
const STEP_NAMES = ['Info', 'Files', 'Poster', 'Review'];
const REPO = 'crezygamers/crezygamers.github.io';

let step = 1;
let files = [];        // [{ name, file }]
let posterBlob = null; // resized JPEG
let posterUrl = null;  // preview URL
let zipUrl = null;     // download URL
let slug = '';

function fmt(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function totalSize() {
  return files.reduce((n, f) => n + f.file.size, 0);
}

function uploadName(file) {
  const parts = (file.webkitRelativePath || file.name).split('/');
  if (parts.some(part => !part || part === '.' || part === '..' || !SAFE_NAME.test(part))) return null;
  if (file.webkitRelativePath) parts.shift();
  return parts.length ? parts.join('/') : null;
}

function packageSize() {
  return totalSize() + (posterBlob ? posterBlob.size : 0);
}

function fail(msg, focusId) {
  toast(msg);
  if (focusId) $('#' + focusId).focus();
  return false;
}

function makeSlug(title) {
  const base = title.toLowerCase().normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'game';
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

function renderSteps() {
  $('#steps').innerHTML = STEP_NAMES.map((name, i) => {
    const n = i + 1;
    const cls = n === step ? 'current' : n < step ? 'done' : '';
    return `<li class="${cls}"${n === step ? ' aria-current="step"' : ''}><span>${n}</span>${name}</li>`;
  }).join('');
  document.querySelectorAll('.panel').forEach(p => {
    p.hidden = Number(p.dataset.step) !== step;
  });
  $('#prevBtn').hidden = step === 1;
  $('#nextBtn').hidden = step === 4;
  $('#nextBtn').textContent = step === 3 ? 'Review karein' : 'Aage badhein';
  if (step === 4) renderReview();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// Har step ke liye validation. Galat hone par message dikhta hai.
function check(n) {
  if (n === 1) {
    const labels = {
      title: 'Game ka naam bharein',
      developer: 'Developer ka naam bharein',
      category: 'Category chuniye',
      description: 'Description bharein',
      controls: 'Controls bharein'
    };
    for (const [id, msg] of Object.entries(labels)) {
      if (!$('#' + id).value.trim()) return fail(msg, id);
    }
    return true;
  }
  if (n === 2) {
    if (!files.some(f => f.name === 'index.html')) return fail('index.html file add karein');
    return true;
  }
  if (n === 3) {
    if (!posterBlob) return fail('Poster photo chuniye');
    if (packageSize() > MAX_TOTAL) return fail('Game files aur poster mila kar 15 MB se zyada hain. Files chhoti karein.');
    return true;
  }
  return true;
}

$('#nextBtn').addEventListener('click', () => {
  if (!check(step)) return;
  step = Math.min(4, step + 1);
  renderSteps();
});

$('#prevBtn').addEventListener('click', () => {
  step = Math.max(1, step - 1);
  renderSteps();
});

// Draft: sirf text fields device ke localStorage me (files nahi)
function saveDraft() {
  const data = {};
  TEXT_FIELDS.forEach(id => { data[id] = $('#' + id).value; });
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(data)); } catch { /* storage band ho to skip */ }
}

function loadDraft() {
  try {
    const data = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null');
    if (!data) return;
    TEXT_FIELDS.forEach(id => {
      if (typeof data[id] === 'string') $('#' + id).value = data[id];
    });
  } catch { /* kharab draft ignore */ }
}

// Files
function addFiles(list) {
  let total = totalSize();
  for (const file of list) {
    const name = uploadName(file);
    if (!name) {
      toast(`"${file.name}": folder aur file ke naam me sirf English letters, numbers, . _ - rakhein`);
      continue;
    }
    if (name.toLowerCase() === 'index.html' && name !== 'index.html') {
      toast('Game ki main file ka naam exactly index.html rakhein');
      continue;
    }
    if (!ALLOWED.test(name)) {
      toast(`${name} allowed file type nahi hai`);
      continue;
    }
    if (files.some(f => f.name.toLowerCase() === name.toLowerCase())) {
      toast(`${name} pehle se add hai`);
      continue;
    }
    if (total + file.size > MAX_TOTAL) {
      toast('Total size 15 MB se zyada nahi ho sakta');
      break;
    }
    total += file.size;
    files.push({ name, file });
  }
  renderFiles();
}

function renderFiles() {
  $('#fileList').innerHTML = files.length
    ? files.map((f, i) => `
        <li>
          ${icon('file', 'sm')}
          <span class="fname">${esc(f.name)}</span>
          <span class="muted small">${fmt(f.file.size)}</span>
          <button class="iconbtn sm" type="button" data-remove="${i}" aria-label="${esc(f.name)} hatayein">${icon('close', 'sm')}</button>
        </li>`).join('')
    : '<li class="muted">Abhi koi file nahi. index.html zaroori hai.</li>';
  $('#totalSize').textContent = `Total ${fmt(totalSize())} / 15 MB`;
}

function handleFileSelection(e) {
  const picked = Array.from(e.target.files);
  e.target.value = '';
  addFiles(picked);
}

$('#files').addEventListener('change', handleFileSelection);
$('#folderFiles').addEventListener('change', handleFileSelection);

$('#fileList').addEventListener('click', e => {
  const btn = e.target.closest('[data-remove]');
  if (!btn) return;
  files.splice(Number(btn.dataset.remove), 1);
  renderFiles();
});

const dropzone = $('#dropzone');
['dragenter', 'dragover'].forEach(ev => dropzone.addEventListener(ev, e => {
  e.preventDefault();
  dropzone.classList.add('over');
}));
['dragleave', 'drop'].forEach(ev => dropzone.addEventListener(ev, e => {
  e.preventDefault();
  dropzone.classList.remove('over');
}));
dropzone.addEventListener('drop', e => addFiles(Array.from(e.dataTransfer.files)));

// Poster: 480x640 (3:4) me cover-crop, JPEG 85%
function makePoster(file) {
  return new Promise((resolve, reject) => {
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(src);
      const W = 480, H = 640;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');
      const s = Math.max(W / img.width, H / img.height);
      const w = img.width * s, h = img.height * s;
      ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/jpeg', 0.85);
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error('image load failed'));
    };
    img.src = src;
  });
}

$('#poster').addEventListener('change', async e => {
  const picked = e.target.files[0];
  e.target.value = '';
  if (!picked) return;
  if (!picked.type.startsWith('image/')) return toast('Sirf image file chuniye');
  if (picked.size > MAX_POSTER_IN) return toast('Poster 10 MB se chhota rakhein');
  try {
    posterBlob = await makePoster(picked);
    if (posterUrl) URL.revokeObjectURL(posterUrl);
    posterUrl = URL.createObjectURL(posterBlob);
    const img = $('#posterPreview');
    img.src = posterUrl;
    img.hidden = false;
    toast('Poster taiyar hai');
  } catch (err) {
    console.error(err);
    toast('Ye image process nahi ho paayi');
  }
});

// Review
function renderReview() {
  slug = makeSlug($('#title').value.trim());
  $('#result').hidden = true;

  const checks = [
    [files.some(f => f.name === 'index.html'), 'index.html mili'],
    [!!posterBlob, 'Poster taiyar (3:4 JPEG)'],
    [packageSize() <= MAX_TOTAL, `ZIP content ${fmt(packageSize())} / 15 MB`]
  ];
  $('#checks').innerHTML = checks.map(([ok, text]) => `<li>${ok ? '✅' : '⚠️'} ${text}</li>`).join('');

  $('#summary').innerHTML = `
    <dt>Naam</dt><dd>${esc($('#title').value.trim())}</dd>
    <dt>Developer</dt><dd>${esc($('#developer').value.trim())}</dd>
    <dt>Category</dt><dd>${esc($('#category').value)}</dd>
    <dt>Files</dt><dd>${files.length} file(s), ${fmt(totalSize())}</dd>
    <dt>ZIP content</dt><dd>${fmt(packageSize())}</dd>
    <dt>Folder</dt><dd>games/${esc(slug)}/</dd>`;
}

function issueURL(title, gameSlug, json) {
  const body = [
    'Naya game submit hua hai (CrezyGamers upload form se).',
    '',
    `**Game:** ${title}`,
    `**Folder:** games/${gameSlug}/`,
    '',
    '**Step 1:** Upar wali ZIP file (`' + gameSlug + '.zip`) is box me drag karke attach karein.',
    '**Step 2:** Neeche wali entry review ke baad `data/games.json` me add hogi.',
    '',
    '```json',
    json,
    '```'
  ].join('\n');
  const params = new URLSearchParams({
    title: `Submission: ${title}`,
    labels: 'enhancement',
    body
  });
  return `https://github.com/${REPO}/issues/new?${params}`;
}

$('#buildBtn').addEventListener('click', async () => {
  const missing = !check(1) ? 1 : !check(2) ? 2 : !check(3) ? 3 : 0;
  if (missing) {
    step = missing;
    renderSteps();
    return;
  }
  if (!$('#agree').checked) return toast('Confirmation box tick karein');

  const btn = $('#buildBtn');
  btn.disabled = true;
  try {
    const entry = {
      id: slug,
      status: 'pending',
      title: $('#title').value.trim(),
      developer: $('#developer').value.trim(),
      category: $('#category').value,
      poster: `games/${slug}/poster.jpg`,
      entry: `games/${slug}/index.html`,
      description: $('#description').value.trim(),
      controls: $('#controls').value.trim(),
      rating: 0,
      plays: 0,
      addedAt: new Date().toISOString().slice(0, 10)
    };

    const zipFiles = [];
    for (const f of files) {
      zipFiles.push({ name: `games/${slug}/${f.name}`, data: new Uint8Array(await f.file.arrayBuffer()) });
    }
    zipFiles.push({ name: `games/${slug}/poster.jpg`, data: new Uint8Array(await posterBlob.arrayBuffer()) });

    if (zipUrl) URL.revokeObjectURL(zipUrl);
    zipUrl = URL.createObjectURL(makeZip(zipFiles));

    const json = JSON.stringify(entry, null, 2);
    const zipLink = $('#zipLink');
    zipLink.href = zipUrl;
    zipLink.download = `${slug}.zip`;
    $('#zipName').textContent = `${slug}.zip`;
    $('#entryJson').value = json;
    $('#issueLink').href = issueURL(entry.title, slug, json);
    $('#result').hidden = false;
    zipLink.click();
    $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    toast('ZIP nahi ban paya. Files chhoti karke dobara try karein.');
  } finally {
    btn.disabled = false;
  }
});

$('#copyBtn').addEventListener('click', async () => {
  const text = $('#entryJson').value;
  try {
    await navigator.clipboard.writeText(text);
    toast('Copy ho gaya');
  } catch {
    $('#entryJson').select();
    toast('Manually copy karein');
  }
});

// Init
function init() {
  loadDraft();
  TEXT_FIELDS.forEach(id => {
    const el = $('#' + id);
    el.addEventListener('input', saveDraft);
    el.addEventListener('change', saveDraft);
  });
  renderFiles();
  renderSteps();
}

init();
