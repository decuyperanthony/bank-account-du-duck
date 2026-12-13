import type { getDb } from "@/db";
import { creditHistory, type Prelevement } from "@/db/schema";
import { getInstallmentInfo, monthIndexOf, monthIndexToInput } from "@/lib/credits";

type Db = ReturnType<typeof getDb>;

/** Range un paiement étalé dans l'historique des crédits (idempotent sur l'id d'origine) */
export const archiveCredit = async (db: Db, p: Prelevement, now: Date = new Date()) => {
  const info = getInstallmentInfo({ ...p, endDate: p.endDate?.toISOString() }, now);
  if (!info) return;
  await db
    .insert(creditHistory)
    .values({
      sourceId: p.id,
      title: p.title.trim(),
      category: p.category,
      day: p.day,
      amount: Math.abs(p.amount),
      borrowedAmount: p.borrowedAmount,
      installments: info.totalCount,
      firstMonth: monthIndexToInput(info.firstMonth),
      lastMonth: monthIndexToInput(info.lastMonth),
      // Supprimé alors qu'il restait des échéances à venir
      endedEarly: info.lastMonth > monthIndexOf(now),
    })
    .onConflictDoNothing({ target: creditHistory.sourceId });
};
