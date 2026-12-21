// Regras de XP em um só lugar: hoje rodam no front, depois passam a rodar no Worker.
export type Difficulty = 'easy' | 'medium' | 'hard' | 'veryHard';

export const XP_BY_DIFFICULTY: Record<Difficulty, number> = {
  easy: 5,
  medium: 15,
  hard: 35,
  veryHard: 50,
};

/** XP necessário para sair do nível `level` para o próximo. */
export const xpForLevel = (level: number): number =>
  Math.round(100 * 1.15 ** (level - 1));

export function levelFromTotalXp(totalXp: number) {
  let level = 1;
  let rest = totalXp;
  while (rest >= xpForLevel(level)) {
    rest -= xpForLevel(level);
    level++;
  }
  return { level, xpInLevel: rest, xpNeeded: xpForLevel(level) };
}
