const grid = document.getElementById("grid");

for (let i = 0; i < 81; i++) {
    const cell = document.createElement("div");
    cell.className = "cell";
    cell.dataset.index = i;
    grid.appendChild(cell);
}
