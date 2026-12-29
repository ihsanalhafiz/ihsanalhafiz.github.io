/*
 * Beat the Brain: a small hardware accelerator design game.
 *
 * The first half is the simulator (no DOM). The second half is the interface.
 * To change a level, edit LEVELS. A layout is a string of blocks, each written as
 * type + column + row, for example "b10m20" is a memory bank next to a multiply unit.
 */
(function () {
  "use strict";

  const COLS = 6;
  const ROWS = 4;
  const SCAN_WIDTH = 16; // inputs one spike filter checks per cycle

  // Energy units are illustrative. Only their order matters: moving data costs more than computing.
  const ENERGY = { read: 2, m: 1, a: 0.2, wire: 0.5, scan: 0.05, event: 0.1 };

  const TYPES = {
    m: { name: "Multiply unit", short: "Multiply", area: 2, role: "unit", css: "cg-tile-multiply", note: "One multiplication per cycle" },
    b: { name: "Memory bank", short: "Memory", area: 3, role: "bank", css: "cg-tile-memory", note: "Feeds one unit per cycle" },
    a: { name: "Adder", short: "Adder", area: 1, role: "unit", css: "cg-tile-adder", note: "One addition per cycle, low energy" },
    f: {
      name: "Spike filter",
      short: "Filter",
      area: 2,
      role: "filter",
      css: "cg-tile-filter",
      note: "Checks 16 inputs per cycle, passes on only the spikes",
    },
  };

  const LEVELS = [
    {
      name: "Too slow",
      goal: "Do 64 multiplications in 16 cycles or fewer.",
      brief: "One multiply unit does one multiplication per cycle. Drag more units onto the chip, then press Run.",
      items: 64,
      types: ["m"],
      wideMemory: true,
      budget: 12,
      target: { cycles: 16, energy: 230, area: 8 },
      start: "m41",
      reference: "m10m11m12m13",
      winTitle: "You discovered parallelism",
      winText:
        "Four units working side by side finish four times sooner than one. This is why GPUs and AI chips contain thousands of small compute units.",
    },
    {
      name: "Starving units",
      goal: "Do 64 multiplications in 16 cycles or fewer.",
      brief: "You keep your four multiply units, but this chip has a smaller memory. Press Run and watch where the data gets stuck.",
      items: 64,
      types: ["m", "b"],
      budget: 26,
      target: { cycles: 16, energy: 230, area: 20 },
      start: "b01m30m31m32m33",
      reference: "b20m30b21m31b22m32b23m33",
      winTitle: "You discovered the memory bottleneck",
      winText:
        "Compute units are only as fast as the memory that feeds them. Splitting the memory into banks lets every unit read at the same time. FPGA designers do this with hundreds of small on-chip memories.",
    },
    {
      name: "Think like a brain",
      goal: "Process 256 neuron signals in 20 cycles or fewer.",
      brief: "In the brain, most neurons are silent at any moment. Here, only 1 in 8 sends a spike. Press Run and see how much work is wasted.",
      items: 256,
      spikes: 32,
      types: ["m", "a", "b", "f"],
      budget: 26,
      target: { cycles: 20, energy: 110, area: 14 },
      start: "b10m20b11m21b12m22b13m23",
      reference: "b10a20b11a21b12a22f01",
      dense: "b10a20b11a21b12a22b13a23b40a30b41a31",
      winTitle: "You built a brain-inspired chip",
      winText:
        "Your chip works only when a neuron fires, so silent neurons cost almost nothing. The brain runs on about 20 watts, and sparse activity is one of the reasons.",
    },
  ];

  /* ---------------------------------- Simulator ---------------------------------- */

  // A fixed, repeatable spike pattern, so the same design always gets the same score.
  function spikePattern(items, count) {
    const active = new Set();
    let seed = 11;
    while (active.size < count) {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      active.add(Math.floor((seed / 2147483648) * items));
    }
    return active;
  }

  function parseLayout(text) {
    return (text.match(/[a-z]\d\d/g) || []).map((t) => ({ type: t[0], col: Number(t[1]), row: Number(t[2]) }));
  }

  function formatLayout(tiles) {
    return tiles.map((t) => t.type + t.col + t.row).join("");
  }

  function areaOf(tiles) {
    return tiles.reduce((sum, t) => sum + TYPES[t.type].area, 0);
  }

  // Layouts can come from a shared link, so check them before use.
  function isValidLayout(level, tiles) {
    const seen = new Set();
    return (
      tiles.every((t) => {
        const key = t.col + "," + t.row;
        const ok = level.types.includes(t.type) && t.col < COLS && t.row < ROWS && !(level.wideMemory && t.col === 0) && !seen.has(key);
        seen.add(key);
        return ok;
      }) && areaOf(tiles) <= level.budget
    );
  }

  // Pair each chosen bank with a different unit so that the total wire length is shortest.
  function assign(bankIds, unitCount, cost) {
    const full = (1 << bankIds.length) - 1;
    let best = new Array(full + 1).fill(null);
    best[0] = { cost: 0, pairs: [] };
    for (let u = 0; u < unitCount; u++) {
      const next = best.slice();
      for (let mask = 0; mask <= full; mask++) {
        if (!best[mask]) continue;
        for (let i = 0; i < bankIds.length; i++) {
          if (mask & (1 << i)) continue;
          const total = best[mask].cost + cost(bankIds[i], u);
          const target = mask | (1 << i);
          if (!next[target] || total < next[target].cost) next[target] = { cost: total, pairs: best[mask].pairs.concat([[bankIds[i], u]]) };
        }
      }
      best = next;
    }
    return best[full].pairs;
  }

  function simulate(level, tiles) {
    const units = tiles.filter((t) => TYPES[t.type].role === "unit");
    const filters = tiles.filter((t) => t.type === "f");
    const banks = level.wideMemory ? [0, 1, 2, 3].map((row) => ({ type: "b", col: 0, row })) : tiles.filter((t) => t.type === "b");
    if (!units.length) return { ok: false, reason: "Nothing on this chip can compute yet. Add a unit first." };
    if (!banks.length) return { ok: false, reason: "There is no memory, so the units have no data. Add a memory bank." };

    // The wide memory in level 1 can be read anywhere along its height.
    const distance = (a, b) => Math.abs(a.col - b.col) + (level.wideMemory ? 0 : Math.abs(a.row - b.row));
    const active = level.spikes ? spikePattern(level.items, level.spikes) : null;
    const queues = banks.map(() => []);
    if (!filters.length) for (let i = 0; i < level.items; i++) queues[i % banks.length].push(i);

    const result = {
      ok: true,
      banks,
      units,
      filters,
      trace: [],
      energy: 0,
      area: areaOf(tiles),
      wasted: 0,
      unitBusy: units.map(() => 0),
      bankBusy: banks.map(() => 0),
      filterBusy: filters.map(() => 0),
      scanCycles: 0,
    };
    const cache = {};
    let scanned = filters.length ? 0 : level.items;

    while (scanned < level.items || queues.some((q) => q.length)) {
      const step = { issues: [], events: [] };

      const ready = queues
        .map((q, id) => id)
        .filter((id) => queues[id].length)
        .sort((x, y) => queues[y].length - queues[x].length || x - y)
        .slice(0, units.length)
        .sort((x, y) => x - y);
      const key = ready.join();
      if (!cache[key]) cache[key] = assign(ready, units.length, (b, u) => distance(banks[b], units[u]));
      cache[key].forEach(([b, u]) => {
        const item = queues[b].shift();
        const hit = !active || active.has(item);
        if (!hit) result.wasted++;
        result.energy += ENERGY.read + ENERGY[units[u].type] + ENERGY.wire * distance(banks[b], units[u]);
        result.unitBusy[u]++;
        result.bankBusy[b]++;
        step.issues.push({ b, u, hit });
      });

      // Spikes found in this cycle reach the memory banks in the next one.
      filters.forEach((filter, f) => {
        if (scanned >= level.items) return;
        for (let i = scanned; i < Math.min(scanned + SCAN_WIDTH, level.items); i++) {
          if (!active.has(i)) continue;
          const b = i % banks.length;
          queues[b].push(i);
          result.energy += ENERGY.event * distance(filter, banks[b]);
          step.events.push({ f, b });
        }
        scanned += SCAN_WIDTH;
        result.energy += ENERGY.scan * SCAN_WIDTH;
        result.filterBusy[f]++;
        result.scanCycles = result.trace.length + 1;
      });
      result.trace.push(step);
    }
    result.cycles = result.trace.length;
    result.energy = Math.round(result.energy);
    return result;
  }

  function score(level, result) {
    return {
      cycles: result.cycles <= level.target.cycles,
      energy: result.energy <= level.target.energy,
      area: result.area <= level.target.area,
    };
  }

  // Which kind of block limited this run?
  function bottleneck(level, result) {
    if (level.spikes && !result.filters.length) return "input";
    if (result.filters.length && result.cycles <= result.scanCycles + 2) return "filter";
    return result.units.length < result.banks.length ? "unit" : result.units.length > result.banks.length ? "bank" : "both";
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = { LEVELS, TYPES, simulate, score, bottleneck, parseLayout, formatLayout, isValidLayout, areaOf };
    return;
  }

  /* ---------------------------------- Interface ---------------------------------- */

  const root = document.getElementById("chip-game");
  if (!root) return;

  const SVG_NS = "http://www.w3.org/2000/svg";
  const STORE_KEY = "chip-game-v1";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const $ = (name) => root.querySelector('[data-cg="' + name + '"]');
  const ui = {};
  [
    "levels",
    "goal",
    "brief",
    "board",
    "palette",
    "run",
    "undo",
    "reset",
    "remove",
    "message",
    "result",
    "resultTitle",
    "resultStars",
    "resultText",
    "resultHint",
    "resultRows",
    "research",
    "next",
    "share",
  ].forEach((name) => (ui[name] = $(name)));
  const meters = {};
  ["cycles", "energy", "area"].forEach((name) => {
    const el = $("meter-" + name);
    meters[name] = {
      el,
      value: el.querySelector(".cg-meter-value"),
      target: el.querySelector(".cg-meter-target"),
      fill: el.querySelector(".cg-meter-fill"),
    };
  });

  let levelId = 0;
  let tiles = [];
  let history = [];
  let picked = null; // { from: "palette", type } or { from: "board", tile }
  let sim = null; // result for the current design, refreshed on every change
  let run = null; // the running animation, if any
  let cells = [];
  let wires, dots;
  let focusCell = 0;
  let saved = load();

  const level = () => LEVELS[levelId];

  function load() {
    try {
      const data = JSON.parse(localStorage.getItem(STORE_KEY));
      return data && typeof data === "object" ? data : {};
    } catch (e) {
      return {};
    }
  }

  function save(patch) {
    saved[levelId] = Object.assign({}, saved[levelId], patch);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(saved));
    } catch (e) {
      // Private browsing can block storage. The game still works without saved progress.
    }
  }

  function make(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function icon(type) {
    const paths = {
      m: "M7 7l10 10M17 7L7 17",
      a: "M12 5v14M5 12h14",
      b: "M5 6h14M5 12h14M5 18h14",
      f: "M3 15h5l2-9 4 13 2-7h5",
    };
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "cg-icon");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", paths[type]);
    svg.appendChild(path);
    return svg;
  }

  function makeTile(type) {
    const el = make("span", "cg-tile " + TYPES[type].css);
    el.appendChild(icon(type));
    el.appendChild(make("span", "cg-tile-label", TYPES[type].short));
    return el;
  }

  function starText(count) {
    return "★".repeat(count) + "☆".repeat(3 - count);
  }

  function say(text, tone) {
    ui.message.textContent = text;
    ui.message.dataset.tone = tone || "info";
  }

  const tileAt = (col, row) => tiles.find((t) => t.col === col && t.row === row);

  /* ---- Building the level ---- */

  function openLevel(id, layout) {
    stopRun();
    levelId = id;
    history = [];
    picked = null;
    focusCell = level().wideMemory ? 1 : 0;
    const previous = saved[id] && saved[id].design;
    const candidate = parseLayout(layout || previous || level().start);
    tiles = isValidLayout(level(), candidate) ? candidate : parseLayout(level().start);
    ui.goal.textContent = level().goal;
    ui.brief.textContent = level().brief;
    buildLevels();
    buildPalette();
    buildBoard();
    ui.result.hidden = true;
    refresh();
    say("Drag a block onto the chip, or tap a block and then tap a square.");
  }

  function buildLevels() {
    ui.levels.replaceChildren(
      ...LEVELS.map((item, id) => {
        const stars = (saved[id] && saved[id].stars) || 0;
        const button = make("button", "cg-level");
        button.type = "button";
        button.setAttribute("aria-pressed", String(id === levelId));
        button.appendChild(make("span", "cg-level-name", id + 1 + ". " + item.name));
        const starsEl = make("span", "cg-level-stars", starText(stars));
        starsEl.setAttribute("role", "img");
        starsEl.setAttribute("aria-label", stars + " of 3 stars");
        button.appendChild(starsEl);
        button.addEventListener("click", () => {
          if (id === levelId) return;
          openLevel(id);
          ui.levels.children[id].focus();
        });
        return button;
      })
    );
  }

  function buildPalette() {
    ui.palette.replaceChildren(
      ...level().types.map((type) => {
        const info = TYPES[type];
        const button = make("button", "cg-block");
        button.type = "button";
        button.dataset.type = type;
        button.setAttribute("aria-pressed", "false");
        button.appendChild(makeTile(type));
        const text = make("span", "cg-block-text");
        text.appendChild(make("strong", "", info.name));
        text.appendChild(make("span", "", info.note + ". Area " + info.area + "."));
        button.appendChild(text);
        button.addEventListener("click", () => {
          if (wasDragged(button)) return;
          const same = picked && picked.from === "palette" && picked.type === type;
          picked = same ? null : { from: "palette", type };
          if (!same) say(info.name + " selected. Tap a square to place it.");
          refreshSelection();
        });
        enableDrag(button, () => ({ from: "palette", type }));
        return button;
      })
    );
  }

  function buildBoard() {
    cells = [];
    wires = document.createElementNS(SVG_NS, "svg");
    wires.setAttribute("class", "cg-wires");
    wires.setAttribute("aria-hidden", "true");
    dots = make("canvas", "cg-dots");
    dots.setAttribute("aria-hidden", "true");
    ui.board.replaceChildren(wires);
    if (level().wideMemory) {
      const memory = make("div", "cg-wide-memory cg-tile-memory");
      memory.appendChild(icon("b"));
      memory.appendChild(make("span", "cg-tile-label", "Memory"));
      memory.appendChild(make("span", "cg-tile-label", "4 reads per cycle"));
      ui.board.appendChild(memory);
    }
    for (let row = 0; row < ROWS; row++) {
      for (let col = level().wideMemory ? 1 : 0; col < COLS; col++) {
        const cell = make("button", "cg-cell");
        cell.type = "button";
        cell.style.gridColumn = col + 1;
        cell.style.gridRow = row + 1;
        cell.addEventListener("click", () => {
          if (!wasDragged(cell)) clickCell(col, row);
        });
        cell.addEventListener("keydown", (event) => cellKey(event, col, row));
        cell.addEventListener("focus", () => setFocusCell(row * COLS + col));
        enableDrag(cell, () => {
          const tile = tileAt(col, row);
          return tile ? { from: "board", tile } : null;
        });
        ui.board.appendChild(cell);
        cells[row * COLS + col] = cell;
      }
    }
    ui.board.appendChild(dots);
  }

  /* ---- Changing the design ---- */

  function change(edit) {
    const before = formatLayout(tiles);
    const next = tiles.map((t) => Object.assign({}, t));
    edit(next);
    const area = areaOf(next);
    if (area > level().budget) {
      say("That needs " + area + " area, but this chip has only " + level().budget + ". Remove or swap a block first.", "bad");
      return false;
    }
    if (formatLayout(next) === before) return false;
    stopRun();
    history.push(before);
    tiles = next;
    ui.result.hidden = true;
    save({ design: formatLayout(tiles) });
    refresh();
    return true;
  }

  function place(type, col, row) {
    const done = change((next) => {
      const index = next.findIndex((t) => t.col === col && t.row === row);
      if (index >= 0) next.splice(index, 1);
      next.push({ type, col, row });
    });
    if (done) say(TYPES[type].name + " placed. Area " + areaOf(tiles) + " of " + level().budget + ".");
  }

  function move(tile, col, row) {
    const done = change((next) => {
      const source = next.find((t) => t.col === tile.col && t.row === tile.row);
      const other = next.find((t) => t.col === col && t.row === row);
      if (other) Object.assign(other, { col: tile.col, row: tile.row });
      Object.assign(source, { col, row });
    });
    if (done) say(TYPES[tile.type].name + " moved.");
  }

  function remove(tile) {
    picked = null;
    if (
      change((next) =>
        next.splice(
          next.findIndex((t) => t.col === tile.col && t.row === tile.row),
          1
        )
      )
    )
      say(TYPES[tile.type].name + " removed.");
  }

  function clickCell(col, row) {
    const tile = tileAt(col, row);
    if (picked && picked.from === "palette" && !(tile && tile.type === picked.type)) {
      place(picked.type, col, row);
    } else if (picked && picked.from === "board" && picked.tile !== tile) {
      const source = picked.tile;
      picked = null;
      move(source, col, row);
    } else if (tile) {
      const same = picked && picked.tile === tile;
      picked = same ? null : { from: "board", tile };
      if (!same) say(TYPES[tile.type].name + " selected. Tap another square to move it, or press Remove.");
    } else {
      say("Pick a block first, then tap this square.");
    }
    refreshSelection();
  }

  function cellKey(event, col, row) {
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    if (steps[event.key]) {
      const next = cells[(row + steps[event.key][1]) * COLS + col + steps[event.key][0]];
      const inside = col + steps[event.key][0] >= 0 && col + steps[event.key][0] < COLS;
      if (next && inside) next.focus();
      event.preventDefault();
    } else if (event.key === "Delete" || event.key === "Backspace") {
      const tile = tileAt(col, row);
      if (tile) remove(tile);
      event.preventDefault();
    } else if (event.key === "Escape") {
      picked = null;
      refreshSelection();
    }
  }

  function setFocusCell(index) {
    focusCell = index;
    cells.forEach((cell, i) => (cell.tabIndex = i === index ? 0 : -1));
  }

  /* ---- Drag and drop, for mouse and touch ---- */

  let lastDrag = { el: null, time: 0 };

  // A drag ends with a click event on the same element. Ignore that click.
  function wasDragged(el) {
    return lastDrag.el === el && Date.now() - lastDrag.time < 300;
  }

  function cellUnder(x, y) {
    return cells.findIndex((cell) => {
      if (!cell) return false;
      const box = cell.getBoundingClientRect();
      return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    });
  }

  function enableDrag(el, getItem) {
    el.addEventListener("pointerdown", (down) => {
      if (down.button !== 0) return;
      const item = getItem();
      if (!item) return;
      let ghost = null;
      let over = -1;

      const onMove = (event) => {
        if (event.pointerId !== down.pointerId) return;
        if (!ghost) {
          if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
          ghost = makeTile(item.from === "palette" ? item.type : item.tile.type);
          ghost.classList.add("cg-ghost");
          const size = cells[cells.length - 1].getBoundingClientRect().width;
          ghost.style.width = ghost.style.height = size + "px";
          root.appendChild(ghost);
          el.classList.add("cg-dragging");
        }
        ghost.style.left = event.clientX + "px";
        ghost.style.top = event.clientY + "px";
        const now = cellUnder(event.clientX, event.clientY);
        if (now !== over) {
          if (cells[over]) cells[over].classList.remove("cg-over");
          if (cells[now]) cells[now].classList.add("cg-over");
          over = now;
        }
      };
      const finish = (event) => {
        if (event.pointerId !== down.pointerId) return;
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", finish);
        window.removeEventListener("pointercancel", finish);
        if (!ghost) return;
        ghost.remove();
        el.classList.remove("cg-dragging");
        if (cells[over]) cells[over].classList.remove("cg-over");
        lastDrag = { el, time: Date.now() };
        if (event.type === "pointercancel") return;
        picked = null;
        if (over >= 0) {
          const col = over % COLS;
          const row = Math.floor(over / COLS);
          if (item.from === "palette") place(item.type, col, row);
          else move(item.tile, col, row);
        } else if (item.from === "board") {
          const box = ui.board.getBoundingClientRect();
          const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
          if (outside) remove(item.tile);
        }
        refreshSelection();
      };
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", finish);
      window.addEventListener("pointercancel", finish);
    });
  }

  /* ---- Drawing ---- */

  function refresh() {
    sim = simulate(level(), tiles);
    cells.forEach((cell, index) => {
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      const tile = tileAt(col, row);
      const spot = "Row " + (row + 1) + ", column " + (col + 1) + ": " + (tile ? "" : "empty");
      cell.replaceChildren(make("span", "sr-only", spot), ...(tile ? [makeTile(tile.type)] : []));
      cell.classList.toggle("cg-filled", Boolean(tile));
    });
    setFocusCell(focusCell);
    drawWires();
    refreshSelection();
    setMeter("cycles", null);
    setMeter("energy", null);
    setMeter("area", areaOf(tiles));
    ui.undo.disabled = !history.length;
  }

  function refreshSelection() {
    Array.from(ui.palette.children).forEach((button) =>
      button.setAttribute("aria-pressed", String(Boolean(picked && picked.from === "palette" && picked.type === button.dataset.type)))
    );
    cells.forEach((cell, index) => {
      const chosen = picked && picked.from === "board" && picked.tile.row * COLS + picked.tile.col === index;
      cell.classList.toggle("cg-picked", Boolean(chosen));
    });
    ui.remove.disabled = !(picked && picked.from === "board");
  }

  function setMeter(name, value) {
    const meter = meters[name];
    const target = level().target[name];
    const limit = name === "area" ? level().budget : target * 4;
    meter.value.textContent = value === null ? "–" : String(value);
    meter.target.textContent = "★ at " + target + " or less" + (name === "area" ? ", limit " + limit : "");
    meter.fill.style.width = value === null ? "0" : Math.min(100, (value / limit) * 100) + "%";
    meter.el.dataset.state = value === null ? "empty" : value <= target ? "good" : "over";
    meter.el.style.setProperty("--cg-target", (target / limit) * 100 + "%");
  }

  function center(tile) {
    const cell = cells[tile.row * COLS + tile.col];
    if (cell) return { x: cell.offsetLeft + cell.offsetWidth / 2, y: cell.offsetTop + cell.offsetHeight / 2 };
    // Level 1 only: a read port on the wide memory, level with this row.
    const memory = ui.board.querySelector(".cg-wide-memory");
    const beside = cells[tile.row * COLS + 1];
    return { x: memory.offsetLeft + memory.offsetWidth / 2, y: beside.offsetTop + beside.offsetHeight / 2 };
  }

  function drawWire(from, to, className) {
    const a = center(from);
    const b = center(to);
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", "M" + a.x + " " + a.y + "H" + b.x + "V" + b.y);
    path.setAttribute("class", className);
    // Faint idle wires go underneath the wires that carry data.
    if (className.includes("cg-wire-idle")) wires.prepend(path);
    else wires.appendChild(path);
  }

  function drawWires() {
    wires.replaceChildren();
    if (!sim.ok) return;
    const used = new Set();
    sim.trace.forEach((step) => {
      step.issues.forEach((i) => used.add(i.b + ">" + i.u));
    });
    const unitsUsed = new Set();
    used.forEach((key) => {
      const [b, u] = key.split(">").map(Number);
      unitsUsed.add(u);
      drawWire(sim.banks[b], sim.units[u], "cg-wire");
    });
    // Units that never receive data still get a faint wire, so they do not look disconnected.
    sim.units.forEach((unit, u) => {
      if (unitsUsed.has(u)) return;
      const nearest = sim.banks
        .slice()
        .sort((x, y) => Math.abs(x.col - unit.col) + Math.abs(x.row - unit.row) - Math.abs(y.col - unit.col) - Math.abs(y.row - unit.row))[0];
      drawWire(nearest, unit, "cg-wire cg-wire-idle");
    });
    sim.filters.forEach((filter) => sim.banks.forEach((bank) => drawWire(filter, bank, "cg-wire cg-wire-spike")));
  }

  /* ---- Running the design ---- */

  function cellOf(tile) {
    return cells[tile.row * COLS + tile.col];
  }

  function stopRun() {
    if (run) cancelAnimationFrame(run.frame);
    run = null;
    ui.run.textContent = "Run";
    root.classList.remove("cg-running");
    cells.forEach((cell) => cell.classList.remove("cg-busy", "cg-starved", "cg-bottleneck"));
    if (dots) dots.getContext("2d").clearRect(0, 0, dots.width, dots.height);
  }

  function startRun() {
    if (run) return finishRun();
    stopRun();
    ui.result.hidden = true;
    root.querySelectorAll(".cg-load, .cg-tile .sr-only").forEach((el) => el.remove());
    picked = null;
    refreshSelection();
    if (!sim.ok) return say(sim.reason, "bad");
    ui.board.parentElement.scrollIntoView({ block: "nearest", behavior: reduceMotion.matches ? "auto" : "smooth" });
    if (reduceMotion.matches) return finishRun();

    const ratio = window.devicePixelRatio || 1;
    dots.width = ui.board.clientWidth * ratio;
    dots.height = ui.board.clientHeight * ratio;
    const stepTime = Math.max(70, Math.min(160, 2600 / sim.cycles));
    run = { began: performance.now(), step: -1, frame: 0, stepTime, ratio, zeros: 0 };
    ui.run.textContent = "Skip";
    root.classList.add("cg-running");
    say("Running…");
    run.frame = requestAnimationFrame(animate);
  }

  function animate(now) {
    if (!run) return;
    const { stepTime } = run;
    const elapsed = Math.max(0, now - run.began);
    const step = Math.floor(elapsed / stepTime);
    while (run && run.step < step && run.step < sim.cycles - 1) showStep(++run.step);

    const flight = Math.max(260, stepTime * 1.6);
    const ctx = dots.getContext("2d");
    ctx.setTransform(run.ratio, 0, 0, run.ratio, 0, 0);
    ctx.clearRect(0, 0, dots.width, dots.height);
    const first = Math.max(0, Math.floor((elapsed - flight) / stepTime));
    for (let s = first; s <= Math.min(step, sim.cycles - 1); s++) {
      const progress = (elapsed - s * stepTime) / flight;
      if (progress < 0 || progress > 1) continue;
      sim.trace[s].issues.forEach((i) => drawDot(ctx, sim.banks[i.b], sim.units[i.u], progress, i.hit ? "value" : "zero"));
      sim.trace[s].events.forEach((e) => drawDot(ctx, sim.filters[e.f], sim.banks[e.b], progress, "spike"));
    }
    if (elapsed > sim.cycles * stepTime + flight) finishRun();
    else run.frame = requestAnimationFrame(animate);
  }

  function drawDot(ctx, from, to, progress, kind) {
    const a = center(from);
    const b = center(to);
    const across = Math.abs(b.x - a.x);
    const down = Math.abs(b.y - a.y);
    const travelled = progress * (across + down);
    const x = travelled < across ? a.x + Math.sign(b.x - a.x) * travelled : b.x;
    const y = travelled < across ? a.y : a.y + Math.sign(b.y - a.y) * (travelled - across);
    ctx.beginPath();
    ctx.arc(x, y, kind === "spike" ? 4 : 6, 0, Math.PI * 2);
    if (kind === "zero") {
      ctx.fillStyle = "#14202b";
      ctx.strokeStyle = "#aab6c0";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = kind === "spike" ? "#e4d8ff" : "#fff6d6";
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 10 * run.ratio;
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#14202b";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }

  function showStep(index) {
    const step = sim.trace[index];
    const busy = new Set(step.issues.map((i) => i.u));
    sim.units.forEach((unit, u) => {
      cellOf(unit).classList.toggle("cg-busy", busy.has(u));
      cellOf(unit).classList.toggle("cg-starved", !busy.has(u));
    });
    run.zeros += step.issues.filter((i) => !i.hit).length;
    setMeter("cycles", index + 1);
    if (level().spikes && run.zeros) say("Wasted reads so far: " + run.zeros);
  }

  function showLoad(list, counts) {
    list.forEach((tile, i) => {
      const cell = cellOf(tile);
      if (!cell) return;
      const percent = Math.round((counts[i] / sim.cycles) * 100);
      cell.querySelector(".cg-tile").append(make("span", "sr-only", " busy "), make("span", "cg-load", percent + "%"));
      cell.classList.toggle("cg-starved", percent < 50 && TYPES[tile.type].role === "unit");
    });
  }

  function finishRun() {
    stopRun();
    showLoad(sim.units, sim.unitBusy);
    showLoad(sim.banks, sim.bankBusy);
    showLoad(sim.filters, sim.filterBusy);
    setMeter("cycles", sim.cycles);
    setMeter("energy", sim.energy);
    const earned = score(level(), sim);
    if (earned.cycles) showWin(earned);
    else {
      const limit = bottleneck(level(), sim);
      const slow = { unit: sim.units, bank: sim.banks }[limit] || [];
      slow.forEach((tile) => cellOf(tile) && cellOf(tile).classList.add("cg-bottleneck"));
      say(explain(limit), "bad");
    }
  }

  const plural = (count, word) => count + " " + word + (count === 1 ? "" : "s");

  function explain(limit) {
    const idle = sim.unitBusy.filter((count) => count < sim.cycles / 2).length;
    const start = sim.cycles + " cycles, and the goal is " + level().target.cycles + ". ";
    if (limit === "input")
      return start + sim.wasted + " of " + level().items + " inputs were silent, but the chip still read memory for every one. Can you skip them?";
    if (limit === "bank")
      return start + (idle ? plural(idle, "compute unit") + " spent most of the time waiting. " : "") + "The memory cannot deliver data fast enough.";
    if (limit === "unit") return start + "The memory has data ready, but there are too few units to use it.";
    return start + "Everything is busy, so this design needs more of both memory and compute.";
  }

  function hint(earned) {
    if (!earned.energy && sim.units.some((t) => t.type === "m") && level().types.includes("a"))
      return "For the energy star: a spike is just a 1, so there is nothing to multiply. Which block could do the job for less energy?";
    if (!earned.energy) return "For the energy star: long wires burn energy. Move compute closer to memory.";
    if (!earned.area) return "For the area star: can you reach the goal with fewer blocks?";
    return "Three stars. Fast, efficient and small.";
  }

  function showWin(earned) {
    const count = Object.values(earned).filter(Boolean).length;
    if (count > ((saved[levelId] && saved[levelId].stars) || 0)) save({ stars: count });
    buildLevels();
    say("Goal reached in " + sim.cycles + " cycles with " + plural(count, "star") + ".", "good");
    ui.resultTitle.textContent = level().winTitle;
    ui.resultStars.textContent = starText(count);
    ui.resultStars.setAttribute("aria-label", count + " of 3 stars");
    ui.resultText.textContent = level().winText;
    ui.resultHint.textContent = hint(earned);

    const rows = [["Your design", sim]];
    rows.push(["Starting design", simulate(level(), parseLayout(level().start))]);
    if (level().dense) rows.push(["No filter, more units", simulate(level(), parseLayout(level().dense))]);
    rows.push(["Reference design", simulate(level(), parseLayout(level().reference))]);
    ui.resultRows.replaceChildren(
      ...rows.map(([name, r]) => {
        const row = make("tr");
        const head = make("th", "", name);
        head.scope = "row";
        row.append(head, make("td", "", r.cycles), make("td", "", r.energy), make("td", "", r.area));
        return row;
      })
    );
    const last = levelId === LEVELS.length - 1;
    ui.research.hidden = !last;
    ui.next.hidden = last;
    ui.share.textContent = "Copy link to this design";
    ui.result.hidden = false;
    ui.result.scrollIntoView({ block: "nearest", behavior: reduceMotion.matches ? "auto" : "smooth" });
  }

  /* ---- Buttons and start-up ---- */

  ui.run.addEventListener("click", startRun);
  ui.remove.addEventListener("click", () => picked && picked.from === "board" && remove(picked.tile));
  ui.undo.addEventListener("click", () => {
    if (!history.length) return;
    stopRun();
    tiles = parseLayout(history.pop());
    picked = null;
    ui.result.hidden = true;
    save({ design: formatLayout(tiles) });
    refresh();
    say("Last change undone.");
  });
  ui.reset.addEventListener("click", () => {
    picked = null;
    const start = parseLayout(level().start);
    if (change((next) => next.splice(0, next.length, ...start))) say("Back to the starting design. Press Undo to get yours back.");
    refreshSelection();
  });
  ui.next.addEventListener("click", () => {
    openLevel(levelId + 1);
    ui.levels.children[levelId].focus({ preventScroll: true });
    root.scrollIntoView({ block: "start", behavior: reduceMotion.matches ? "auto" : "smooth" });
  });
  ui.share.addEventListener("click", () => {
    const link = location.origin + location.pathname + "#" + (levelId + 1) + "." + formatLayout(tiles);
    const manual = () => {
      window.history.replaceState(null, "", link);
      ui.share.textContent = "Link is in the address bar";
    };
    if (navigator.clipboard) navigator.clipboard.writeText(link).then(() => (ui.share.textContent = "Link copied"), manual);
    else manual();
  });

  let resizeFrame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(resizeFrame);
    resizeFrame = requestAnimationFrame(() => {
      if (run) finishRun();
      drawWires();
    });
  }).observe(ui.board);

  function openFromLink() {
    const match = location.hash.match(/^#([1-9])(?:\.([a-z0-9]+))?$/);
    if (!match || !LEVELS[match[1] - 1]) return false;
    openLevel(match[1] - 1, match[2]);
    if (match[2]) say("This design came from a shared link. Press Run, then try to beat it.");
    return true;
  }

  window.addEventListener("hashchange", openFromLink);
  root.hidden = false;
  if (!openFromLink()) {
    const unsolved = LEVELS.findIndex((item, id) => !(saved[id] && saved[id].stars));
    openLevel(unsolved < 0 ? LEVELS.length - 1 : unsolved);
  }
})();
