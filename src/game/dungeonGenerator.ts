import { DungeonCell, Room } from '../types/game';

export function generateDungeon(width: number, height: number, seed: string): DungeonCell[][] {
  // Simple PCG using a pseudo-random generator (seeded)
  const rng = (s: string) => {
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = (hash << 5) - hash + s.charCodeAt(i);
      hash |= 0;
    }
    return () => {
      hash = (hash * 1664525 + 1013904223) | 0;
      return (hash >>> 0) / 4294967296;
    };
  };

  const nextRand = rng(seed);
  const grid: DungeonCell[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => ({ x, y, type: 'wall' }))
  );

  const rooms: Room[] = [];
  const maxRooms = 8;
  const minRoomSize = 4;
  const maxRoomSize = 8;

  for (let i = 0; i < maxRooms; i++) {
    const w = Math.floor(nextRand() * (maxRoomSize - minRoomSize + 1)) + minRoomSize;
    const h = Math.floor(nextRand() * (maxRoomSize - minRoomSize + 1)) + minRoomSize;
    const x = Math.floor(nextRand() * (width - w - 2)) + 1;
    const y = Math.floor(nextRand() * (height - h - 2)) + 1;

    const newRoom: Room = { x, y, width: w, height: h };
    const intersects = rooms.some(r => 
      x < r.x + r.width + 1 && x + w + 1 > r.x && 
      y < r.y + r.height + 1 && y + h + 1 > r.y
    );

    if (!intersects) {
      rooms.push(newRoom);
      for (let ry = y; ry < y + h; ry++) {
        for (let rx = x; rx < x + w; rx++) {
          grid[ry][rx].type = 'floor';
          grid[ry][rx].roomIndex = rooms.length - 1;
        }
      }
    }
  }

  // Connect rooms with corridors
  for (let i = 0; i < rooms.length - 1; i++) {
    const r1 = rooms[i];
    const r2 = rooms[i + 1];
    let curX = Math.floor(r1.x + r1.width / 2);
    let curY = Math.floor(r1.y + r1.height / 2);
    const targetX = Math.floor(r2.x + r2.width / 2);
    const targetY = Math.floor(r2.y + r2.height / 2);

    while (curX !== targetX) {
      grid[curY][curX].type = 'floor';
      curX += curX < targetX ? 1 : -1;
    }
    while (curY !== targetY) {
      grid[curY][curX].type = 'floor';
      curY += curY < targetY ? 1 : -1;
    }
  }

  return grid;
}
