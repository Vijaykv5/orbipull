// Product preview. The live backend still selects one of three prizes equally.
export const plannedTiers = [
  { name: 'Spark', probability: 70, minCents: 40, maxCents: 49, color: '#b9e7ff' },
  { name: 'Orbit', probability: 20, minCents: 50, maxCents: 64, color: '#64caff' },
  { name: 'Nova', probability: 8, minCents: 65, maxCents: 79, color: '#ffe17a' },
  { name: 'Eclipse', probability: 2, minCents: 80, maxCents: 95, color: '#fff2be' },
] as const;
