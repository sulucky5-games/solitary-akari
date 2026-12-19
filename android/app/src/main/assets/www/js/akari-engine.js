/**
 * Solitary Akari (혼자쟁이 전구 놓기) - Puzzle Engine & 1000-Stage Deterministic Generator
 *
 * Board representation:
 *   walls[r][c]:
 *     -2 : playable white cell
 *     -1 : unnumbered black wall
 *     0..4 : numbered black wall (exact orthogonally adjacent bulb count)
 *   states[r][c] (for white cells):
 *     0 : empty
 *     1 : light bulb
 *     2 : X mark (no-bulb note)
 */

export const TOTAL_STAGES = 1000;

export const CHAPTERS = [
  { id: 1, nameKey: 'ch_1_name', size: 5, start: 1, end: 200, wallRatio: 0.22, revealRatio: 0.85 },
  { id: 2, nameKey: 'ch_2_name', size: 6, start: 201, end: 450, wallRatio: 0.23, revealRatio: 0.78 },
  { id: 3, nameKey: 'ch_3_name', size: 7, start: 451, end: 750, wallRatio: 0.24, revealRatio: 0.72 },
  { id: 4, nameKey: 'ch_4_name', size: 8, start: 751, end: 1000, wallRatio: 0.25, revealRatio: 0.65 },
];

const DIRS = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getTodayDateKey() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getChapterForStage(stageNum) {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum || 1)));
  for (const ch of CHAPTERS) {
    if (s >= ch.start && s <= ch.end) return ch;
  }
  return CHAPTERS[0];
}

export function createEmptyStates(size) {
  return Array.from({ length: size }, () => Array(size).fill(0));
}

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Illuminate white cells from a bulb at (r, c) in 4 directions up to black walls.
 */
function markLitFromBulb(walls, litGrid, r, c) {
  const n = walls.length;
  litGrid[r][c] = true;
  for (const [dr, dc] of DIRS) {
    let nr = r + dr;
    let nc = c + dc;
    while (nr >= 0 && nr < n && nc >= 0 && nc < n && walls[nr][nc] === -2) {
      litGrid[nr][nc] = true;
      nr += dr;
      nc += dc;
    }
  }
}

/**
 * Generate a guaranteed-valid Akari puzzle from a deterministic seed.
 */
