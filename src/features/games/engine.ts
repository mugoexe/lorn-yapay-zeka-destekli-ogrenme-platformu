export type GameMode = "MATCH" | "BLOCKS" | "BLAST";

export interface GameCardItem {
  id: string;
  term: string;
  definition: string;
}

export interface MatchTile {
  tileId: string;
  cardId: string;
  kind: "TERM" | "DEFINITION";
  text: string;
}

export function buildMatchTiles(cards: readonly GameCardItem[], maxPairs: number = 6): MatchTile[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = copy[i]!;
    copy[i] = copy[j]!;
    copy[j] = tmp;
  }

  const chosen = copy.slice(0, Math.max(1, Math.min(maxPairs, copy.length)));
  const tiles: MatchTile[] = [];
  chosen.forEach((card) => {
    tiles.push({ tileId: `t-${card.id}`, cardId: card.id, kind: "TERM", text: card.term });
    tiles.push({
      tileId: `d-${card.id}`,
      cardId: card.id,
      kind: "DEFINITION",
      text: card.definition,
    });
  });

  for (let i = tiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = tiles[i]!;
    tiles[i] = tiles[j]!;
    tiles[j] = tmp;
  }
  return tiles;
}

export function computeMatchScore(pairCount: number, effectiveDurationMs: number): number {
  const base = pairCount * 200;
  const speedBonus = Math.max(0, Math.round((pairCount * 6000 - effectiveDurationMs) / 25));
  return Math.min(50_000, Math.max(50, base + speedBonus));
}

// ============================================================================
// Blocks (6x6 Izgara Satır/Sütun Temizleme Bulmaca Motoru)
// ============================================================================

export const BLOCKS_GRID_SIZE = 6;
export type BlocksGrid = boolean[][]; // true = dolu hücre

export interface BlockPiece {
  name: string;
  cells: ReadonlyArray<readonly [number, number]>; // [dr, dc]
}

export const BLOCK_PIECES: readonly BlockPiece[] = [
  { name: "Tekli", cells: [[0, 0]] },
  { name: "Yatay İkili", cells: [[0, 0], [0, 1]] },
  { name: "Dikey İkili", cells: [[0, 0], [1, 0]] },
  { name: "Kare 2x2", cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },
  { name: "Yatay Üçlü", cells: [[0, 0], [0, 1], [0, 2]] },
  { name: "L-Köşe", cells: [[0, 0], [1, 0], [1, 1]] },
];

export function createEmptyBlocksGrid(size: number = BLOCKS_GRID_SIZE): BlocksGrid {
  return Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
}

export function canPlaceBlockPiece(
  grid: BlocksGrid,
  piece: BlockPiece,
  anchorRow: number,
  anchorCol: number,
): boolean {
  const size = grid.length;
  for (const [dr, dc] of piece.cells) {
    const r = anchorRow + dr;
    const c = anchorCol + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) {
      return false;
    }
    if (grid[r]?.[c]) {
      return false;
    }
  }
  return true;
}

export function hasAnyValidPlacement(grid: BlocksGrid, piece: BlockPiece): boolean {
  const size = grid.length;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      if (canPlaceBlockPiece(grid, piece, r, c)) {
        return true;
      }
    }
  }
  return false;
}

export interface BlockPlacementResult {
  placed: boolean;
  nextGrid: BlocksGrid;
  clearedLines: number;
  earnedPoints: number;
}

export function placePieceAndClearLines(
  grid: BlocksGrid,
  piece: BlockPiece,
  anchorRow: number,
  anchorCol: number,
): BlockPlacementResult {
  if (!canPlaceBlockPiece(grid, piece, anchorRow, anchorCol)) {
    return { placed: false, nextGrid: grid, clearedLines: 0, earnedPoints: 0 };
  }

  const size = grid.length;
  const working: BlocksGrid = grid.map((row) => [...row]);
  for (const [dr, dc] of piece.cells) {
    const row = working[anchorRow + dr];
    if (row) {
      row[anchorCol + dc] = true;
    }
  }

  const fullRows: number[] = [];
  const fullCols: number[] = [];

  for (let r = 0; r < size; r += 1) {
    if (working[r]?.every(Boolean)) {
      fullRows.push(r);
    }
  }

  for (let c = 0; c < size; c += 1) {
    let allFilled = true;
    for (let r = 0; r < size; r += 1) {
      if (!working[r]?.[c]) {
        allFilled = false;
        break;
      }
    }
    if (allFilled) {
      fullCols.push(c);
    }
  }

  for (const r of fullRows) {
    working[r] = new Array<boolean>(size).fill(false);
  }
  for (const c of fullCols) {
    for (let r = 0; r < size; r += 1) {
      const row = working[r];
      if (row) {
        row[c] = false;
      }
    }
  }

  const clearedLines = fullRows.length + fullCols.length;
  const earnedPoints = piece.cells.length * 25 + clearedLines * 150;

  return {
    placed: true,
    nextGrid: working,
    clearedLines,
    earnedPoints,
  };
}

