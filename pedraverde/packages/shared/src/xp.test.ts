import { describe, expect, it } from 'vitest';
import { levelFromTotalXp } from './xp';

describe('levelFromTotalXp', () => {
  it('começa no nível 1', () => {
    expect(levelFromTotalXp(0)).toEqual({ level: 1, xpInLevel: 0, xpNeeded: 100 });
  });

  it('continua no nível 1 com 99 XP', () => {
    expect(levelFromTotalXp(99).level).toBe(1);
  });

  it('sobe para o nível 2 com 100 XP', () => {
    expect(levelFromTotalXp(100)).toEqual({ level: 2, xpInLevel: 0, xpNeeded: 115 });
  });
});