export function generateAkariPuzzle(size, seed, opts = {}) {
  const rng = mulberry32(seed);
  const wallRatio = opts.wallRatio ?? (size <= 5 ? 0.22 : size === 6 ? 0.23 : size === 7 ? 0.24 : 0.25);
  const revealRatio = opts.revealRatio ?? (size <= 5 ? 0.85 : size === 6 ? 0.78 : size === 7 ? 0.72 : 0.65);

  // Initialize all cells as white (-2)
  const walls = Array.from({ length: size }, () => Array(size).fill(-2));
  const totalCells = size * size;
  const targetWalls = Math.max(3, Math.round(totalCells * wallRatio));

  // Place black walls with pleasant partial rotational symmetry
  const halfCoords = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const rr = size - 1 - r;
      const cc = size - 1 - c;
      if (r < rr || (r === rr && c <= cc)) {
        halfCoords.push([r, c, rr, cc]);
      }
    }
  }
  shuffleInPlace(halfCoords, rng);

  let placedWalls = 0;
  for (const [r, c, rr, cc] of halfCoords) {
    if (placedWalls >= targetWalls) break;
    // Avoid creating 2x2 solid wall blocks for better aesthetics
    const wouldBlock = (row, col) => {
      for (let dr = -1; dr <= 0; dr++) {
        for (let dc = -1; dc <= 0; dc++) {
          const r0 = row + dr;
          const c0 = col + dc;
          if (r0 >= 0 && c0 >= 0 && r0 + 1 < size && c0 + 1 < size) {
            let cnt = 0;
            for (let a = 0; a < 2; a++) {
              for (let b = 0; b < 2; b++) {
                if ((r0 + a === row && c0 + b === col) || walls[r0 + a][c0 + b] !== -2) {
                  cnt++;
                }
              }
            }
            if (cnt === 4) return true;
          }
        }
      }
      return false;
    };

    if (wouldBlock(r, c)) continue;
    walls[r][c] = -1;
    placedWalls++;

    // Symmetric twin ~75% of the time
    if ((r !== rr || c !== cc) && placedWalls < targetWalls && rng() < 0.75 && !wouldBlock(rr, cc)) {
      walls[rr][cc] = -1;
      placedWalls++;
    }
  }

  // Greedily/randomly place non-conflicting bulbs on unlit white cells until 100% lit
  const whiteCells = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (walls[r][c] === -2) whiteCells.push([r, c]);
    }
  }
  shuffleInPlace(whiteCells, rng);

  const solution = Array.from({ length: size }, () => Array(size).fill(false));
  const lit = Array.from({ length: size }, () => Array(size).fill(false));

  for (const [r, c] of whiteCells) {
    if (!lit[r][c]) {
      solution[r][c] = true;
      markLitFromBulb(walls, lit, r, c);
    }
  }

  // Count adjacent solution bulbs for each black wall and selectively reveal numbers
  const wallCoords = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (walls[r][c] !== -2) {
        let adj = 0;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && solution[nr][nc]) {
            adj++;
          }
        }
        wallCoords.push({ r, c, adj });
      }
    }
  }

  // Prioritize walls with non-zero counts slightly so clues are informative
  shuffleInPlace(wallCoords, rng);
  wallCoords.sort((a, b) => {
    const aScore = (a.adj > 0 ? 1 : 0) + (rng() - 0.5) * 0.6;
    const bScore = (b.adj > 0 ? 1 : 0) + (rng() - 0.5) * 0.6;
    return bScore - aScore;
  });

  const revealCount = Math.max(2, Math.round(wallCoords.length * revealRatio));
  for (let i = 0; i < wallCoords.length; i++) {
    const { r, c, adj } = wallCoords[i];
    walls[r][c] = i < revealCount ? adj : -1;
  }

  return {
    size,
    walls,
    solution,
    seed,
  };
}

export function generateStagePuzzle(stageNum) {
  const s = Math.max(1, Math.min(TOTAL_STAGES, Math.floor(stageNum || 1)));
  const ch = getChapterForStage(s);
  // Slightly scale revealRatio within chapter
  const progress = (s - ch.start) / Math.max(1, ch.end - ch.start);
  const revealRatio = Math.max(0.60, ch.revealRatio - progress * 0.05);
  const seed = ((s * 2654435761) ^ 0x51a7b3c9) >>> 0;
  const p = generateAkariPuzzle(ch.size, seed, {
    wallRatio: ch.wallRatio,
    revealRatio,
  });
  return {
    ...p,
    mode: 'stage',
    stageNum: s,
    chapterId: ch.id,
  };
}

export function generateDailyPuzzle(dateKey) {
  const dk = dateKey || getTodayDateKey();
  const seed = hashString(`solitary-akari-daily-${dk}`);
  // Rotate between 6x6 and 7x7 based on day of week
  const parts = dk.split('-').map(Number);
  const dow = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]).getDay() : 0;
  const size = dow === 0 || dow === 6 ? 7 : 6;
  const p = generateAkariPuzzle(size, seed, {
    wallRatio: 0.24,
    revealRatio: 0.74,
  });
  return {
    ...p,
    mode: 'daily',
    dateKey: dk,
  };
}

export function generateFreePuzzle(size = 6) {
  const validSize = [5, 6, 7, 8].includes(Number(size)) ? Number(size) : 6;
  const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  const p = generateAkariPuzzle(validSize, seed);
  return {
    ...p,
    mode: 'free',
    freeSize: validSize,
  };
}

