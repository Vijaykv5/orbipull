// Odds version 1 of the paid program. The machine reads its actual tier from the settled ticket.
export const plannedTiers = [
  { name: 'Spark', probability: 70, minCents: 40, maxCents: 49, color: '#50e5ee' },
  { name: 'Orbit', probability: 20, minCents: 50, maxCents: 64, color: '#329cff' },
  { name: 'Nova', probability: 8, minCents: 65, maxCents: 79, color: '#db65f9' },
  { name: 'Eclipse', probability: 2, minCents: 80, maxCents: 95, color: '#edc65e' },
] as const;
