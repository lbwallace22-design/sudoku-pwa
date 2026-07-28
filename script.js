const menu = document.getElementById("menu");
const gameEl = document.getElementById("game");
const grid = document.getElementById("grid");
const numpad = document.getElementById("numpad");
const newGameBtn = document.getElementById("new-game-btn");
const winBanner = document.getElementById("win-banner");
const winNewGame = document.getElementById("win-new-game");
const timerEl = document.getElementById("timer");
const notesBtn = document.getElementById("notes-btn");
const undoBtn = document.getElementById("undo-btn");
const checkBtn = document.getElementById("check-btn");
const checkMsg = document.getElementById("check-msg");
const resumeBtn = document.getElementById("resume-btn");

let selectedCell = null;
const cells = [];
let notesMode = false;
let notesData = Array.from({ length: 81 }, () => new Set());
let undoStack = [];
var solution = null;
var givenIndices = new Set();
let timerSeconds = 0;
let timerInterval = null;
let gameWon = false;

for (let i = 0; i < 81; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = i;
    grid.appendChild(cell);
    cells.push(cell);
}

// --- Sudoku generator ---

function isValid(board, row, col, num) {
    for (let i = 0; i < 9; i++) {
        if (board[row][i] === num) return false;
        if (board[i][col] === num) return false;
    }
    const boxRow = Math.floor(row / 3) * 3;
    const boxCol = Math.floor(col / 3) * 3;
    for (let r = boxRow; r < boxRow + 3; r++) {
        for (let c = boxCol; c < boxCol + 3; c++) {
            if (board[r][c] === num) return false;
        }
    }
    return true;
}

function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

function fillBoard(board) {
    for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
            if (board[row][col] !== 0) continue;
            const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
            for (const num of nums) {
                if (isValid(board, row, col, num)) {
                    board[row][col] = num;
                    if (fillBoard(board)) return true;
                    board[row][col] = 0;
                }
            }
            return false;
        }
    }
    return true;
}

function generatePuzzle(givens) {
    const board = Array.from({ length: 9 }, () => Array(9).fill(0));
    fillBoard(board);
    const sol = board.map(row => [...row]);

    const indices = shuffle([...Array(81).keys()]);
    let removed = 0;
    for (const idx of indices) {
        if (removed >= 81 - givens) break;
        board[Math.floor(idx / 9)][idx % 9] = 0;
        removed++;
    }

    return { board, solution: sol };
}

// --- Timer ---

function formatTime(s) {
    const min = Math.floor(s / 60);
    const sec = s % 60;
    return min + ":" + String(sec).padStart(2, "0");
}

function startTimer() {
    stopTimer();
    timerEl.textContent = formatTime(timerSeconds);
    timerInterval = setInterval(() => {
        timerSeconds++;
        timerEl.textContent = formatTime(timerSeconds);
        if (timerSeconds % 10 === 0) saveGame();
    }, 1000);
}

function stopTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

// --- Cell rendering ---

function renderCell(i) {
    const cell = cells[i];
    const notes = notesData[i];

    cell.querySelectorAll(".notes-grid").forEach(n => n.remove());
    cell.textContent = "";

    if (cell.classList.contains("given")) return;

    const idx = parseInt(cell.dataset.index);
    const row = Math.floor(idx / 9);
    const col = idx % 9;

    if (cell.dataset.value) {
        cell.textContent = cell.dataset.value;
    } else if (notes.size > 0) {
        const g = document.createElement("div");
        g.className = "notes-grid";
        for (let n = 1; n <= 9; n++) {
            const span = document.createElement("span");
            span.textContent = notes.has(n) ? n : "";
            g.appendChild(span);
        }
        cell.appendChild(g);
    }
}

// --- Conflict detection ---

function getCurrentBoard() {
    const board = Array.from({ length: 9 }, () => Array(9).fill(0));
    for (let i = 0; i < 81; i++) {
        const val = cells[i].classList.contains("given")
            ? parseInt(cells[i].textContent)
            : parseInt(cells[i].dataset.value);
        if (val) board[Math.floor(i / 9)][i % 9] = val;
    }
    return board;
}

