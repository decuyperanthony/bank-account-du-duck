"use client";

import { useMemo } from "react";
import { TrendingDown } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  formatEuro,
  formatMonth,
  getProjection,
  getUpcomingEndings,
  monthIndexOf,
  type InstallmentSource,
} from "@/lib/credits";

/** Frise "ce qui se libère" : prélèvements qui s'arrêtent, mois par mois */
export const EndingsTimeline = ({
  prelevements,
  limit,
}: {
  prelevements: InstallmentSource[];
  limit?: number;
}) => {
  const groups = useMemo(() => getUpcomingEndings(prelevements), [prelevements]);
  const shown = limit ? groups.slice(0, limit) : groups;
  const currentMonth = monthIndexOf(new Date());

  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Aucune fin de prélèvement prévue. Ajoute une date de dernière échéance à tes crédits pour
        les voir ici.
      </p>
    );
  }

  let cumulative = 0;
  return (
    <ol className="relative space-y-4 border-l border-border pl-5">
      {shown.map((g) => {
        cumulative += g.freedAmount;
        const inMonths = g.freedMonth - currentMonth;
        return (
          <li key={g.freedMonth} className="relative">
            <span className="absolute -left-[26px] top-1 size-3 rounded-full bg-success ring-4 ring-background" />
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-semibold">Dès {formatMonth(g.freedMonth)}</p>
              <p className="text-sm font-semibold text-success tabular-nums">
                −{formatEuro(g.freedAmount, 2)}/mois
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {inMonths <= 1 ? "le mois prochain" : `dans ${inMonths} mois`} · cumul libéré{" "}
              {formatEuro(cumulative)}/mois
            </p>
            <ul className="mt-1.5 space-y-0.5">
              {g.items.map(({ p, info }) => (
                <li key={p.id} className="flex justify-between text-sm">
                  <span className="truncate">
                    {p.title}
                    <span className="text-muted-foreground">
                      {" "}
                      · fin {formatMonth(info.lastMonth, true)}
                    </span>
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatEuro(p.amount, 2)}
                  </span>
                </li>
              ))}
            </ul>
          </li>
        );
      })}
    </ol>
  );
};

/**
 * Ce que tu paieras par mois : un palier à chaque fois que le total change
 * (fin d'un crédit...), avec une barre proportionnelle au montant.
 */
export const PaymentSteps = ({ prelevements }: { prelevements: InstallmentSource[] }) => {
  const steps = useMemo(() => {
    const points = getProjection(prelevements, 36);
    const result: { month: number; expenses: number; installments: number; delta: number }[] = [];
    points.forEach((pt, i) => {
      const prev = points[i - 1];
      if (i === 0 || Math.abs(pt.expenses - prev.expenses) > 0.005) {
        result.push({ ...pt, delta: prev ? pt.expenses - prev.expenses : 0 });
      }
    });
    return result.slice(0, 5);
  }, [prelevements]);

  const max = Math.max(1, ...steps.map((s) => s.expenses));
  const totalDelta = steps[steps.length - 1].expenses - steps[0].expenses;

  return (
    <div className="space-y-4">
      {steps.map((step, i) => (
        <div key={step.month}>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {i === 0 ? "Ce mois-ci" : `Dès ${formatMonth(step.month)}`}
            </p>
            {i > 0 && (
              <span className={cn("text-sm font-medium tabular-nums", step.delta < 0 ? "text-success" : "text-error")}>
                {step.delta < 0 ? "−" : "+"}
                {formatEuro(Math.abs(step.delta))}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-3">
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-bg-tertiary">
              <div
                className="h-full rounded-full bg-accent-primary"
                style={{ width: `${(step.expenses / max) * 100}%` }}
              />
            </div>
            <p className="w-20 text-right text-xl font-bold tabular-nums">{formatEuro(step.expenses)}</p>
          </div>
          {step.installments > 0 && (
            <p className="mt-1 text-xs text-muted-foreground">dont {formatEuro(step.installments)} de crédits</p>
          )}
        </div>
      ))}

      {steps.length === 1 ? (
        <p className="text-sm text-muted-foreground">Aucun changement prévu dans les 3 prochaines années.</p>
      ) : (
        totalDelta < 0 && (
          <p className="flex items-center gap-2 rounded-xl bg-success/10 px-3 py-2 text-sm font-medium text-success">
            <TrendingDown className="size-4 shrink-0" />
            {formatEuro(Math.abs(totalDelta))} de moins par mois d&apos;ici {formatMonth(steps[steps.length - 1].month)}
          </p>
        )
      )}
    </div>
  );
};
