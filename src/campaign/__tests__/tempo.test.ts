import { describe, expect, it } from 'vitest';
import { createClock, expiredSide, formatClock, tickClock } from '../tempo';

describe('campaña · relojes', () => {
  it('crea relojes activos sólo si hay tiempo inicial', () => {
    expect(createClock('blitz')).toEqual({ control: 'blitz', whiteMs: 180_000, blackMs: 180_000, running: true });
    expect(createClock('rapid').whiteMs).toBe(600_000);
    expect(createClock('unlimited').running).toBe(false);
  });

  it('consume sólo el bando indicado', () => {
    const clock = createClock('rapid');
    const afterWhite = tickClock(clock, 'w', 1500);
    expect(afterWhite.whiteMs).toBe(598_500);
    expect(afterWhite.blackMs).toBe(600_000);
    const afterBlack = tickClock(afterWhite, 'b', 500);
    expect(afterBlack.blackMs).toBe(599_500);
  });

  it('no consume tiempo en modo sin límite', () => {
    const clock = createClock('unlimited');
    expect(tickClock(clock, 'w', 5000)).toBe(clock);
  });

  it('detiene el reloj al agotarse un bando', () => {
    const clock = tickClock({ ...createClock('blitz'), whiteMs: 200 }, 'w', 900);
    expect(clock.whiteMs).toBe(0);
    expect(clock.running).toBe(false);
    expect(expiredSide(clock)).toBe('w');
  });

  it('no declara caídas cuando ambos conservan tiempo', () => {
    expect(expiredSide(createClock('rapid'))).toBeNull();
    expect(expiredSide(createClock('unlimited'))).toBeNull();
  });

  it('formatea minutos, segundos y décimas', () => {
    expect(formatClock(180_000)).toBe('3:00');
    expect(formatClock(65_400)).toBe('1:05');
    expect(formatClock(9_400)).toBe('0:09.4');
    expect(formatClock(-500)).toBe('0:00.0');
  });

  it('mantiene la inmutabilidad del estado previo', () => {
    const original = createClock('blitz');
    const next = tickClock(original, 'w', 1000);
    expect(original.whiteMs).toBe(180_000);
    expect(next).not.toBe(original);
  });
});
