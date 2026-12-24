# Solved Marks

Put a check next to the problems you have solved, right in the VS Code Explorer. Made for folders of LeetCode, Codeforces, CSES or course exercises.

![The Explorer with a green check next to each solved problem and the number of solved problems next to each folder](images/explorer.jpg)

- **One problem, one mark.** A solution and its statement (`1_dice.cpp`, `1_dice.md`) are marked together.
- **Progress per folder.** The number next to a folder is how many problems in it are solved.
- **Your files stay as they are.** Marks are kept in one `.solved.json` file that you can commit with your solutions.

## Usage

1. Open the folder with your solutions in VS Code.
2. Right-click a solved file in the Explorer and choose **Toggle Solved**. A check appears next to it.
3. Choose **Toggle Solved** again to remove the check.

| To | Do this |
|---|---|
| Mark several problems | Select the files with Cmd-click (Ctrl-click on Windows and Linux), then right-click |
| Mark the open file | Run **Solved Marks: Toggle Solved** from the Command Palette |
| See the date you solved a problem | Hover over the file |
| See the progress of a folder | Hover over the folder, for example "7 of 10 solved" |

Folder progress counts the files directly inside a folder, not those in its subfolders. README files are not counted.

## Settings

| Setting | Default | Meaning |
|---|---|---|
| `solvedMarks.groupBy` | `name` | Which files of a folder are one problem: `name` (same file name), `number` (same leading number, such as `5_dp.cpp` and `5_greedy.cpp`) or `file` (each file on its own) |
| `solvedMarks.extensions` | common languages, `.md`, `.ipynb` | File types that can be marked and that count as problems |
| `solvedMarks.folderCount` | `true` | Show the number of solved problems next to folders |

For example, to group files by number and to mark only C++, Python and Markdown files, add this to `settings.json`:

```json
"solvedMarks.groupBy": "number",
"solvedMarks.extensions": [".cpp", ".py", ".md"]
```

### Green check, plain file name

VS Code also gives the file name the colour of the check. To keep names plain, add this to your settings. It also turns off the Git colours of file names; the Git letters stay.

```json
"explorer.decorations.colors": false,
"workbench.editor.decorations.colors": false
```

## Where marks are stored

The first mark creates `.solved.json` in the workspace folder. If a folder further up already has one, that file is used, so marks still show when you open a subfolder.

Marks follow files that you rename or move inside VS Code. They cannot follow a rename made in a terminal or another app.

The extension makes no network requests and collects no data.
