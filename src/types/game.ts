export type GameCategory =
  | 'Action'
  | 'Arcade'
  | 'Puzzle'
  | 'Racing'
  | 'Sports'
  | 'Strategy'
  | 'Retro';

export const GAME_CATEGORIES: readonly GameCategory[] = [
  'Action',
  'Arcade',
  'Puzzle',
  'Racing',
  'Sports',
  'Strategy',
  'Retro',
] as const;

export interface Game {
  id: string;
  title: string;
  category: GameCategory;
  url: string;
  thumbnail?: string;
}

export type NavTab = 'all' | 'categories' | 'favorites' | 'recent';
