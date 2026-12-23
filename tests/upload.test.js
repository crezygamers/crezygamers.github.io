const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function createUploadPage() {
  const elements = new Map();
  function element(selector) {
    const id = selector.replace(/^#/, '');
    if (!elements.has(id)) elements.set(id, {
      id, value: '', innerHTML: '', textContent: '', hidden: false, disabled: false,
      dataset: {}, listeners: {}, classList: { add() {}, remove() {} },
      addEventListener(type, handler) { this.listeners[type] = handler; },
      focus() {}, scrollIntoView() {}, select() {}
    });
    return elements.get(id);
  }
  const context = {
    console: { error() {} },
    URL, URLSearchParams, Uint8Array, TextEncoder, Blob, Math, Date, Promise,
    setTimeout: () => 1, clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} },
    window: { scrollTo() {} },
    document: {
      querySelectorAll: selector => selector === '.panel'
        ? [1, 2, 3, 4].map(step => ({ dataset: { step: String(step) }, hidden: false }))
        : [],
      createElement: () => ({})
    },
    $: element,
    esc: value => String(value),
    icon: () => '',
    toast: message => { context.lastToast = message; },
    navigator: { clipboard: { writeText: async () => {} } }
  };
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('js/upload.js', 'utf8'), context);
  return { context, element };
}

test('folder picker preserves nested paths and resets after selection', () => {
  const { context, element } = createUploadPage();
  const input = element('#folderFiles');
  const target = {
    files: [
      { name: 'index.html', size: 12, webkitRelativePath: 'my-game/index.html' },
      { name: 'pixel.png', size: 6, webkitRelativePath: 'my-game/images/pixel.png' }
    ],
    value: 'my-game'
  };

  input.listeners.change({ target });

  assert.equal(target.value, '');
  assert.deepEqual(
    Array.from(vm.runInContext('files.map(file => file.name)', context)),
    ['index.html', 'images/pixel.png']
  );
});

test('folder upload rejects traversal and incorrectly capitalized entry files', () => {
  const { context } = createUploadPage();
  context.testFiles = [
    { name: 'evil.js', size: 1, webkitRelativePath: 'my-game/../evil.js' },
    { name: 'Index.html', size: 1, webkitRelativePath: 'my-game/Index.html' }
  ];

  vm.runInContext('addFiles(testFiles)', context);

  assert.deepEqual(Array.from(vm.runInContext('files', context)), []);
  assert.match(context.lastToast, /exactly index\.html/);
});

test('folder paths cannot escape the uploaded game directory', () => {
  const { context } = createUploadPage();
  context.testFile = {
    name: 'pixel.png',
    webkitRelativePath: 'my-game/images/pixel.png'
  };
  assert.equal(vm.runInContext('uploadName(testFile)', context), 'images/pixel.png');

  context.testFile = { name: 'evil.js', webkitRelativePath: '../evil.js' };
  assert.equal(vm.runInContext('uploadName(testFile)', context), null);
});