function findConflicts() {
    const board = getCurrentBoard();
    const conflicting = new Set();

    for (let row = 0; row < 9; row++) {
        for (let col = 0; col < 9; col++) {
            const val = board[row][col];
            if (!val) continue;
            const idx = row * 9 + col;
            if (givenIndices.has(idx)) continue;

            for (let c = 0; c < 9; c++) {
                if (c !== col && board[row][c] === val) { conflicting.add(idx); break; }
            }
            for (let r = 0; r < 9; r++) {
                if (r !== row && board[r][col] === val) { conflicting.add(idx); break; }
            }
            const br = Math.floor(row / 3) * 3;
            const bc = Math.floor(col / 3) * 3;
            for (let r = br; r < br + 3; r++) {
                for (let c = bc; c < bc + 3; c++) {
                    if ((r !== row || c !== col) && board[r][c] === val) conflicting.add(idx);
                }
            }
        }
    }
    return conflicting;
}

function updateConflicts() {
    const conflicts = findConflicts();
    for (let i = 0; i < 81; i++) {
        cells[i].classList.toggle("conflict", conflicts.has(i));
    }
}

// --- Win detection ---

function countEmpty() {
    let empty = 0;
    for (let i = 0; i < 81; i++) {
        if (givenIndices.has(i)) continue;
        if (!cells[i].dataset.value) empty++;
    }
    return empty;
}

function checkWin() {
    if (!solution) return false;
    if (countEmpty() > 0) return false;
    // A full board with no clashes is a valid solution, even if it differs
    // from the one the puzzle was generated from.
    return findConflicts().size === 0;
}

function showWin() {
    gameWon = true;
    stopTimer();
    clearCheckMsg();
    winBanner.classList.remove("hidden");
    numpad.classList.add("hidden");
    document.getElementById("toolbar").classList.add("hidden");
    if (selectedCell) {
        selectedCell.classList.remove("selected");
        selectedCell = null;
    }
    localStorage.removeItem("sudoku_save");
}

// --- Check button ---

function showCheckMsg(text, kind) {
    checkMsg.textContent = text;
    checkMsg.classList.remove("good", "bad", "hidden");
    checkMsg.classList.add(kind);
}

function clearCheckMsg() {
    checkMsg.classList.add("hidden");
}

function handleCheck() {
    if (gameWon) return;
    updateConflicts();

    const empty = countEmpty();
    if (empty > 0) {
        showCheckMsg(empty === 1
            ? "Not done yet — 1 square is still empty."
            : "Not done yet — " + empty + " squares are still empty.", "bad");
    } else if (checkWin()) {
        showWin();
    } else {
        showCheckMsg("All filled in, but some numbers clash. The red squares show where.", "bad");
    }
}

// --- Undo ---

function pushUndo(idx, prevValue, prevNotes) {
    undoStack.push({ idx, prevValue, prevNotes: new Set(prevNotes) });
}

function doUndo() {
    if (undoStack.length === 0) return;
    const { idx, prevValue, prevNotes } = undoStack.pop();
    const cell = cells[idx];

    cell.dataset.value = prevValue || "";
    cell.classList.toggle("user-value", !!prevValue);
    notesData[idx] = new Set(prevNotes);
    renderCell(idx);
    updateConflicts();
    clearCheckMsg();
    saveGame();
}

// --- Auto-save ---

function saveGame() {
    if (gameWon) return;
    const values = cells.map(c => c.dataset.value || "");
    const givens = cells.map(c => c.classList.contains("given") ? c.textContent : "");
    const notes = notesData.map(s => [...s]);

    localStorage.setItem("sudoku_save", JSON.stringify({
        values,
        givens,
        notes,
        solution,
        timerSeconds,
        undoStack: undoStack.map(u => ({ idx: u.idx, prevValue: u.prevValue, prevNotes: [...u.prevNotes] }))
    }));
}

function loadGame() {
    const raw = localStorage.getItem("sudoku_save");
    if (!raw) return false;

    try {
        const save = JSON.parse(raw);
        solution = save.solution;
        timerSeconds = save.timerSeconds || 0;
        undoStack = (save.undoStack || []).map(u => ({ idx: u.idx, prevValue: u.prevValue, prevNotes: new Set(u.prevNotes) }));
        notesData = save.notes.map(arr => new Set(arr));
        givenIndices = new Set();
        gameWon = false;

        for (let i = 0; i < 81; i++) {
            const cell = cells[i];
            cell.classList.remove("given", "user-value", "selected", "conflict");
            cell.dataset.value = "";

            if (save.givens[i]) {
                cell.textContent = save.givens[i];
                cell.classList.add("given");
                givenIndices.add(i);
            } else {
                cell.dataset.value = save.values[i] || "";
                cell.classList.toggle("user-value", !!save.values[i]);
                renderCell(i);
            }
        }

        notesMode = false;
        notesBtn.textContent = "Notes: Off";
        notesBtn.classList.remove("active");
        clearCheckMsg();
        selectedCell = null;
        winBanner.classList.add("hidden");
        numpad.classList.remove("hidden");
        document.getElementById("toolbar").classList.remove("hidden");

        updateConflicts();
        menu.classList.add("hidden");
        gameEl.classList.remove("hidden");
        startTimer();
        return true;
    } catch {
        localStorage.removeItem("sudoku_save");
        return false;
    }
}

