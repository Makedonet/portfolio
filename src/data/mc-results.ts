// Показатели кейса, подтверждённые Максимом 17 декабря 2026 года.
export const mcResults = {
  leads: 24,
  potentialProfitMln: 300,
  asOf: "17 декабря 2026 года",
} as const;

export const mcProfit = `${mcResults.potentialProfitMln}+ млн ₽`;
export const mcResultNote = `По состоянию на ${mcResults.asOf}. ${mcProfit} — оценка потенциальной прибыли, если заявки перейдут в сделки, а не фактическая прибыль или выручка.`;
