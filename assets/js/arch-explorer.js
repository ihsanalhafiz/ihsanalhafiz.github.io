/*
 * Inside the Computer: an interactive tour of computer architectures.
 *
 * CHAPTERS holds the texts. SCENES holds one small animated model per chapter.
 * A scene is a function (stage, ui) that returns:
 *   tick     milliseconds per step (a number, or a function that returns one)
 *   reset()  draws the starting picture and returns the first narration line
 *   step()   advances one cycle and returns { text, done }
 */
(function () {
  "use strict";

  const ERAS = ["The basics", "One faster processor", "Many things at once", "Built for the job", "The frontier"];

  const CHAPTERS = [
    {
      id: "von-neumann",
      era: 0,
      name: "Von Neumann",
      year: "1945",
      idea: "The design behind almost every computer. The program and its data sit in the same memory, and the processor fetches one instruction at a time, does what it says, then fetches the next.",
      like: "A cook with one recipe book and one pantry in the same room, reached through one narrow door. The cook walks back for every line of the recipe and every ingredient.",
      today:
        "Nearly all laptops, phones and servers still follow this model from the programmer's point of view. It is named after John von Neumann, whose 1945 report described it.",
      catch: "Everything passes through one path. However fast the processor is, it waits for memory. This is called the von Neumann bottleneck.",
      try: "Change A and B, then press Step. Count how many trips it takes just to add two numbers.",
    },
    {
      id: "harvard",
      era: 0,
      name: "Harvard",
      year: "1944",
      idea: "Give the program and the data their own memories, each with its own path. The processor can then fetch the next instruction while it is still moving data for the current one.",
      like: "The same cook, but now the recipe stands on the counter. Reading the next line no longer blocks the pantry door.",
      today:
        "Small microcontrollers, such as the AVR chip on the classic Arduino Uno, and signal processors. Most modern processors mix both ideas: separate instruction and data caches in front of one shared memory.",
      catch: "Two memories need more wiring. Space left over in one cannot simply be used by the other.",
      try: "Run it with one shared path, then with two separate ones, and compare the cycle counts.",
    },
    {
      id: "pipeline",
      era: 1,
      name: "Pipelining",
      year: "1961",
      idea: "Split the work of an instruction into small stages, and start the next instruction as soon as the first stage is free. Each instruction takes just as long, but one finishes every cycle.",
      like: "Doing laundry. You do not wait for the first load to be washed, dried and folded before you start washing the second.",
      today:
        "Every modern processor. The IBM 7030 Stretch used overlapping instructions in 1961, and the five stages shown here became the textbook design in the 1980s.",
      catch:
        "If an instruction needs a result that is not ready, or the processor guesses wrong about what comes next, stages sit empty until the pipeline catches up.",
      try: "Switch pipelining off and on. Watch the staircase in the chart turn into a tight diagonal.",
    },
    {
      id: "cache",
      era: 1,
      name: "Cache memory",
      year: "1968",
      idea: "Main memory is large but slow. A cache is a tiny, fast memory next to the processor that keeps copies of what was used recently, because programs tend to use the same things again.",
      like: "Keeping the books you are using on your desk instead of returning each one to the library.",
      today:
        "Every phone and laptop has several levels of cache. The IBM System/360 Model 85, announced in 1968, was the first commercial computer with one.",
      catch: "It only helps if data is reused. A program that jumps around in memory misses the cache and pays the full waiting time.",
      try: "Tap the letters in main memory yourself. Can you keep the average time low? Then try to ruin it.",
    },
    {
      id: "out-of-order",
      era: 1,
      name: "Superscalar, out of order",
      year: "1967",
      idea: "Start several instructions in the same cycle. When one is stuck waiting, look ahead for others that are ready and run those first. The final result is the same as if they had run in order.",
      like: "A kitchen with several cooks. While the water heats up, someone already chops the vegetables for a later step.",
      today:
        "The main cores in laptops, servers and phones. The key idea, Tomasulo's algorithm, was published in 1967 for the IBM System/360 Model 91.",
      catch: "Finding instructions that can safely run early takes a lot of chip area and energy. Some must simply wait for each other.",
      try: "Use 2 units and switch between in order and out of order. Then try 4 units. Why does it stop getting faster?",
    },
    {
      id: "simd",
      era: 2,
      name: "Vector and SIMD",
      year: "1976",
      idea: "One instruction, many numbers. Instead of repeating the same addition for every pixel, the processor applies it to a whole row of values at once.",
      like: "A cookie cutter that stamps sixteen cookies with one press.",
      today:
        "Photo, video and AI code on almost every processor, through extensions such as AVX, Arm Neon and the RISC-V vector extension. The Cray-1 supercomputer made vectors famous in 1976.",
      catch: "All lanes must do the same thing. If every item needs a different decision, most of the benefit is gone.",
      try: "Brighten the picture with 1 lane, then with 16.",
    },
    {
      id: "multicore",
      era: 2,
      name: "Multicore",
      year: "2001",
      idea: "By the early 2000s, faster clocks made chips too hot. So designers put several complete processors on one chip and let them share the work.",
      like: "Painting a house with friends. The walls go faster with more people, but everyone still waits while one person mixes the paint.",
      today: "Practically every computer. The IBM POWER4 put two cores on one chip in 2001, and some server chips now have more than a hundred.",
      catch: "The part of a job that cannot be split sets a limit. This is Amdahl's law: if 10% cannot be split, you never get past 10 times faster.",
      try: "Set 90% of the work to be shared and go from 1 to 16 cores. Do you get 16 times the speed?",
    },
    {
      id: "gpu",
      era: 2,
      name: "GPU",
      year: "1999",
      idea: "A processor with a few powerful cores is good at varied work. A GPU uses the same space for thousands of simple ones that do the same job on different data, such as coloring every pixel.",
      like: "One sports car against a train. The car delivers a single passenger sooner, but the train moves a whole town.",
      today:
        "Games, scientific computing and most AI training. NVIDIA introduced the term GPU for its GeForce 256 in 1999, and opened its GPUs to general programs with CUDA in 2006.",
      catch:
        "Work has to be sent to the GPU first, and it must split into many similar pieces. For small jobs the ordinary processor is done sooner.",
      try: "Paint the small picture, then the large one. Which processor wins each time?",
    },
    {
      id: "fpga",
      era: 3,
      name: "FPGA",
      year: "1985",
      idea: "A chip you can rewire after it is made. It is filled with small lookup tables. Each table stores the answer for every possible input, so changing the stored answers changes the circuit.",
      like: "A box of building blocks instead of a finished toy. You can take today's machine apart and build another one tomorrow.",
      today:
        "Telecom equipment, space missions, medical devices and chip prototypes. The first commercial one, the Xilinx XC2064, arrived in 1985 with 64 logic blocks. Modern ones hold millions of cells.",
      catch: "Being flexible costs speed, area and energy compared with a chip made for one purpose, and designing for it takes skill.",
      try: "Tap the stored answers in the table to invent your own logic gate. There are 16 possible ones.",
    },
    {
      id: "systolic",
      era: 3,
      name: "Systolic array",
      year: "1978",
      idea: "A grid of simple multiply-and-add units that pass numbers to their neighbors in rhythm, like a heartbeat. Each number is read from memory once and then reused all the way across the grid.",
      like: "A bucket brigade. Nobody runs back to the well, because each person just hands the bucket to the next.",
      today:
        "AI accelerators, because neural networks are mostly matrix multiplication. Google's first TPU, in use since 2015, had a grid of 256 by 256 units. The eighth TPU generation was announced in April 2026.",
      catch: "It is excellent at matrix math and little else. If the numbers do not fill the grid, units sit idle.",
      try: "Step through slowly and follow one number. How many units does it visit?",
      source: [
        "Google's eighth-generation TPUs",
        "https://www.techpowerup.com/348433/google-introduces-its-eighth-generation-of-custom-tensor-processor-unit",
      ],
    },
    {
      id: "system-on-chip",
      era: 3,
      name: "System on a chip",
      year: "2010s",
      idea: "No single design is best at everything, so modern chips combine many. Each job goes to the block that does it with the least energy, and the other blocks sleep.",
      like: "A hospital. You do not send every patient to the same doctor. Each specialist is called when needed.",
      today: "Your phone, and many recent laptops. Dedicated AI units became common in phones from 2017.",
      catch: "More kinds of blocks mean more kinds of software. A specialist that nobody writes programs for is wasted space.",
      try: "Pick different activities and see which parts of the chip wake up.",
    },
    {
      id: "chiplets",
      era: 4,
      name: "Chiplets and 3D stacking",
      year: "2017 to now",
      idea: "Large chips are hard to make, because one speck of dust can ruin the whole piece. So designers make several small chips and connect them closely, side by side or stacked on top of each other.",
      like: "Tiling a floor. If one tile cracks you replace that tile, not the whole floor.",
      today:
        "AMD has built server processors this way since 2017. AI accelerators surround their compute chips with stacks of memory, and the newest stacks, HBM4, go up to 16 layers.",
      catch: "Crossing from one chiplet to another costs time and energy. Stacked chips are also harder to cool.",
      try: "Make a wafer of huge chips, then one of small chiplets. Compare how much you can use.",
      source: ["SK hynix on stacking memory, Hot Chips 2026", "https://www.servethehome.com/sk-hynix-hbm-packaging-at-hot-chips-2026/"],
    },
    {
      id: "in-memory",
      era: 4,
      name: "Processing in memory",
      year: "2020s",
      idea: "In many programs, moving data takes more energy than computing with it. So put small compute units inside the memory and send only the answers to the processor.",
      like: "Asking each shop to add up its own sales and send you the total, instead of mailing you every receipt.",
      today: "Still early. Samsung presented phone and laptop memory with built-in compute, LPDDR5X-PIM, at the Hot Chips conference in August 2026.",
      catch:
        "Memory chips are made differently from processors, so their compute units must stay simple. Software also has to be rewritten to use them.",
      try: "Do the same sum in both places and compare how many numbers travel.",
      source: ["Samsung's LPDDR5X-PIM at Hot Chips 2026", "https://www.servethehome.com/samsung-lpddr5x-pim-at-hot-chips-2026/"],
    },
    {
      id: "neuromorphic",
      era: 4,
      name: "Neuromorphic",
      year: "2010s to now",
      idea: "Chips built like networks of brain cells. Memory and compute sit together in each neuron, and there is no shared rhythm. A neuron works only when a small pulse, called a spike, arrives.",
      like: "A quiet room where people speak only when they have something to say, instead of everyone reporting every second.",
      today:
        "Research systems such as Intel's Hala Point, which holds up to 1.15 billion artificial neurons, and SpiNNaker 2. FPGAs are used to explore new designs.",
      catch: "Ordinary software does not run on it, and finding the best ways to train these networks is still an open question.",
      try: "Tap the input neurons on the left. One spike is not enough. How do you make an output neuron fire?",
      source: [
        "Intel on Hala Point",
        "https://newsroom.intel.com/artificial-intelligence/intel-builds-worlds-largest-neuromorphic-system-to-enable-more-sustainable-ai",
      ],
    },
  ];

  /* ---------------------------------- Drawing ---------------------------------- */

  const SVG_NS = "http://www.w3.org/2000/svg";
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const range = (n) => Array.from({ length: n }, (x, i) => i);

  class Stage {
    constructor(svg) {
      this.svg = svg;
      this.pace = 600; // how long a movement takes, set by the player
    }

    clear() {
      this.svg.replaceChildren();
      this.tokens = {};
      // Moving pieces live in their own layer, so they are never hidden behind the drawing.
      this.base = null;
      this.base = this.add("g");
      this.moving = this.add("g", {}, undefined, this.svg);
    }

    add(tag, attributes, text, parent) {
      const el = document.createElementNS(SVG_NS, tag);
      Object.entries(attributes || {}).forEach(([key, value]) => el.setAttribute(key, value));
      if (text !== undefined) el.textContent = text;
      (parent || this.base || this.svg).appendChild(el);
      return el;
    }

    text(x, y, text, className, parent) {
      return this.add("text", { x, y, class: className || "ax-label" }, text, parent);
    }

    rect(x, y, width, height, className, parent) {
      return this.add("rect", { x, y, width, height, rx: Math.min(7, width / 5, height / 5), class: className }, undefined, parent);
    }

    line(x1, y1, x2, y2, className) {
      return this.add("line", { x1, y1, x2, y2, class: className || "ax-path" });
    }

    // A box with a centered label. Returns { group, shape, label }.
    box(x, y, width, height, className, label, parent) {
      const group = this.add("g", {}, undefined, parent);
      const shape = this.rect(x, y, width, height, className, group);
      const text = this.text(x + width / 2, y + height / 2, label, "ax-ink ax-middle", group);
      return { group, shape, label: text };
    }

    // A small moving piece of data. Give the points it passes through, for example [[10, 20], [90, 20]].
    move(id, points, options) {
      const settings = Object.assign({ className: "ax-token", size: 26 }, options);
      let token = this.tokens[id];
      if (!token) {
        const group = this.add("g", { class: "ax-moving" }, undefined, this.moving);
        const { size, wide } = settings;
        const width = wide || size;
        const shape = this.add(
          "rect",
          { x: -width / 2, y: -size / 2, width, height: size, rx: Math.min(7, size / 4), class: settings.className },
          undefined,
          group
        );
        const text = this.text(0, 0, settings.text === undefined ? "" : settings.text, "ax-ink ax-middle", group);
        token = this.tokens[id] = { group, shape, text, at: points[0] };
      }
      if (settings.text !== undefined) token.text.textContent = settings.text;
      token.shape.setAttribute("class", settings.className);
      const route = points.length > 1 ? points : [token.at, points[0]];
      const place = ([x, y]) => "translate(" + x + "px, " + y + "px)";
      const last = route[route.length - 1];
      token.group.style.transform = place(last);
      token.at = last;
      const moved = route.some((p) => p[0] !== last[0] || p[1] !== last[1]);
      if (moved && !reduceMotion.matches) {
        const lengths = route.map((p, i) => (i ? Math.hypot(p[0] - route[i - 1][0], p[1] - route[i - 1][1]) : 0));
        const total = lengths.reduce((a, b) => a + b, 0);
        let sum = 0;
        const frames = route.map((p, i) => ({ transform: place(p), offset: Math.min(1, (sum += lengths[i]) / total) }));
        token.group.animate(frames, { duration: this.pace, easing: "ease-in-out" });
      }
      return token;
    }

    remove(id) {
      if (!this.tokens[id]) return;
      this.tokens[id].group.remove();
      delete this.tokens[id];
    }

    // Make a drawing respond to mouse, touch and keyboard.
    clickable(group, label, action) {
      group.setAttribute("role", "button");
      group.setAttribute("tabindex", "0");
      group.setAttribute("aria-label", label);
      group.classList.add("ax-clickable");
      group.addEventListener("click", action);
      group.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        action();
      });
    }
  }

  /* ---------------------------------- Models ---------------------------------- */

  const SCENES = {};

  // 1. One shared path between processor and memory.
  SCENES["von-neumann"] = (stage, ui) => {
    let a = 2;
    let b = 3;
    let step, slots, rows;
    ui.choice(
      "Number A",
      [2, 5, 8].map((n) => [n, String(n)]),
      a,
      (value) => (a = value)
    );
    ui.choice(
      "Number B",
      [3, 4, 9].map((n) => [n, String(n)]),
      b,
      (value) => (b = value)
    );
    const rowY = (i) => 44 + i * 40 + (i > 2 ? 14 : 0);
    const steps = () => [
      ["fetch", 0, "Fetch: the processor asks memory for the first instruction."],
      ["read", 3, "Run it: load A. The number " + a + " travels over the same path.", a],
      ["fetch", 1, "Back to memory for the second instruction."],
      ["read", 4, "Run it: add B. The processor now holds " + a + " + " + b + " = " + (a + b) + ".", a + b],
      ["fetch", 2, "Back again for the third instruction."],
      ["write", 5, "Run it: store the result. Six trips over one path to add two numbers.", a + b],
    ];
    return {
      tick: 1700,
      reset() {
        step = 0;
        stage.line(150, 150, 310, 150, "ax-bus");
        stage.text(230, 124, "one shared path", "ax-label ax-middle");
        stage.rect(20, 50, 140, 200, "ax-cpu");
        stage.text(90, 76, "Processor", "ax-ink ax-middle ax-strong");
        slots = [
          [110, "instruction"],
          [180, "number"],
        ].map(([y, label]) => {
          stage.text(90, y - 6, label, "ax-ink ax-middle");
          stage.rect(34, y + 8, 112, 32, "ax-slot");
          return stage.text(90, y + 24, "", "ax-label ax-middle");
        });
        stage.rect(310, 6, 160, 288, "ax-mem");
        stage.text(390, 18, "Memory", "ax-ink ax-middle ax-strong");
        rows = ["load A", "add B", "store C", "A = " + a, "B = " + b, "C = ?"].map((text, i) => {
          stage.rect(322, rowY(i) - 16, 136, 32, "ax-slot");
          return stage.text(390, rowY(i), text, "ax-label ax-middle");
        });
        ui.stats([["Trips over the path", 0]]);
        return "The program and its data share one memory.";
      },
      step() {
        const [kind, row, text, value] = steps()[step++];
        const memory = [390, rowY(row)];
        const cpu = [90, kind === "fetch" ? 134 : 204];
        const path = [
          [310, 150],
          [160, 150],
        ];
        stage.remove("t");
        if (kind === "write") {
          stage.move("t", [cpu, path[1], path[0], memory], { text: value, size: 30 });
          rows[5].textContent = "C = " + value;
        } else {
          const label = kind === "fetch" ? rows[row].textContent : String(row === 3 ? a : b);
          stage.move("t", [memory, path[0], path[1], cpu], {
            text: label,
            size: 30,
            wide: kind === "fetch" ? 78 : 30,
            className: kind === "fetch" ? "ax-alt" : "ax-token",
          });
          if (kind === "fetch") slots[0].textContent = rows[row].textContent;
          else slots[1].textContent = value;
        }
        ui.stats([["Trips over the path", step]]);
        return { text, done: step === 6 };
      },
    };
  };

  // 2. The same program with one path or two.
  SCENES.harvard = (stage, ui) => {
    let split = false;
    let cycle, squares;
    ui.choice(
      "Memory",
      [
        [false, "One shared"],
        [true, "Two separate"],
      ],
      split,
      (value) => (split = value)
    );
    // Each entry is one cycle: [instruction number or null, data name or null].
    const plan = () =>
      split
        ? [
            [1, null],
            [2, "A"],
            [3, "B"],
            [null, "C"],
          ]
        : [
            [1, null],
            [null, "A"],
            [2, null],
            [null, "B"],
            [3, null],
            [null, "C"],
          ];
    return {
      tick: 1300,
      reset() {
        cycle = 0;
        stage.rect(185, 30, 110, 100, "ax-cpu");
        stage.text(240, 50, "Processor", "ax-ink ax-middle ax-strong");
        if (split) {
          stage.line(120, 80, 185, 80, "ax-bus");
          stage.line(295, 80, 360, 80, "ax-bus");
          stage.box(10, 30, 110, 100, "ax-alt", "Program");
          stage.box(360, 30, 110, 100, "ax-mem", "Data");
        } else {
          stage.line(295, 80, 360, 80, "ax-bus");
          stage.box(360, 30, 110, 50, "ax-alt", "Program");
          stage.box(360, 80, 110, 50, "ax-mem", "Data");
        }
        squares = ["program", "data"].map((label, r) => {
          stage.text(90, 206 + r * 46, label, "ax-label ax-end");
          return range(6).map((c) => {
            stage.rect(104 + c * 60, 188 + r * 46, 52, 36, "ax-slot");
            return [104 + c * 60, 188 + r * 46];
          });
        });
        stage.text(104, 172, "cycle by cycle", "ax-label");
        ui.stats([["Cycles", 0]]);
        return split ? "Two memories, two paths." : "One memory, one path. Only one thing can move at a time.";
      },
      step() {
        const [instruction, data] = plan()[cycle];
        const lane = split ? [120, 185] : [360, 295];
        ["p", "d"].forEach((id) => stage.remove(id));
        if (instruction) {
          stage.move(
            "p",
            [
              [split ? 65 : 415, split ? 80 : 55],
              [lane[0], 80],
              [lane[1] + (split ? 20 : -20), 80],
            ],
            { text: instruction, className: "ax-alt" }
          );
          stage.box(...squares[0][cycle], 52, 36, "ax-alt", String(instruction));
        }
        if (data) {
          const route = [
            [415, split ? 80 : 105],
            [360, 80],
            [275, 80],
          ];
          stage.move("d", data === "C" ? route.reverse() : route, { text: data });
          stage.box(...squares[1][cycle], 52, 36, "ax-mem", data);
        }
        cycle++;
        ui.stats([["Cycles", cycle]]);
        const done = cycle === plan().length;
        let text =
          instruction && data
            ? "Instruction " + instruction + " arrives while " + data + " is moving."
            : instruction
              ? "Fetch instruction " + instruction + "."
              : (data === "C" ? "Store " : "Load ") + data + ".";
        if (done)
          text = split ? "Done in 4 cycles, because fetching and moving data overlap." : "Done in 6 cycles. Instructions and data took turns.";
        return { text, done };
      },
    };
  };

  // 3. Five stages, with or without overlap.
  SCENES.pipeline = (stage, ui) => {
    const NAMES = ["Fetch", "Decode", "Execute", "Memory", "Write"];
    const FILL = ["ax-cpu", "ax-mem", "ax-alt", "ax-spike", "ax-token", "ax-cpu"];
    let on = true;
    let cycle;
    ui.choice(
      "Pipelining",
      [
        [false, "Off"],
        [true, "On"],
      ],
      on,
      (value) => (on = value)
    );
    const total = () => (on ? 10 : 30);
    return {
      tick: () => (on ? 1000 : 380),
      reset() {
        cycle = 0;
        NAMES.forEach((name, i) => {
          stage.rect(10 + i * 94, 10, 84, 74, "ax-slot");
          stage.text(52 + i * 94, 26, name, "ax-label ax-middle");
        });
        range(6).forEach((i) => stage.text(14, 122 + i * 30, "instr. " + (i + 1), "ax-label"));
        ui.stats([
          ["Cycles", 0],
          ["Instructions done", "0 of 6"],
        ]);
        return on ? "A new instruction starts every cycle." : "Each instruction must finish before the next one starts.";
      },
      step() {
        const width = 390 / total();
        range(6).forEach((i) => {
          const at = on ? cycle - i : cycle - i * 5;
          if (at === 5) stage.remove("i" + i);
          if (at < 0 || at > 4) return;
          stage.move(
            "i" + i,
            at
              ? [[52 + at * 94, 58]]
              : [
                  [-30, 58],
                  [52, 58],
                ],
            { text: i + 1, size: 32, className: FILL[i] }
          );
          stage.rect(82 + cycle * width, 110 + i * 30, width - 1.5, 24, FILL[i]);
        });
        cycle++;
        const finished = on ? Math.max(0, cycle - 4) : Math.floor(cycle / 5);
        ui.stats([
          ["Cycles", cycle],
          ["Instructions done", finished + " of 6"],
        ]);
        const done = cycle === total();
        if (done)
          return {
            text: on
              ? "Six instructions in 10 cycles. Without pipelining it takes 30."
              : "Six instructions in 30 cycles. Most stages were idle most of the time.",
            done,
          };
        return {
          text: on
            ? cycle < 5
              ? "The pipeline is filling up."
              : "Every cycle, one instruction finishes."
            : "One stage works, and the other four wait.",
        };
      },
    };
  };

  // 4. A four-line cache with least-recently-used replacement.
  SCENES.cache = (stage, ui) => {
    const NAMES = "ABCDEFGHIJKLMNOP".split("");
    const PATTERNS = { reuse: "ABACABBDABCA", jump: "AFKPBGLCHMDI" };
    let pattern = "reuse";
    let next, cache, hits, misses, slots;
    ui.choice(
      "Program",
      [
        ["reuse", "Reuses data"],
        ["jump", "Jumps around"],
      ],
      pattern,
      (value) => (pattern = value)
    );
    const cell = (name) => {
      const i = NAMES.indexOf(name);
      return [328 + (i % 4) * 35 + 15, 74 + Math.floor(i / 4) * 50 + 21];
    };
    const slot = (i) => [217, 80 + i * 50 + 16];
    const show = () => slots.forEach((s, i) => (s.textContent = cache[i] ? cache[i].name : ""));
    function access(name) {
      stage.remove("t");
      let line = cache.findIndex((c) => c && c.name === name);
      const hit = line >= 0;
      if (hit) {
        hits++;
        stage.move("t", [slot(line), [130, slot(line)[1]], [65, 180]], { text: name });
      } else {
        misses++;
        line = cache.findIndex((c) => !c);
        if (line < 0) line = cache.reduce((oldest, c, i) => (c.used < cache[oldest].used ? i : oldest), 0);
        stage.move("t", [cell(name), slot(line), [65, 180]], { text: name, className: "ax-warn" });
      }
      const old = !hit && cache[line] ? cache[line].name : "";
      cache[line] = { name, used: hits + misses };
      show();
      ui.stats([
        ["Hits", hits],
        ["Misses", misses],
        ["Average wait", Math.round((hits * 4 + misses * 200) / (hits + misses)) + " cycles"],
      ]);
      return hit
        ? name + " is in the cache. About 4 cycles."
        : name +
            " is not in the cache. About 200 cycles to get it from memory." +
            (old ? " It replaces " + old + ", unused for the longest time." : "");
    }
    return {
      tick: 1300,
      reset() {
        next = hits = misses = 0;
        cache = [null, null, null, null];
        stage.line(110, 180, 320, 180, "ax-bus");
        stage.rect(15, 110, 100, 140, "ax-cpu");
        stage.text(65, 134, "Processor", "ax-ink ax-middle ax-strong");
        stage.rect(165, 40, 104, 246, "ax-panel");
        stage.text(217, 58, "Cache", "ax-label ax-middle ax-strong");
        slots = range(4).map((i) => {
          stage.rect(177, slot(i)[1] - 20, 80, 40, "ax-alt");
          return stage.text(slot(i)[0], slot(i)[1], "", "ax-ink ax-middle ax-strong");
        });
        stage.rect(320, 40, 152, 246, "ax-panel");
        stage.text(396, 58, "Main memory", "ax-label ax-middle ax-strong");
        NAMES.forEach((name) => {
          const [x, y] = cell(name);
          const { group } = stage.box(x - 15, y - 21, 31, 42, "ax-mem", name);
          stage.clickable(group, "Read " + name + " from memory", () => {
            ui.pause();
            ui.say(access(name));
          });
        });
        ui.stats([
          ["Hits", 0],
          ["Misses", 0],
          ["Average wait", "–"],
        ]);
        return "The cache starts empty.";
      },
      step() {
        const text = access(PATTERNS[pattern][next++]);
        return { text, done: next === PATTERNS[pattern].length };
      },
    };
  };

  // 5. Eight instructions with dependencies on 1, 2 or 4 units.
  SCENES["out-of-order"] = (stage, ui) => {
    const PROGRAM = [
      { text: "load x", time: 4, needs: [] },
      { text: "y = x + 1", time: 1, needs: [0] },
      { text: "a = b + c", time: 1, needs: [] },
      { text: "d = a × 2", time: 1, needs: [2] },
      { text: "e = f + g", time: 1, needs: [] },
      { text: "h = e + 1", time: 1, needs: [4] },
      { text: "z = y + d", time: 1, needs: [1, 3] },
      { text: "i = j + k", time: 1, needs: [] },
    ];
    let units = 2;
    let ahead = false;
    let cycle, state, busy, doneCount;
    ui.choice(
      "Compute units",
      [1, 2, 4].map((n) => [n, String(n)]),
      units,
      (value) => (units = value)
    );
    ui.choice(
      "Start instructions",
      [
        [false, "In order"],
        [true, "Out of order"],
      ],
      ahead,
      (value) => (ahead = value)
    );
    const rowY = (i) => 46 + i * 32;
    const unitY = (u) => 166 + (u - (units - 1) / 2) * 62;
    const look = (i) => ({ text: PROGRAM[i].text, size: 26, wide: 104, className: PROGRAM[i].time > 1 ? "ax-warn" : "ax-token" });
    return {
      tick: 1400,
      reset() {
        cycle = doneCount = 0;
        state = PROGRAM.map(() => "waiting");
        busy = range(units).map(() => null);
        stage.text(70, 16, "Waiting", "ax-label ax-middle ax-strong");
        stage.text(240, 16, "Compute units", "ax-label ax-middle ax-strong");
        stage.text(410, 16, "Done", "ax-label ax-middle ax-strong");
        range(units).forEach((u) => stage.rect(176, unitY(u) - 24, 128, 48, "ax-cpu"));
        PROGRAM.forEach((p, i) => {
          stage.rect(14, rowY(i) - 14, 112, 28, "ax-slot");
          stage.rect(354, rowY(i) - 14, 112, 28, "ax-slot");
          stage.move("i" + i, [[70, rowY(i)]], look(i));
        });
        ui.stats([
          ["Cycles", 0],
          ["Finished", "0 of 8"],
        ]);
        return "Eight instructions. The red one loads from slow memory and takes 4 cycles.";
      },
      step() {
        // First finish what is done, then start whatever is allowed to start.
        busy.forEach((job, u) => {
          if (!job || cycle < job.end) return;
          state[job.i] = "done";
          stage.move("i" + job.i, [[410, rowY(doneCount++)]], look(job.i));
          busy[u] = null;
        });
        const started = [];
        let stuck = -1;
        for (let i = 0; i < PROGRAM.length; i++) {
          if (state[i] !== "waiting") continue;
          const u = busy.indexOf(null);
          if (u < 0) break;
          if (PROGRAM[i].needs.every((n) => state[n] === "done")) {
            busy[u] = { i, end: cycle + PROGRAM[i].time };
            state[i] = "running";
            started.push(PROGRAM[i].text);
            stage.move("i" + i, [[240, unitY(u)]], look(i));
          } else {
            if (stuck < 0) stuck = i;
            if (!ahead) break;
          }
        }
        const done = doneCount === PROGRAM.length;
        if (!done) cycle++;
        ui.stats([
          ["Cycles", cycle],
          ["Finished", doneCount + " of 8"],
        ]);
        if (done) return { text: "All done in " + cycle + " cycles.", done };
        let text = started.length ? "Start: " + started.join(", ") + "." : "Nothing can start.";
        if (stuck >= 0)
          text +=
            " “" + PROGRAM[stuck].text + "” waits for an earlier result" + (ahead ? ", so look past it." : ", and everything behind it waits too.");
        return { text };
      },
    };
  };

  // 6. Brighten an 8 by 8 picture, several pixels per instruction.
  SCENES.simd = (stage, ui) => {
    const HEART = ["01100110", "11111111", "11111111", "11111111", "01111110", "00111100", "00011000", "00000000"].join("");
    let lanes = 4;
    let next, output;
    ui.choice(
      "Lanes",
      [1, 4, 8, 16].map((n) => [n, String(n)]),
      lanes,
      (value) => (lanes = value)
    );
    const spot = (left, i) => [left + (i % 8) * 17 + 8, 90 + Math.floor(i / 8) * 17 + 8];
    const laneY = (l) => 158 + (l - (lanes - 1) / 2) * 17;
    const shade = (i, bright) => (HEART[i] === "1" ? (bright ? "ax-heart-bright" : "ax-heart") : bright ? "ax-sky-bright" : "ax-sky");
    return {
      tick: () => ({ 1: 110, 4: 420, 8: 750, 16: 1200 })[lanes],
      reset() {
        next = 0;
        stage.text(78, 72, "dark picture", "ax-label ax-middle");
        stage.text(402, 72, "bright picture", "ax-label ax-middle");
        stage.text(240, 13, "add 50 to each", "ax-label ax-middle");
        range(64).forEach((i) => stage.rect(spot(10, i)[0] - 8, spot(10, i)[1] - 8, 16, 16, shade(i, false)));
        output = range(64).map((i) => stage.rect(spot(334, i)[0] - 8, spot(334, i)[1] - 8, 16, 16, "ax-slot"));
        range(lanes).forEach((l) => stage.box(215, laneY(l) - 8, 50, 16, "ax-cpu", "+50").label.classList.add("ax-small"));
        ui.stats([
          ["Instructions", 0],
          ["Pixels done", "0 of 64"],
        ]);
        return lanes === 1 ? "One lane: every pixel needs its own instruction." : lanes + " lanes: one instruction handles " + lanes + " pixels.";
      },
      step() {
        range(lanes).forEach((l) => {
          const i = next + l;
          stage.remove("p" + l);
          stage.move("p" + l, [spot(10, i), [215, laneY(l)], [265, laneY(l)], spot(334, i)], { size: 14, className: shade(i, true) });
          output[i].setAttribute("class", shade(i, true));
        });
        next += lanes;
        const done = next === 64;
        ui.stats([
          ["Instructions", next / lanes],
          ["Pixels done", next + " of 64"],
        ]);
        if (done) range(lanes).forEach((l) => stage.remove("p" + l));
        return { text: done ? "64 pixels with " + next / lanes + " instructions." : undefined, done };
      },
    };
  };

  // 7. Amdahl's law as a chart that fills up.
  SCENES.multicore = (stage, ui) => {
    const WORK = 40;
    const LEFT = 78;
    const WIDTH = 390;
    let cores = 4;
    let share = 90;
    let time, bars, clock;
    ui.choice(
      "Cores",
      [1, 2, 4, 8, 16].map((n) => [n, String(n)]),
      cores,
      (value) => (cores = value)
    );
    ui.choice(
      "Work that can be shared",
      [50, 90, 100].map((n) => [n, n + "%"]),
      share,
      (value) => (share = value)
    );
    const alone = () => (WORK * (100 - share)) / 100;
    const total = () => alone() + (WORK - alone()) / cores;
    const wide = (t) => (Math.max(0, t) / WORK) * WIDTH;
    return {
      tick: 180,
      reset() {
        time = 0;
        const height = Math.min(26, 224 / cores - 2);
        stage.text(LEFT - 8, 22, "1 core", "ax-label ax-end");
        stage.rect(LEFT, 10, WIDTH, 24, "ax-ghost");
        stage.line(LEFT, 46, LEFT + WIDTH, 46);
        bars = range(cores).map((c) => {
          const y = 60 + c * (height + 2);
          if (cores <= 8 || c % 5 === 0) stage.text(LEFT - 8, y + height / 2, "core " + (c + 1), "ax-label ax-end");
          return [stage.rect(LEFT, y, 0, height, "ax-warn"), stage.rect(LEFT + wide(alone()), y, 0, height, "ax-cpu")];
        });
        clock = stage.line(LEFT, 6, LEFT, 292, "ax-clock");
        ui.stats([
          ["Speedup", "–"],
          ["Perfect speedup", cores + "×"],
        ]);
        return share === 100 ? "All of this work can be shared." : "Red work can only run on one core. The other cores wait for it.";
      },
      step() {
        time = Math.min(total(), time + 1);
        const x = LEFT + wide(time);
        clock.setAttribute("x1", x);
        clock.setAttribute("x2", x);
        bars.forEach(([serial, shared], c) => {
          if (c === 0) serial.setAttribute("width", wide(Math.min(time, alone())));
          shared.setAttribute("width", wide(time - alone()));
        });
        const done = time >= total() - 0.0001;
        if (!done) return { text: time <= alone() ? "Only core 1 is working." : undefined };
        const speedup = WORK / total();
        ui.stats([
          ["Speedup", speedup.toFixed(1) + "×"],
          ["Perfect speedup", cores + "×"],
        ]);
        const lost = cores - speedup > 0.05;
        return {
          text:
            cores +
            (cores === 1 ? " core" : " cores") +
            " finished " +
            speedup.toFixed(1) +
            " times as fast as one." +
            (lost ? " The part that cannot be shared holds the others back." : ""),
          done,
        };
      },
    };
  };

  // 8. A few fast cores against many simple ones.
  SCENES.gpu = (stage, ui) => {
    const SETUP = 6;
    const SPEED = [4, 64];
    let side = 8;
    let cycle, pixels, finish, gpuNote;
    ui.choice(
      "Picture",
      [
        [4, "16 pixels"],
        [8, "64"],
        [16, "256"],
      ],
      side,
      (value) => (side = value)
    );
    // A small landscape: sun, sky, hills and grass.
    function paint(i) {
      const u = ((i % side) + 0.5) / side;
      const v = (Math.floor(i / side) + 0.5) / side;
      if (Math.hypot(u - 0.72, v - 0.25) < 0.16) return "ax-sun";
      if (v > 0.66 + 0.1 * Math.sin(u * 7)) return "ax-grass";
      return v > 0.5 + 0.12 * Math.cos(u * 5) ? "ax-hill" : "ax-sky-bright";
    }
    return {
      tick: () => (side === 4 ? 420 : side === 8 ? 260 : 130),
      reset() {
        cycle = 0;
        finish = [0, 0];
        const size = 192 / side;
        pixels = [
          ["Processor: 4 fast cores", 24],
          ["GPU: 64 simple cores", 264],
        ].map(([label, left]) => {
          stage.text(left + 96, 24, label, "ax-label ax-middle ax-strong");
          return range(side * side).map((i) => stage.rect(left + (i % side) * size, 48 + Math.floor(i / side) * size, size - 1, size - 1, "ax-slot"));
        });
        range(4).forEach((i) => stage.rect(24 + i * 49, 254, 45, 30, "ax-cpu"));
        range(64).forEach((i) => stage.rect(264 + (i % 16) * 12, 254 + Math.floor(i / 16) * 8, 10, 6, "ax-alt"));
        gpuNote = stage.text(360, 144, "", "ax-label ax-middle");
        ui.stats([
          ["Processor", "–"],
          ["GPU", "–"],
        ]);
        return "Both start at the same time. The work must first be sent to the GPU.";
      },
      step() {
        cycle++;
        const count = side * side;
        [cycle * SPEED[0], (cycle - SETUP) * SPEED[1]].forEach((painted, p) => {
          if (finish[p]) return;
          range(Math.min(count, Math.max(0, painted))).forEach((i) => pixels[p][i].setAttribute("class", paint(i)));
          if (painted >= count) finish[p] = cycle;
        });
        gpuNote.textContent = cycle < SETUP ? "sending work…" : "";
        ui.stats([
          ["Processor", finish[0] ? finish[0] + " cycles" : "working"],
          ["GPU", finish[1] ? finish[1] + " cycles" : cycle < SETUP ? "waiting" : "working"],
        ]);
        const done = Boolean(finish[0] && finish[1]);
        if (done)
          return {
            text:
              finish[0] < finish[1]
                ? "The processor wins. The job was too small to be worth sending."
                : "The GPU wins, " + (finish[0] / finish[1]).toFixed(1) + " times faster. Larger pictures widen the gap.",
            done,
          };
        return {};
      },
    };
  };

  // 9. A lookup table with two inputs and four stored answers.
  SCENES.fpga = (stage, ui) => {
    const KNOWN = {
      "0001": "AND",
      "0111": "OR",
      "0110": "XOR",
      1110: "NAND",
      1000: "NOR",
      1001: "XNOR (equal)",
      "0000": "always 0",
      1111: "always 1",
      "0011": "just A",
      "0101": "just B",
      1100: "NOT A",
      1010: "NOT B",
    };
    let bits = "0001".split("").map(Number);
    let inputs = [0, 0];
    let turn, parts;
    const select = ui.choice(
      "Load a circuit",
      [
        ["0001", "AND"],
        ["0111", "OR"],
        ["0110", "XOR"],
      ],
      "0001",
      (value) => (bits = value.split("").map(Number))
    );
    const index = () => inputs[0] * 2 + inputs[1];
    const rowY = (i) => 104 + i * 46;
    function show() {
      parts.inputs.forEach((p, i) => {
        p.label.textContent = "AB"[i] + " = " + inputs[i];
        p.group.setAttribute("aria-label", p.label.textContent + ". Press to flip.");
        p.shape.setAttribute("class", inputs[i] ? "ax-token" : "ax-off");
      });
      parts.bits.forEach((p, i) => {
        p.label.textContent = bits[i];
        p.shape.setAttribute("class", bits[i] ? "ax-token" : "ax-off");
        p.group.setAttribute("aria-label", "Stored answer for A = " + (i >> 1) + ", B = " + (i & 1) + ": " + bits[i] + ". Press to flip.");
      });
      parts.marker.setAttribute("y", rowY(index()) - 21);
      const out = bits[index()];
      parts.lamp.setAttribute("class", out ? "ax-lamp-on" : "ax-off");
      parts.out.textContent = out;
      const name = KNOWN[bits.join("")];
      ui.stats([["This circuit is", name || "your own invention"]]);
      return "A is " + inputs[0] + " and B is " + inputs[1] + ", so the table looks up its stored answer: " + out + ".";
    }
    return {
      tick: 1500,
      reset() {
        turn = 0;
        stage.line(110, 130, 150, 130, "ax-bus");
        stage.line(110, 210, 150, 210, "ax-bus");
        stage.line(340, 170, 390, 170, "ax-bus");
        stage.rect(150, 14, 194, 274, "ax-panel");
        stage.text(247, 34, "Lookup table", "ax-label ax-middle ax-strong");
        ["A", "B", "answer"].forEach((t, i) => stage.text([180, 220, 294][i], 64, t, "ax-label ax-middle"));
        parts = { marker: stage.rect(158, 0, 178, 42, "ax-marker") };
        parts.bits = range(4).map((i) => {
          stage.text(180, rowY(i), String(i >> 1), "ax-label ax-middle");
          stage.text(220, rowY(i), String(i & 1), "ax-label ax-middle");
          const bit = stage.box(264, rowY(i) - 16, 60, 32, "ax-off", "0");
          stage.clickable(bit.group, "", () => {
            ui.pause();
            bits[i] = 1 - bits[i];
            select(bits.join(""));
            ui.say(show());
          });
          return bit;
        });
        parts.inputs = range(2).map((i) => {
          const input = stage.box(20, 108 + i * 80, 90, 44, "ax-off", "");
          stage.clickable(input.group, "", () => {
            ui.pause();
            inputs[i] = 1 - inputs[i];
            ui.say(show());
          });
          return input;
        });
        parts.lamp = stage.add("circle", { cx: 425, cy: 170, r: 34, class: "ax-off" });
        parts.out = stage.text(425, 170, "", "ax-ink ax-middle ax-strong");
        stage.text(425, 222, "output", "ax-label ax-middle");
        inputs = [0, 0];
        show();
        return "Tap an input or a stored answer to flip it.";
      },
      step() {
        inputs = [turn >> 1, turn & 1];
        turn++;
        return { text: show(), done: turn === 4 };
      },
    };
  };

  // 10. Multiply two 3 by 3 matrices on a 3 by 3 grid.
  SCENES.systolic = (stage, ui) => {
    const N = 3;
    const all = range(N * N).map((i) => [Math.floor(i / N), i % N]);
    let A, B, time, sums, labels, cells;
    const random = () => range(N).map(() => range(N).map(() => 1 + Math.floor(Math.random() * 4)));
    A = [
      [1, 2, 3],
      [2, 1, 1],
      [3, 1, 2],
    ];
    B = [
      [2, 1, 1],
      [1, 3, 2],
      [1, 2, 1],
    ];
    ui.button("New numbers", () => {
      A = random();
      B = random();
      ui.restart();
    });
    const x = (j) => (j < 0 ? 158 + j * 32 : 208 + j * 90);
    const y = (i) => (i < 0 ? 74 + i * 27 : 120 + i * 66);
    // A moves right along its row, B moves down its column. Each starts one step later than its neighbor.
    function place() {
      all.forEach(([r, k]) => {
        const col = time - r - k;
        if (col > 2) stage.remove("a" + r + k);
        else stage.move("a" + r + k, [[x(col) - (col < 0 ? 0 : 18), y(r) - (col < 0 ? 0 : 13)]], { text: A[r][k], size: 23 });
        const row = time - r - k;
        if (row > 2) stage.remove("b" + r + k);
        else stage.move("b" + r + k, [[x(r) + (row < 0 ? 0 : 18), y(row) - (row < 0 ? 0 : 13)]], { text: B[k][r], size: 23, className: "ax-mem" });
      });
    }
    return {
      tick: 1500,
      reset() {
        time = -1;
        sums = all.map(() => 0);
        cells = [];
        labels = [];
        stage.text(14, 20, "B: from above", "ax-label");
        stage.text(14, 86, "A: from the left", "ax-label");
        all.forEach(([i, j]) => {
          cells.push(stage.rect(x(j) - 38, y(i) - 29, 76, 58, "ax-cpu"));
          labels.push(stage.text(x(j), y(i) + 16, "0", "ax-ink ax-middle ax-strong"));
        });
        place();
        ui.stats([
          ["Steps", 0],
          ["With one multiplier", N * N * N],
        ]);
        return "Each square multiplies the two numbers that meet in it and adds the result to its total.";
      },
      step() {
        time++;
        place();
        let active = 0;
        all.forEach(([i, j], c) => {
          const k = time - i - j;
          const busy = k >= 0 && k < N;
          cells[c].setAttribute("class", busy ? "ax-cpu" : "ax-cpu ax-idle");
          if (!busy) return;
          active++;
          sums[c] += A[i][k] * B[k][j];
          labels[c].textContent = sums[c];
        });
        const done = time === 3 * N - 3;
        ui.stats([
          ["Steps", time + 1],
          ["With one multiplier", N * N * N],
        ]);
        return {
          text: done ? "Finished: 27 multiplications in 7 steps. The grid now holds the answer." : active + " of 9 units are multiplying.",
          done,
        };
      },
    };
  };

  // 11. Which block of a phone chip does what.
  SCENES["system-on-chip"] = (stage, ui) => {
    const BLOCKS = {
      big: ["Fast cores", 12, 12, 146, 84],
      gpu: ["GPU", 166, 12, 190, 84],
      small: ["Small cores", 364, 12, 104, 84],
      npu: ["AI unit", 12, 204, 110, 84],
      camera: ["Camera", 130, 204, 104, 84],
      video: ["Video", 242, 204, 104, 84],
      audio: ["Audio", 354, 204, 114, 84],
    };
    const JOBS = {
      page: [
        ["big", "The fast cores wake up to read the page and work out its layout."],
        ["gpu", "The GPU draws the text and pictures on the screen."],
        ["small", "While you read, the small cores keep things running and the rest sleeps."],
      ],
      game: [
        ["big", "The fast cores work out the rules and what everyone in the game does."],
        ["gpu", "The GPU draws the scene, many times per second."],
        ["audio", "The audio block plays the sound on its own."],
      ],
      call: [
        ["camera", "The camera block cleans up the raw picture."],
        ["npu", "The AI unit finds your outline, so the background can be blurred."],
        ["video", "The video block compresses the picture before it is sent."],
        ["small", "The small cores handle the network connection."],
      ],
      music: [
        ["small", "A small core fetches the next part of the song, then goes back to sleep."],
        ["audio", "The audio block plays it. The screen and nearly all of the chip are off."],
      ],
    };
    let job = "call";
    let turn, parts;
    ui.choice(
      "You are…",
      [
        ["page", "Reading a web page"],
        ["game", "Playing a game"],
        ["call", "On a video call"],
        ["music", "Playing music, screen off"],
      ],
      job,
      (value) => (job = value)
    );
    const center = (id) => {
      const [, left, top, width, height] = BLOCKS[id];
      return [left + width / 2, top + height / 2];
    };
    return {
      tick: 2300,
      reset() {
        turn = 0;
        Object.keys(BLOCKS).forEach((id) => {
          const [x] = center(id);
          stage.line(x, center(id)[1], x, 150);
        });
        stage.box(12, 128, 456, 44, "ax-mem", "Shared memory");
        parts = {};
        Object.entries(BLOCKS).forEach(([id, [label, ...area]]) => (parts[id] = stage.box(...area, "ax-off", label)));
        ui.stats([["Blocks used", "0 of 7"]]);
        return "Everything is asleep.";
      },
      step() {
        const steps = JOBS[job];
        const [id, text] = steps[turn];
        steps.slice(0, turn).forEach(([old]) => parts[old].shape.setAttribute("class", "ax-cpu ax-idle"));
        parts[id].shape.setAttribute("class", "ax-cpu ax-glow");
        const [x, y] = center(id);
        const from = turn ? center(steps[turn - 1][0])[0] : 240;
        stage.move(
          "t",
          [
            [from, 150],
            [x, 150],
            [x, y + (y < 150 ? 26 : -26)],
          ],
          { size: 18 }
        );
        turn++;
        ui.stats([["Blocks used", turn + " of 7"]]);
        return { text, done: turn === steps.length };
      },
    };
  };

  // 12. Why small chips waste less silicon.
  SCENES.chiplets = (stage, ui) => {
    const NAMES = { 4: "huge chip", 2: "medium chip", 1: "chiplet" };
    const CELL = 26;
    const LEFT = 41;
    const DEFECTS = 6;
    let size = 4;
    let spots, dies, turn;
    // The same specks of dust for every chip size, so that the comparison is fair.
    const newDust = () => (spots = range(DEFECTS).map(() => [Math.random() * 8, Math.random() * 8]));
    newDust();
    ui.choice(
      "Cut the wafer into",
      [
        [4, "4 huge chips"],
        [2, "16 medium"],
        [1, "64 chiplets"],
      ],
      size,
      (value) => (size = value)
    );
    ui.button("New wafer", () => {
      newDust();
      ui.restart();
    });
    const good = () => dies.filter((d) => d.ok);
    const usable = () => Math.round((good().length / dies.length) * 100) + "%";
    return {
      tick: 700,
      reset() {
        turn = 0;
        stage.add("circle", { cx: 145, cy: 150, r: 146, class: "ax-wafer" });
        const span = size * CELL;
        dies = range((8 / size) ** 2).map((i) => {
          const col = i % (8 / size);
          const row = Math.floor(i / (8 / size));
          const at = [LEFT + col * span, 46 + row * span];
          return { col, row, at, ok: true, shape: stage.rect(at[0] + 1, at[1] + 1, span - 2, span - 2, "ax-cpu") };
        });
        stage.text(392, 40, "Finished product", "ax-label ax-middle ax-strong");
        stage.rect(332, 60, 120, 120, "ax-panel");
        ui.stats([["Usable silicon", "100%"]]);
        return "A wafer is a round slice of silicon. Now some specks of dust land on it.";
      },
      step() {
        if (turn < DEFECTS) {
          const [u, v] = spots[turn++];
          const die = dies.find((d) => d.col === Math.floor(u / size) && d.row === Math.floor(v / size));
          die.ok = false;
          die.shape.setAttribute("class", "ax-broken");
          stage.add("circle", { cx: LEFT + u * CELL, cy: 46 + v * CELL, r: 4.5, class: "ax-dust" });
          ui.stats([["Usable silicon", usable()]]);
          return { text: "A speck lands and ruins one " + NAMES[size] + "." };
        }
        // Build one product of the same total size from good pieces.
        const needed = (4 / size) ** 2;
        const parts = good().slice(0, needed);
        const span = size * CELL;
        parts.forEach((die, i) => {
          const goal = [340 + (i % (4 / size)) * span + span / 2, 68 + Math.floor(i / (4 / size)) * span + span / 2];
          die.shape.setAttribute("class", "ax-cpu ax-idle");
          stage.move("c" + i, [[die.at[0] + span / 2, die.at[1] + span / 2], goal], { size: span - 3 });
        });
        const complete = parts.length === needed;
        stage.text(392, 206, complete ? (needed === 1 ? "1 huge chip" : needed + " pieces, connected") : "no good chip left", "ax-label ax-middle");
        const text =
          size === 4
            ? "Six specks were enough to ruin most of the wafer. (Real wafers have more chips and fewer specks.)"
            : "Only the pieces that were hit are lost. Good ones are joined into one large product.";
        return { text: complete ? text : "Not a single huge chip survived. (Real wafers have more chips and fewer specks.)", done: true };
      },
    };
  };

  // 13. Add 16 numbers in the processor or inside the memory.
  SCENES["in-memory"] = (stage, ui) => {
    const DATA = [3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5, 8, 9, 7, 9, 3];
    let inside = false;
    let turn, sum, moved, total, banks;
    ui.choice(
      "Where to add the numbers",
      [
        [false, "In the processor"],
        [true, "Inside the memory"],
      ],
      inside,
      (value) => (inside = value)
    );
    const spot = (i) => [300 + (i % 4) * 32, 62 + Math.floor(i / 4) * 66];
    const bankSum = (b) => DATA.slice(b * 4, b * 4 + 4).reduce((x, y) => x + y, 0);
    const stats = () =>
      ui.stats([
        ["Numbers sent to the processor", moved],
        ["Total so far", sum],
      ]);
    return {
      tick: () => (inside ? 1300 : 480),
      reset() {
        turn = sum = moved = 0;
        stage.line(120, 160, 262, 160, "ax-bus");
        stage.text(192, 136, "long way", "ax-label ax-middle");
        stage.rect(15, 100, 112, 120, "ax-cpu");
        stage.text(71, 126, "Processor", "ax-ink ax-middle ax-strong");
        total = stage.text(71, 170, "0", "ax-ink ax-middle ax-big");
        stage.rect(262, 6, 210, 288, "ax-panel");
        stage.text(367, 22, "Memory", "ax-label ax-middle ax-strong");
        banks = range(4).map((b) => {
          stage.rect(276, 38 + b * 66, 184, 48, "ax-mem");
          return inside ? stage.box(424, 46 + b * 66, 32, 32, "ax-cpu", "+") : null;
        });
        DATA.forEach((n, i) => stage.move("n" + i, [spot(i)], { text: n, size: 24 }));
        stats();
        return inside ? "Each part of the memory has its own small adder." : "Every number has to travel to the processor.";
      },
      step() {
        if (inside && turn === 0) {
          DATA.forEach((n, i) => stage.move("n" + i, [spot(i), [440, spot(i)[1]]], { text: n, size: 24 }));
          turn = 1;
          return { text: "All four parts add up their own numbers at the same time." };
        }
        const count = inside ? 4 : 16;
        const i = inside ? turn - 1 : turn;
        if (inside) {
          range(4).forEach((k) => stage.remove("n" + (i * 4 + k)));
          stage.move(
            "s" + i,
            [
              [440, spot(i * 4)[1]],
              [262, 160],
              [127, 160],
              [71, 200],
            ],
            { text: bankSum(i), size: 28 }
          );
          sum += bankSum(i);
          banks[i].label.textContent = "✓";
        } else {
          stage.move("n" + i, [spot(i), [262, 160], [127, 160], [71, 200]], { text: DATA[i], size: 24 });
          sum += DATA[i];
        }
        const before = inside ? "s" : "n";
        stage.remove(before + (i - 1));
        moved++;
        turn++;
        total.textContent = sum;
        stats();
        const done = i === count - 1;
        const text = done
          ? inside
            ? "Same answer, but only 4 numbers made the trip instead of 16."
            : "Done, after 16 trips."
          : inside
            ? "Only the subtotal " + bankSum(i) + " travels."
            : undefined;
        return { text, done };
      },
    };
  };

  // 14. Leaky integrate-and-fire neurons that work only when a spike arrives.
  SCENES.neuromorphic = (stage, ui) => {
    const LIMIT = 1;
    const LEAK = 0.75;
    const LAYERS = [4, 4, 2];
    const LINKS = [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 0],
      [0, 1, 2],
      [0, 2, 1],
      [0, 2, 3],
      [0, 3, 2],
      [0, 3, 3],
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 2, 0],
      [1, 2, 1],
      [1, 3, 1],
    ];
    const PLAN = ["01", "", "2", "23", "", "0", "01", "13", "", "", "02", "13", "", "3", "01", "23", "", "", ""];
    let turn, charge, arriving, sent, neurons, tapped;
    const at = (layer, i) => [70 + layer * 170, 160 + (i - (LAYERS[layer] - 1) / 2) * 68];
    const key = (layer, i) => layer + "-" + i;
    function fire(layer, i) {
      LINKS.filter(([l, from]) => l === layer && from === i).forEach(([, , to]) => {
        const id = "s" + key(layer, i) + to;
        stage.remove(id);
        stage.move(id, [at(layer, i), at(layer + 1, to)], { size: 15, className: "ax-spike" });
        arriving.push([layer + 1, to, id]);
        sent++;
      });
      flash(layer, i);
    }
    function flash(layer, i) {
      const node = neurons[key(layer, i)];
      node.fired = true;
      node.shape.setAttribute("class", "ax-neuron ax-neuron-on");
    }
    function advance(inputs) {
      const landed = arriving;
      arriving = [];
      Object.values(neurons).forEach((n) => {
        n.fired = false;
        n.shape.setAttribute("class", "ax-neuron");
      });
      landed.forEach(([, , id]) => stage.remove(id));
      const touched = new Set(landed.map(([layer, i]) => key(layer, i)));
      Object.keys(charge).forEach((k) => (charge[k] *= LEAK));
      landed.forEach(([layer, i]) => (charge[key(layer, i)] += 0.55));
      let output = false;
      Object.keys(charge).forEach((k) => {
        const [layer, i] = k.split("-").map(Number);
        if (charge[k] >= LIMIT) {
          charge[k] = 0;
          if (layer === 2) {
            flash(layer, i);
            output = true;
          } else fire(layer, i);
        }
        neurons[k].level.setAttribute("r", 22 * Math.sqrt(Math.min(1, charge[k])));
      });
      inputs.forEach((i) => fire(0, i));
      const busy = new Set([...touched, ...inputs.map((i) => key(0, i))]).size;
      ui.stats([
        ["Neurons working now", busy + " of 10"],
        ["Spikes sent", sent],
      ]);
      if (output) return "An output neuron fired! Enough spikes arrived close together.";
      if (Object.values(neurons).some((n) => n.fired && n.layer === 1)) return "A middle neuron collected enough charge and fires.";
      if (inputs.length) return "An input spike travels along its connections.";
      return busy ? "The neurons that received spikes charge up a little." : "Nothing arrives, so nothing works. Stored charge slowly leaks away.";
    }
    return {
      tick: 900,
      reset() {
        turn = sent = 0;
        arriving = [];
        tapped = [];
        charge = {};
        neurons = {};
        LINKS.forEach(([layer, from, to]) => stage.line(...at(layer, from), ...at(layer + 1, to)));
        ["inputs", "middle", "outputs"].forEach((label, layer) => stage.text(at(layer, 0)[0], 16, label, "ax-label ax-middle"));
        LAYERS.forEach((count, layer) =>
          range(count).forEach((i) => {
            const [cx, cy] = at(layer, i);
            const group = stage.add("g");
            const shape = stage.add("circle", { cx, cy, r: 25, class: "ax-neuron" }, undefined, group);
            const level = stage.add("circle", { cx, cy, r: 0, class: "ax-charge" }, undefined, group);
            neurons[key(layer, i)] = { layer, shape, level };
            if (layer) charge[key(layer, i)] = 0;
            else
              stage.clickable(group, "Send a spike from input " + (i + 1), () => {
                if (tapped.includes(i)) return;
                tapped.push(i);
                shape.setAttribute("class", "ax-neuron ax-neuron-on");
                // Let taps that come close together count as the same moment.
                if (tapped.length > 1) return;
                ui.pause();
                setTimeout(() => {
                  if (!neurons[key(0, i)] || neurons[key(0, i)].shape !== shape) return;
                  const inputs = tapped;
                  tapped = [];
                  ui.say(advance(inputs));
                  settle(shape, 3);
                }, 350);
              });
          })
        );
        ui.stats([
          ["Neurons working now", "0 of 10"],
          ["Spikes sent", 0],
        ]);
        return "Silence. Nothing is computing.";
      },
      step() {
        const text = advance(PLAN[turn++].split("").map(Number));
        return { text, done: turn === PLAN.length };
      },
    };
    // After a tap, let the spikes travel on until they have all arrived.
    function settle(shape, left) {
      setTimeout(() => {
        if (!shape.isConnected || !arriving.length || left === 0 || tapped.length) return;
        ui.say(advance([]));
        settle(shape, left - 1);
      }, 900);
    }
  };

  /* ---------------------------------- Page ---------------------------------- */

  const root = document.getElementById("arch-explorer");
  if (!root) return;

  const STORE_KEY = "arch-explorer-v1";
  const el = {};
  root.querySelectorAll("[data-ax]").forEach((node) => (el[node.dataset.ax] = node));
  const stage = new Stage(el.stage);
  let current = -1;
  let scene = null;
  let timer = 0;
  let playing = false;
  let finished = false;
  let visited = new Set();
  try {
    visited = new Set(JSON.parse(localStorage.getItem(STORE_KEY)) || []);
  } catch (e) {
    // Storage can be blocked. Visited marks are then kept only for this visit.
  }

  function make(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // What a scene can use besides the stage.
  const ui = {
    // A row of buttons where one is selected. Changing it restarts the model.
    choice(label, options, selected, onChange, keepRunning) {
      const group = make("div", "ax-choice");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", label);
      group.appendChild(make("span", "ax-choice-label", label));
      const row = make("div", "ax-choice-row");
      const buttons = options.map(([value, text]) => {
        const button = make("button", "ax-option", text);
        button.type = "button";
        button.addEventListener("click", () => {
          select(value);
          onChange(value);
          if (!keepRunning) restart(true);
        });
        row.appendChild(button);
        return button;
      });
      const select = (value) => options.forEach(([v], i) => buttons[i].setAttribute("aria-pressed", String(v === value)));
      select(selected);
      group.appendChild(row);
      el.controls.appendChild(group);
      return select;
    },
    button(label, action) {
      const button = make("button", "ax-button", label);
      button.type = "button";
      button.addEventListener("click", action);
      el.controls.appendChild(button);
    },
    stats(items) {
      el.stats.replaceChildren(
        ...items.map(([name, value]) => {
          const row = make("div");
          row.append(make("dt", "", name), make("dd", "", String(value)));
          return row;
        })
      );
    },
    say(text) {
      el.narration.textContent = text;
    },
    pause,
    restart: () => restart(true),
  };

  const tickTime = () => (typeof scene.tick === "function" ? scene.tick() : scene.tick);

  function pause() {
    clearTimeout(timer);
    playing = false;
    el.play.textContent = finished ? "Play again" : "Play";
    el.narration.setAttribute("aria-live", "polite");
  }

  function advance() {
    if (finished) restart(false);
    stage.pace = Math.min(900, Math.max(90, tickTime() * 0.8));
    const result = scene.step();
    if (result.text) ui.say(result.text);
    if (result.done) {
      finished = true;
      pause();
    }
  }

  function play() {
    if (finished) restart(false);
    playing = true;
    el.play.textContent = "Pause";
    // A line per cycle would flood a screen reader, so announce only while stepping by hand.
    el.narration.setAttribute("aria-live", "off");
    const loop = () => {
      advance();
      if (playing) timer = setTimeout(loop, tickTime());
    };
    timer = setTimeout(loop, 300);
  }

  function restart(keepPlaying) {
    const wasPlaying = playing || finished;
    clearTimeout(timer);
    playing = false;
    finished = false;
    stage.clear();
    ui.say(scene.reset());
    pause();
    if (keepPlaying && wasPlaying && !reduceMotion.matches) play();
  }

  function buildMap() {
    el.map.replaceChildren(
      ...ERAS.map((era, eraId) => {
        const column = make("div", "ax-era");
        column.appendChild(make("h2", "ax-era-name", era));
        const list = make("ul");
        CHAPTERS.filter((c) => c.era === eraId).forEach((chapter) => {
          const link = make("a", "ax-stop");
          link.href = "#" + chapter.id;
          link.append(make("span", "ax-stop-name", chapter.name), make("span", "ax-stop-year", chapter.year));
          const item = make("li");
          item.appendChild(link);
          list.appendChild(item);
        });
        column.appendChild(list);
        return column;
      })
    );
  }

  function markMap() {
    el.map.querySelectorAll(".ax-stop").forEach((link) => {
      const id = link.hash.slice(1);
      link.classList.toggle("ax-visited", visited.has(id));
      if (id === CHAPTERS[current].id) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
    el.progress.textContent = visited.size + " of " + CHAPTERS.length + " explored";
    // On phones the map scrolls sideways, so bring the current stop into view.
    const active = el.map.querySelector("[aria-current]");
    if (el.map.scrollWidth > el.map.clientWidth) el.map.scrollLeft = active.closest(".ax-era").offsetLeft - el.map.offsetLeft;
  }

  function open(index) {
    clearTimeout(timer);
    current = index;
    const chapter = CHAPTERS[index];
    visited.add(chapter.id);
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(Array.from(visited)));
    } catch (e) {
      // See above.
    }
    el.when.textContent = ERAS[chapter.era] + ", " + chapter.year;
    el.title.textContent = chapter.name;
    ["idea", "like", "today", "catch", "try"].forEach((key) => (el[key].textContent = chapter[key]));
    el.source.replaceChildren();
    el.source.hidden = !chapter.source;
    if (chapter.source) {
      const link = make("a", "", chapter.source[0]);
      link.href = chapter.source[1];
      el.source.append("Read more: ", link);
    }
    el.more.hidden = chapter.id !== "neuromorphic";
    [
      ["prev", CHAPTERS[index - 1], "Back: "],
      ["next", CHAPTERS[index + 1], "Next: "],
    ].forEach(([key, target, word]) => {
      el[key].hidden = !target;
      if (!target) return;
      el[key].href = "#" + target.id;
      el[key].textContent = word + target.name;
    });
    markMap();

    el.controls.replaceChildren();
    el.stats.replaceChildren();
    el.stage.setAttribute("aria-label", "Animated model: " + chapter.name);
    playing = finished = false;
    scene = SCENES[chapter.id](stage, ui);
    restart(false);
    autoplay();
  }

  // Start by itself once the model is on screen, unless the visitor prefers less motion.
  let watcher = null;
  function autoplay() {
    if (watcher) watcher.disconnect();
    if (reduceMotion.matches) return;
    watcher = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        watcher.disconnect();
        if (!playing && !finished) play();
      },
      { threshold: 0.6 }
    );
    watcher.observe(el.stage);
  }

  el.play.addEventListener("click", () => (playing ? pause() : play()));
  el.step.addEventListener("click", () => {
    if (watcher) watcher.disconnect();
    pause();
    advance();
  });
  el.restart.addEventListener("click", () => {
    if (watcher) watcher.disconnect();
    finished = false;
    restart(true);
  });
  document.addEventListener("visibilitychange", () => document.hidden && playing && pause());

  const fromHash = () => (location.hash ? CHAPTERS.findIndex((c) => c.id === location.hash.slice(1)) : 0);
  window.addEventListener("hashchange", () => {
    const index = fromHash();
    if (index < 0 || index === current) return;
    open(index);
    el.title.focus({ preventScroll: true });
    el.when.scrollIntoView({ block: "start", behavior: reduceMotion.matches ? "auto" : "smooth" });
  });

  root.hidden = false;
  buildMap();
  open(Math.max(0, fromHash()));
})();
