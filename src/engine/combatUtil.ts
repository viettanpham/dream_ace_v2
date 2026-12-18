import { COMBAT_FORMULAS } from '../data/balance';

let uidCounter = 1;
export function nextId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${uidCounter}`;
}

export function randomItem<T>(arr: T[], rng: () => number = Math.random): T {
  return arr[Math.floor(rng() * arr.length)];
}

export function randomVariance(rng: () => number = Math.random): number {
  const { damageVarianceMin, damageVarianceMax } = COMBAT_FORMULAS;
  return damageVarianceMin + rng() * (damageVarianceMax - damageVarianceMin);
}
