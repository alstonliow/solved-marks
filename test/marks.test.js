const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const marks = require('../marks');

const EXT = ['.cpp', '.md'];

function setup(t, files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'solved-marks-'));
  t.after(() => fs.rmSync(root, { recursive: true }));
  for (const f of files) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), '');
  }
  const at = (f) => path.join(root, f);
  return {
    root,
    at,
    toggle: (names, mode = 'name') =>
      marks.toggle(names.map((f) => ({ root, file: at(f), mode })), EXT, '2026-01-02'),
    keys: () => Object.keys(marks.load(root)),
    count: (dir, mode = 'name') => marks.countFolder(marks.load(root), root, at(dir), mode, EXT),
  };
}

test('files with one name are one problem', (t) => {
  const s = setup(t, ['a/x.cpp', 'a/x.md', 'a/y.cpp', 'a/README.md', 'a/x', 'b/x.cpp']);
  s.toggle(['a/x.cpp']);
  assert.deepEqual(s.keys(), ['a/x.cpp', 'a/x.md']);
  assert.deepEqual(s.count('a'), { done: 1, total: 2 });
  assert.deepEqual(s.count('b'), { done: 0, total: 0 });
  s.toggle(['a/x.md']);
  assert.deepEqual(s.keys(), []);
});

test('grouping by number', (t) => {
  const s = setup(t, ['5_dp.cpp', '5_greedy.cpp', '5_text.md', '05-old.cpp', '6. Two Sum.cpp', '50_x.cpp', 'z.cpp']);
  s.toggle(['5_dp.cpp'], 'number');
  assert.equal(s.keys().length, 4);
  assert.deepEqual(s.count('.', 'number'), { done: 1, total: 4 });
  s.toggle(['6. Two Sum.cpp', 'z.cpp'], 'number');
  assert.equal(s.count('.', 'number').done, 3);
});

test('a mixed selection is marked, then unmarked', (t) => {
  const s = setup(t, ['x.cpp', 'y.cpp']);
  s.toggle(['x.cpp']);
  s.toggle(['x.cpp', 'y.cpp']);
  assert.equal(s.count('.').done, 2);
  s.toggle(['x.cpp', 'y.cpp']);
  assert.equal(s.count('.').done, 0);
});

test('file mode marks one file', (t) => {
  const s = setup(t, ['x.cpp', 'x.md']);
  s.toggle(['x.cpp'], 'file');
  assert.deepEqual(s.keys(), ['x.cpp']);
});

test('the nearest store is used', (t) => {
  const s = setup(t, ['a/b/x.cpp']);
  s.toggle(['a/b/x.cpp']);
  assert.equal(marks.findRoot(s.at('a/b')), s.root);
});

test('renaming a file or a folder keeps the marks', (t) => {
  const s = setup(t, ['a/x.cpp', 'ab/x.cpp']);
  s.toggle(['a/x.cpp', 'ab/x.cpp']);
  marks.rename(s.at('a/x.cpp'), s.at('a/z.cpp'));
  marks.rename(s.at('a'), s.at('c/d'));
  assert.deepEqual(s.keys(), ['ab/x.cpp', 'c/d/z.cpp']);
});

test('marks move between two stores', (t) => {
  const s = setup(t, ['p/x.cpp', 'q/y.cpp']);
  marks.toggle([{ root: s.at('p'), file: s.at('p/x.cpp'), mode: 'name' }], EXT, null);
  marks.toggle([{ root: s.at('q'), file: s.at('q/y.cpp'), mode: 'name' }], EXT, null);
  marks.rename(s.at('p/x.cpp'), s.at('q/x.cpp'));
  assert.deepEqual(marks.load(s.at('p')), {});
  assert.deepEqual(marks.load(s.at('q')), { 'x.cpp': null, 'y.cpp': null });
});

test('a damaged store is not overwritten', (t) => {
  const s = setup(t, ['x.cpp']);
  for (const bad of ['{bad', '{}', '[]', 'null']) {
    fs.writeFileSync(s.at(marks.STORE), bad);
    assert.throws(() => s.toggle(['x.cpp']));
    assert.equal(fs.readFileSync(s.at(marks.STORE), 'utf8'), bad);
  }
});
