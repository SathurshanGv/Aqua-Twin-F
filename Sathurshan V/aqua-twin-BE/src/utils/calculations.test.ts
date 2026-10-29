import { unionizedAmmoniaFraction, toxicAmmoniaMgL, calculateRisk } from './calculations';

// Reference values computed from Emerson et al. (1975) with T in Kelvin.
describe('unionizedAmmoniaFraction (Emerson 1975)', () => {
  it('is ~1.8% at 25°C / pH 7.5 (cool neutral water)', () => {
    expect(unionizedAmmoniaFraction(25, 7.5)).toBeCloseTo(0.0176, 3);
  });

  it('is ~20% at 30°C / pH 8.5 (hot alkaline afternoon)', () => {
    expect(unionizedAmmoniaFraction(30, 8.5)).toBeCloseTo(0.2025, 3);
  });

  it('rises with temperature at fixed pH', () => {
    expect(unionizedAmmoniaFraction(32, 8.0)).toBeGreaterThan(unionizedAmmoniaFraction(24, 8.0));
  });

  it('rises with pH at fixed temperature', () => {
    expect(unionizedAmmoniaFraction(28, 8.5)).toBeGreaterThan(unionizedAmmoniaFraction(28, 7.0));
  });
});

describe('toxicAmmoniaMgL', () => {
  it('scales TAN by the unionized fraction', () => {
    // Same TAN: safe in cool neutral water, dangerous in hot alkaline water.
    expect(toxicAmmoniaMgL(0.8, 25, 7.0)).toBeCloseTo(0.0045, 3);
    expect(toxicAmmoniaMgL(0.8, 28, 8.0)).toBeCloseTo(0.052, 2);
  });
});

describe('calculateRisk — ammoniaRisk prefers derived NH3', () => {
  const base = { ph: 7.5, temperature: 27, dissolvedOxygen: 6 };

  it('uses toxicAmmonia when present', () => {
    expect(calculateRisk({ ...base, toxicAmmonia: 0.06 }).ammoniaRisk).toBe('high');
    expect(calculateRisk({ ...base, toxicAmmonia: 0.03 }).ammoniaRisk).toBe('medium');
    expect(calculateRisk({ ...base, toxicAmmonia: 0.01 }).ammoniaRisk).toBe('low');
  });

  it('falls back to TAN-scale risk without toxicAmmonia', () => {
    expect(calculateRisk({ ...base, ammonia: 1.2 }).ammoniaRisk).toBe('high');
  });

  it('is undefined when neither exists — no fabricated score', () => {
    expect(calculateRisk(base).ammoniaRisk).toBeUndefined();
  });
});
