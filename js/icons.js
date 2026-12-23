// Locally hosted Font Awesome Free solid icons.
const ICONS = {
  home: 'house',
  search: 'magnifying-glass',
  plus: 'plus',
  user: 'user',
  play: 'play',
  star: 'star',
  maximize: 'expand',
  rotate: 'rotate',
  flag: 'flag',
  close: 'xmark',
  back: 'arrow-left',
  gamepad: 'gamepad',
  clock: 'clock',
  trending: 'arrow-trend-up',
  info: 'circle-info',
  upload: 'arrow-up-from-bracket',
  image: 'image',
  folder: 'folder-open',
  file: 'file-lines'
};

function icon(name, cls = '') {
  const iconName = ICONS[name];
  if (!iconName) throw new Error(`Unknown icon: ${name}`);
  return `<svg class="ic ${cls}" aria-hidden="true" focusable="false"><use href="assets/fontawesome.svg#fa-${iconName}"></use></svg>`;
}
