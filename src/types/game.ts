export type ClassType = 'StreetSamurai' | 'NetRunner' | 'TechNoMancer';

export interface CharacterStats {
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  atk: number;
  def: number;
  spd: number;
}

export interface PlayerCharacter {
  id: string;
  name: string;
  classType: ClassType;
  level: number;
  stats: CharacterStats;
  skills: string[];
  equipment: {
    weapon?: string;
    armor?: string;
  };
}

export interface Point {
  x: number;
  y: number;
}

export interface DungeonCell {
  x: number;
  y: number;
  type: 'wall' | 'floor' | 'door' | 'stairs';
  roomIndex?: number;
}

export interface Room {
  x: number;
  y: number;
  width: number;
  height: number;
}
