
export type DiceType = 4 | 6 | 8 | 10 | 12 | 20 | 100;

export type DiceTheme = Record<DiceType, string>;

export interface RollResult {
  id: string;
  timestamp: number;
  diceType: DiceType;
  value: number;
  label?: string;
}

export interface SavedTheme {
  id: string;
  name: string;
  theme: DiceTheme;
}

export interface Stats {
  totalRolls: number;
  average: number;
  sum: number;
  max: number;
  min: number;
  distribution: Record<number, number>;
}
