// Marks live in a .solved.json file: { "version": 1, "solved": { "<path>": "<date>" | null } }
// Paths are relative to the file's own folder and use "/". null means solved, date unknown.
const fs = require('fs');
const path = require('path');

const STORE = '.solved.json';

const storePath = (root) => path.join(root, STORE);
const toKey = (root, file) => path.relative(root, file).split(path.sep).join('/');

// The nearest folder at or above dir that has a store.
function findRoot(dir) {
  for (;;) {
    if (fs.existsSync(storePath(dir))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

// Throws on a damaged store, so that it is never overwritten.
function load(root) {
  let text;
  try {
    text = fs.readFileSync(storePath(root), 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT') return {};
    throw e;
  }
  const solved = JSON.parse(text)?.solved;
  if (!solved || typeof solved !== 'object' || Array.isArray(solved)) throw new Error('no "solved" object');
  return solved;
}

function save(root, solved) {
  const sorted = Object.fromEntries(
    Object.entries(solved).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })),
  );
  fs.writeFileSync(storePath(root), JSON.stringify({ version: 1, solved: sorted }, null, 2) + '\n');
}

// Two files of one folder are the same problem when their group ids are equal.
function groupId(name, mode) {
  if (mode === 'file') return `file:${name}`;
  if (mode === 'number') {
    const m = /^(\d+)(?:[_\- ]|\.\s)/.exec(name);
    if (m) return `number:${Number(m[1])}`;
  }
  return `name:${path.parse(name).name}`;
}

const hasExtension = (name, extensions) => extensions.includes(path.extname(name).toLowerCase());

// Solved groups of one folder: group id -> date or null.
function solvedGroups(solved, root, dir, mode) {
  const prefix = dir === root ? '' : toKey(root, dir) + '/';
  const groups = new Map();
  for (const [key, date] of Object.entries(solved)) {
    if (!key.startsWith(prefix)) continue;
    const name = key.slice(prefix.length);
    if (name && !name.includes('/')) groups.set(groupId(name, mode), date);
  }
  return groups;
}

function problemFiles(dir, extensions) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => !e.isDirectory() && hasExtension(e.name, extensions))
    .map((e) => e.name);
}

// How many problems directly inside dir are solved. A README is not a problem.
function countFolder(solved, root, dir, mode, extensions) {
  const groups = solvedGroups(solved, root, dir, mode);
  if (!groups.size) return { done: 0, total: 0 };
  const ids = new Set(
    problemFiles(dir, extensions)
      .filter((n) => !/^readme\./i.test(n))
      .map((n) => groupId(n, mode)),
  );
  return { done: [...ids].filter((id) => groups.has(id)).length, total: ids.size };
}

// files: [{ root, file, mode }]. Marks them all; if all are already solved, unmarks them.
// All files of a problem are stored, so renaming one of them does not lose the mark.
function toggle(files, extensions, date) {
  const stores = new Map();
  for (const { root } of files) if (!stores.has(root)) stores.set(root, load(root));

  const items = files.map(({ root, file, mode }) => {
    const dir = path.dirname(file);
    const id = groupId(path.basename(file), mode);
    return { root, file, dir, mode, id, solved: solvedGroups(stores.get(root), root, dir, mode).has(id) };
  });
  const allSolved = items.every((i) => i.solved);

  for (const { root, file, dir, mode, id, solved: done } of items) {
    const solved = stores.get(root);
    if (allSolved) {
      const prefix = dir === root ? '' : toKey(root, dir) + '/';
      for (const key of Object.keys(solved)) {
        const name = key.slice(prefix.length);
        if (key.startsWith(prefix) && !name.includes('/') && groupId(name, mode) === id) delete solved[key];
      }
    } else if (!done) {
      const names = problemFiles(dir, extensions).filter((n) => groupId(n, mode) === id);
      for (const name of new Set([path.basename(file), ...names])) solved[toKey(root, path.join(dir, name))] = date;
    }
  }
  for (const [root, solved] of stores) save(root, solved);
}

// Moves the marks of a renamed file or folder. fallbackRoot is used when the new place has no store.
function rename(oldPath, newPath, fallbackRoot) {
  const from = findRoot(path.dirname(oldPath));
  if (!from) return false;
  const source = load(from);
  const oldKey = toKey(from, oldPath);
  const moved = Object.keys(source).filter((k) => k === oldKey || k.startsWith(oldKey + '/'));
  if (!moved.length) return false;

  const to = findRoot(path.dirname(newPath)) ?? fallbackRoot;
  if (!to) return false;
  const target = to === from ? source : load(to);
  const newKey = toKey(to, newPath);
  for (const key of moved) {
    const date = source[key];
    delete source[key];
    target[newKey + key.slice(oldKey.length)] = date;
  }
  // Write the new place first: a failure then leaves a copy, not a loss.
  save(to, target);
  if (to !== from) save(from, source);
  return true;
}

module.exports = { STORE, findRoot, load, groupId, hasExtension, solvedGroups, countFolder, toggle, rename };