/**
 * Evaluate the current Akari board state against all 3 rules:
 * 1. Every white cell must be illuminated.
 * 2. No two bulbs may illuminate each other.
 * 3. Every numbered wall (0..4) must have that exact number of adjacent bulbs.
 */
export function evaluateBoard(walls, states) {
  const n = walls.length;
  const lit = Array.from({ length: n }, () => Array(n).fill(false));
  const bulbConflicts = new Set();
  const wallStatus = new Map(); // "r,c" -> 'ok' | 'over' | 'under'

  let totalWhite = 0;
  let bulbCount = 0;
  let markedCount = 0;

  // Gather bulbs and cast light beams
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] !== -2) continue;
      totalWhite++;
      const st = states[r][c];
      if (st !== 0) markedCount++;
      if (st === 1) {
        bulbCount++;
        lit[r][c] = true;
        for (const [dr, dc] of DIRS) {
          let nr = r + dr;
          let nc = c + dc;
          while (nr >= 0 && nr < n && nc >= 0 && nc < n && walls[nr][nc] === -2) {
            lit[nr][nc] = true;
            if (states[nr][nc] === 1) {
              bulbConflicts.add(`${r},${c}`);
              bulbConflicts.add(`${nr},${nc}`);
            }
            nr += dr;
            nc += dc;
          }
        }
      }
    }
  }

  let litCount = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] === -2 && lit[r][c]) {
        litCount++;
      }
    }
  }

  // Evaluate numbered walls
  let allWallsSatisfied = true;
  let wallErrors = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const clue = walls[r][c];
      if (clue >= 0) {
        let adjBulbs = 0;
        for (const [dr, dc] of DIRS) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < n && nc >= 0 && nc < n && walls[nr][nc] === -2 && states[nr][nc] === 1) {
            adjBulbs++;
          }
        }
        const key = `${r},${c}`;
        if (adjBulbs === clue) {
          wallStatus.set(key, 'ok');
        } else if (adjBulbs > clue) {
          wallStatus.set(key, 'over');
          allWallsSatisfied = false;
          wallErrors++;
        } else {
          wallStatus.set(key, 'under');
          allWallsSatisfied = false;
        }
      }
    }
  }

  const allLit = totalWhite > 0 && litCount === totalWhite;
  const noBulbConflict = bulbConflicts.size === 0;
  const isSolved = allLit && noBulbConflict && allWallsSatisfied;

  return {
    lit,
    litCount,
    totalWhite,
    bulbCount,
    markedCount,
    bulbConflicts,
    wallStatus,
    wallErrors,
    allLit,
    noBulbConflict,
    allWallsSatisfied,
    isSolved,
  };
}

/**
 * Find a smart hint using the stored valid solution:
 * 1. First fix any wrongly placed bulb (especially conflicting ones).
 * 2. Next place a missing solution bulb on an unlit cell.
 * 3. Finally place any remaining missing solution bulb.
 */
export function findSmartHint(walls, states, solution) {
  const n = walls.length;
  const ev = evaluateBoard(walls, states);

  // 1. Conflicting bulb that is not in solution
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] === -2 && states[r][c] === 1 && !solution[r][c] && ev.bulbConflicts.has(`${r},${c}`)) {
        return { r, c, targetState: 2 };
      }
    }
  }

  // 2. Any wrongly placed bulb not in solution
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] === -2 && states[r][c] === 1 && !solution[r][c]) {
        return { r, c, targetState: 2 };
      }
    }
  }

  // 3. Unlit cell where solution has a bulb
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] === -2 && solution[r][c] && states[r][c] !== 1 && !ev.lit[r][c]) {
        return { r, c, targetState: 1 };
      }
    }
  }

  // 4. Any remaining missing solution bulb
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (walls[r][c] === -2 && solution[r][c] && states[r][c] !== 1) {
        return { r, c, targetState: 1 };
      }
    }
  }

  return null;
}
