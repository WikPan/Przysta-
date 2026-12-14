import { describe, it, expect } from 'vitest';
import { rollFaces, rollArithmetic } from '../src/shared/roll-presentation';
import type { ChatEntry } from '../src/shared/model';
const entry = (roll: ChatEntry['roll']): ChatEntry => ({
  id: 'test',
  author: 'Nora',
  at: '',
  kind: 'roll',
  text: 'Test',
  roll,
});
describe('honest minimal roll presentation', () => {
  it('distinguishes a natural die value from a total of twenty', () => {
    const e = entry({
      mode: 'normal',
      dice: [17],
      result: 20,
      bonus: 3,
      review: {
        status: 'accepted',
        actorId: 'a',
        kind: 'attack',
        natural: 17,
        candidates: [17],
        luckyUsed: false,
      },
    });
    expect(rollFaces(e).map((d) => d.value)).toEqual([17]);
    expect(rollArithmetic(e)).toBe('17 + 3 = 20');
  });
  it('marks only one selected die for advantage ties and honors disadvantage', () => {
    const e = entry({ mode: 'advantage', dice: [17, 17], result: 20, bonus: 3 });
    expect(rollFaces(e).map((d) => d.kept)).toEqual([true, false]);
    e.roll!.mode = 'disadvantage';
    e.roll!.dice = [17, 4];
    e.roll!.result = 7;
    expect(rollFaces(e).map((d) => d.kept)).toEqual([false, true]);
    expect(rollArithmetic(e)).toBe('4 + 3 = 7');
  });
  it('keeps mixed damage dice, subtraction and signs intact', () => {
    const e = entry({
      mode: 'normal',
      dice: [2, 6, 3],
      result: 6,
      bonus: 1,
      formula: '2d6 - 1d4 + 1',
      groups: [
        { label: 'Ogień', sides: 6, dice: [2, 6], bonus: 0, sign: 1 },
        { label: 'Moc', sides: 4, dice: [3], bonus: 0, sign: -1 },
      ],
    });
    expect(rollFaces(e)).toEqual([
      { value: 2, sides: 6, kept: true, negative: false, type: 'fire' },
      { value: 6, sides: 6, kept: true, negative: false, type: 'fire' },
      { value: 3, sides: 4, kept: true, negative: true, type: 'force' },
    ]);
    expect(rollArithmetic(e)).toBe('2d6 - 1d4 + 1 = 6');
  });
});
