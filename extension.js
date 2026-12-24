const path = require('path');
const vscode = require('vscode');
const marks = require('./marks');

const GREEN = new vscode.ThemeColor('charts.green');
const config = (uri) => vscode.workspace.getConfiguration('solvedMarks', uri);

function extensions() {
  return config()
    .get('extensions', [])
    .map((e) => (e.startsWith('.') ? e : `.${e}`).toLowerCase());
}

const workspaceRoot = (uri) => vscode.workspace.getWorkspaceFolder(uri)?.uri.fsPath;

function today() {
  const d = new Date();
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

function activate(context) {
  const changed = new vscode.EventEmitter();
  // Stores read since the last change; VS Code asks for every visible file separately.
  const roots = new Map();
  const stores = new Map();

  const refresh = () => {
    roots.clear();
    stores.clear();
    changed.fire(undefined);
  };

  function storeFor(dir) {
    if (!roots.has(dir)) roots.set(dir, marks.findRoot(dir));
    const root = roots.get(dir);
    if (root === undefined) return undefined;
    if (!stores.has(root)) {
      let solved = {};
      try {
        solved = marks.load(root);
      } catch (e) {
        console.error(`Solved Marks: cannot read ${path.join(root, marks.STORE)}: ${e.message}`);
      }
      stores.set(root, solved);
    }
    return { root, solved: stores.get(root) };
  }

  function decorateFile(uri) {
    const dir = path.dirname(uri.fsPath);
    const store = storeFor(dir);
    if (!store) return undefined;
    const mode = config(uri).get('groupBy', 'name');
    const groups = marks.solvedGroups(store.solved, store.root, dir, mode);
    const id = marks.groupId(path.basename(uri.fsPath), mode);
    if (!groups.has(id)) return undefined;
    const date = groups.get(id);
    return new vscode.FileDecoration('✓', date ? `Solved on ${date}` : 'Solved', GREEN);
  }

  function decorateFolder(uri) {
    if (!config().get('folderCount', true)) return undefined;
    const store = storeFor(uri.fsPath);
    if (!store) return undefined;
    const mode = config(uri).get('groupBy', 'name');
    const { done, total } = marks.countFolder(store.solved, store.root, uri.fsPath, mode, extensions());
    if (!done) return undefined;
    // A badge holds two characters; the tooltip always has the exact count.
    return new vscode.FileDecoration(done > 99 ? '+' : String(done), `${done} of ${total} solved`);
  }

  function decorate(uri) {
    if (uri.scheme !== 'file') return undefined;
    if (marks.hasExtension(uri.fsPath, extensions())) return decorateFile(uri);
    try {
      return decorateFolder(uri);
    } catch {
      return undefined; // Not a folder.
    }
  }

  function toggle(uri, uris) {
    const active = vscode.window.tabGroups.activeTabGroup.activeTab?.input?.uri;
    const picked = (Array.isArray(uris) && uris.length ? uris : [uri ?? active]).filter(
      (u) => u?.scheme === 'file' && marks.hasExtension(u.fsPath, extensions()),
    );
    if (!picked.length) {
      vscode.window.showInformationMessage(
        'Select a file that can be marked. The file types are set in "solvedMarks.extensions".',
      );
      return;
    }
    const files = picked.map((u) => ({
      root: marks.findRoot(path.dirname(u.fsPath)) ?? workspaceRoot(u),
      file: u.fsPath,
      mode: config(u).get('groupBy', 'name'),
    }));
    if (files.some((f) => !f.root)) {
      vscode.window.showInformationMessage('Open the folder that contains this file, then try again.');
      return;
    }
    try {
      marks.toggle(files, extensions(), today());
    } catch (e) {
      vscode.window.showErrorMessage(`Could not update ${marks.STORE}: ${e.message}`);
    }
    refresh();
  }

  function renamed({ files }) {
    for (const { oldUri, newUri } of files) {
      if (oldUri.scheme !== 'file' || newUri.scheme !== 'file') continue;
      try {
        marks.rename(oldUri.fsPath, newUri.fsPath, workspaceRoot(newUri));
      } catch (e) {
        vscode.window.showErrorMessage(`Could not update ${marks.STORE}: ${e.message}`);
      }
    }
    refresh();
  }

  const setMenuTypes = () => vscode.commands.executeCommand('setContext', 'solvedMarks.extensions', extensions());
  setMenuTypes();

  const watcher = vscode.workspace.createFileSystemWatcher(`**/${marks.STORE}`);
  context.subscriptions.push(
    changed,
    watcher,
    watcher.onDidChange(refresh),
    watcher.onDidCreate(refresh),
    watcher.onDidDelete(refresh),
    vscode.workspace.onDidCreateFiles(refresh),
    vscode.workspace.onDidDeleteFiles(refresh),
    vscode.workspace.onDidRenameFiles(renamed),
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('solvedMarks')) return;
      setMenuTypes();
      refresh();
    }),
    vscode.window.registerFileDecorationProvider({
      onDidChangeFileDecorations: changed.event,
      provideFileDecoration: decorate,
    }),
    vscode.commands.registerCommand('solvedMarks.toggle', toggle),
  );
}

module.exports = { activate };