// --- Game flow ---

function startGame(givens) {
    const puzzle = generatePuzzle(givens);
    solution = puzzle.solution;
    givenIndices = new Set();
    undoStack = [];
    notesData = Array.from({ length: 81 }, () => new Set());
    timerSeconds = 0;
    notesMode = false;
    gameWon = false;
    notesBtn.textContent = "Notes: Off";
    notesBtn.classList.remove("active");
    clearCheckMsg();

    for (let i = 0; i < 81; i++) {
        const row = Math.floor(i / 9);
        const col = i % 9;
        const val = puzzle.board[row][col];
        const cell = cells[i];

        cell.classList.remove("given", "user-value", "selected", "conflict");
        cell.dataset.value = "";
        cell.querySelectorAll(".notes-grid").forEach(n => n.remove());

        if (val) {
            cell.textContent = String(val);
            cell.classList.add("given");
            givenIndices.add(i);
        } else {
            cell.textContent = "";
        }
    }

    selectedCell = null;
    winBanner.classList.add("hidden");
    numpad.classList.remove("hidden");
    document.getElementById("toolbar").classList.remove("hidden");

    localStorage.setItem("sudoku_difficulty", String(givens));

    menu.classList.add("hidden");
    gameEl.classList.remove("hidden");
    startTimer();
    saveGame();
}

function showMenu() {
    stopTimer();
    gameEl.classList.add("hidden");
    menu.classList.remove("hidden");
    updateResumeButton();
}

function updateResumeButton() {
    if (localStorage.getItem("sudoku_save")) {
        resumeBtn.classList.remove("hidden");
    } else {
        resumeBtn.classList.add("hidden");
    }
}

// --- Event listeners ---

menu.addEventListener("click", (e) => {
    const btn = e.target.closest(".menu-btn:not(.resume-btn)");
    if (!btn) return;
    startGame(Number(btn.dataset.givens));
});

resumeBtn.addEventListener("click", () => {
    loadGame();
});

newGameBtn.addEventListener("click", showMenu);
winNewGame.addEventListener("click", () => {
    localStorage.removeItem("sudoku_save");
    showMenu();
});

notesBtn.addEventListener("click", () => {
    notesMode = !notesMode;
    notesBtn.textContent = notesMode ? "Notes: On" : "Notes: Off";
    notesBtn.classList.toggle("active", notesMode);
});

undoBtn.addEventListener("click", doUndo);
checkBtn.addEventListener("click", handleCheck);

grid.addEventListener("click", (e) => {
    const cell = e.target.closest(".cell");
    if (!cell || gameWon) return;

    if (selectedCell) selectedCell.classList.remove("selected");
    selectedCell = cell;
    cell.classList.add("selected");
});

numpad.addEventListener("click", (e) => {
    const btn = e.target.closest(".numpad-btn");
    if (!btn || !selectedCell || selectedCell.classList.contains("given") || gameWon) return;

    const idx = parseInt(selectedCell.dataset.index);
    const value = btn.dataset.value;

    pushUndo(idx, selectedCell.dataset.value, notesData[idx]);

    if (value === "erase") {
        selectedCell.dataset.value = "";
        selectedCell.classList.remove("user-value");
        notesData[idx].clear();
    } else if (notesMode) {
        selectedCell.dataset.value = "";
        selectedCell.classList.remove("user-value");
        const num = parseInt(value);
        if (notesData[idx].has(num)) {
            notesData[idx].delete(num);
        } else {
            notesData[idx].add(num);
        }
    } else {
        selectedCell.dataset.value = value;
        selectedCell.classList.add("user-value");
        notesData[idx].clear();
    }

    renderCell(idx);
    updateConflicts();
    clearCheckMsg();
    saveGame();

    if (!notesMode && checkWin()) showWin();
});

// --- Init ---

updateResumeButton();
