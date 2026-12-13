"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { PageLayout } from "@/components/layout/page-layout";
import {
  CATEGORY_LABELS,
  CATEGORY_COLORS,
  type Category,
  CATEGORIES
} from "@/lib/categories";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { ROUTES } from "@/lib/routes";
import { isActiveInMonth, monthIndexOf } from "@/lib/credits";
import { EndingsTimeline } from "@/components/credits/credit-insights";
import { MonthComparison } from "@/components/stats/month-comparison";
import { SpendingWatch } from "@/components/stats/spending-watch";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PieChart,
  Plus,
  Check,
  Banknote,
  ChevronDown,
  ChevronUp,
  Pencil,
} from "lucide-react";

type Prelevement = {
  id: number;
  title: string;
  day: number;
  amount: number;
  category: string;
  completed: boolean;
  endDate?: string | null;
  totalAmount?: number | null;
};

type CategoryStats = {
  category: Category;
  label: string;
  color: string;
  total: number;
  count: number;
  percentage: number;
  items: Prelevement[];
};

export default function StatsPage() {
  const [prelevements, setPrelevements] = useState<Prelevement[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedCategory, setExpandedCategory] = useState<Category | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const response = await fetch("/api/prelevements");
      const data = await response.json();
      setPrelevements(data);
    } catch (error) {
      console.error("Failed to fetch prelevements:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const addQuickPrelevement = async (
    title: string,
    amount: number,
    day: number,
    category: string,
    showInList = true
  ) => {
    try {
      const response = await fetch("/api/prelevements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, amount, day, category, showInList }),
      });
      if (response.ok) {
        await fetchData();
      }
    } catch (error) {
      console.error("Failed to add prelevement:", error);
    }
  };

  /** Crée (id = null) ou modifie un revenu ; les revenus sont stockés en montant négatif */
  const saveRevenu = async (id: number | null, title: string, amount: number, day: number) => {
    if (id === null) {
      await addQuickPrelevement(title, -Math.abs(amount), day, "revenu", false);
      return;
    }
    try {
      const response = await fetch(`/api/prelevements/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, amount: -Math.abs(amount), day }),
      });
      if (response.ok) await fetchData();
    } catch (error) {
      console.error("Failed to update revenu:", error);
    }
  };

  const stats = useMemo(() => {
    // Les crédits terminés (ou pas encore commencés) ne comptent pas ce mois-ci
    const currentMonth = monthIndexOf(new Date());
    const withCategory = prelevements.filter(p => isActiveInMonth(p, currentMonth)).map(p => ({
      ...p,
      category: p.category || "autre"
    }));

    const depenses = withCategory.filter(p => p.amount > 0);
    const revenus = withCategory.filter(p => p.amount < 0);

    const totalDepenses = depenses.reduce((sum, p) => sum + p.amount, 0);
    const totalRevenus = Math.abs(revenus.reduce((sum, p) => sum + p.amount, 0));
    const solde = totalRevenus - totalDepenses;

    const categoryStats: CategoryStats[] = CATEGORIES
      .filter(cat => cat !== "revenu")
      .map(category => {
        const items = depenses.filter(p => p.category === category);
        const total = items.reduce((sum, p) => sum + p.amount, 0);
        return {
          category,
          label: CATEGORY_LABELS[category],
          color: CATEGORY_COLORS[category],
          total,
          count: items.length,
          percentage: totalDepenses > 0 ? (total / totalDepenses) * 100 : 0,
          items,
        };
      })
      .filter(stat => stat.count > 0)
      .sort((a, b) => b.total - a.total);

    return {
      totalDepenses,
      totalRevenus,
      solde,
      categoryStats,
      revenus,
    };
  }, [prelevements]);

  if (loading) {
    return (
      <PageLayout activeTab="stats">
        <div className="flex items-center justify-center py-20">
          <div className="size-8 border-2 border-accent-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </PageLayout>
    );
  }

  return (
    <PageLayout activeTab="stats">
      <div className="max-w-lg mx-auto py-6 space-y-6">
        {/* Page Title */}
        <h1 className="text-2xl font-bold">Statistiques</h1>

        <MonthComparison prelevements={prelevements} />

        <SpendingWatch />

        {/* Reste à vivre - Hero card */}
        <div
          className={cn(
            "relative overflow-hidden p-6",
            "bg-card rounded-2xl",
            "border border-border",
          )}
        >
          <div
            className={cn(
              "absolute inset-0 opacity-10",
              stats.solde >= 0
                ? "bg-gradient-to-br from-green-500 to-emerald-600"
                : "bg-gradient-to-br from-red-500 to-rose-600"
            )}
          />
          <div className="relative">
            <div className="flex items-center gap-3 mb-3">
              <div
                className={cn(
                  "flex items-center justify-center",
                  "size-12 rounded-full",
                  stats.solde >= 0 ? "bg-green-500/20" : "bg-red-500/20"
                )}
              >
                <Wallet className={cn("size-6", stats.solde >= 0 ? "text-green-400" : "text-red-400")} />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Reste à vivre</p>
                <p className={cn(
                  "text-3xl font-bold tracking-tight",
                  stats.solde >= 0 ? "text-green-400" : "text-red-400"
                )}>
                  {stats.solde >= 0 ? "+" : ""}{stats.solde.toFixed(2)} €
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between text-sm text-muted-foreground pt-3 border-t border-border/50">
              <span>Revenus: <span className="text-green-400 font-medium">{stats.totalRevenus.toFixed(2)} €</span></span>
              <span>Dépenses: <span className="text-red-400 font-medium">{stats.totalDepenses.toFixed(2)} €</span></span>
            </div>
          </div>
        </div>

        {/* Revenus : modifier ou ajouter (salaire, titres-restaurant...) */}
        <RevenusEditor revenus={stats.revenus} totalRevenus={stats.totalRevenus} onSave={saveRevenu} />

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-4">
          <SummaryCard
            icon={<TrendingDown className="size-5" />}
            iconBg="bg-red-500/20"
            iconColor="text-red-400"
            label="Dépenses"
            value={stats.totalDepenses}
            valueColor="text-red-400"
          />
          <SummaryCard
            icon={<TrendingUp className="size-5" />}
            iconBg="bg-green-500/20"
            iconColor="text-green-400"
            label="Revenus"
            value={stats.totalRevenus}
            valueColor="text-green-400"
          />
        </div>

        {/* Pie Chart Section */}
        {stats.categoryStats.length > 0 && (
          <div
            className={cn(
              "p-4",
              "bg-card rounded-xl",
              "border border-border"
            )}
          >
            <div className="flex items-center gap-2 mb-4">
              <PieChart className="size-5 text-accent-primary" />
              <h2 className="font-semibold">Répartition des dépenses</h2>
            </div>

            <div className="flex items-center gap-6">
              <div
                className="size-32 rounded-full flex-shrink-0"
                style={{
                  background: generateConicGradient(stats.categoryStats),
                }}
              />
              <div className="flex-1 space-y-2">
                {stats.categoryStats.slice(0, 6).map(stat => (
                  <div key={stat.category} className="flex items-center gap-2">
                    <div
                      className="size-3 rounded-full flex-shrink-0"
                      style={{ backgroundColor: stat.color }}
                    />
                    <span className="text-sm text-muted-foreground truncate flex-1">
                      {stat.label}
                    </span>
                    <span className="text-sm font-medium">
                      {stat.percentage.toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Fins de prélèvements */}
        <div className="bg-card rounded-2xl border border-border p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Prochaines fins de prélèvements</h2>
            <Link href={ROUTES.CREDITS} className="text-sm text-accent-primary font-medium">
              Tout voir
            </Link>
          </div>
          <EndingsTimeline prelevements={prelevements} limit={4} />
        </div>

        {/* Category Breakdown */}
        <div>
          <h2 className="font-semibold mb-4">Détail par catégorie</h2>
          <div className="flex flex-col gap-3">
            {stats.categoryStats.map(stat => (
              <CategoryCard
                key={stat.category}
                stat={stat}
                isExpanded={expandedCategory === stat.category}
                onToggle={() => setExpandedCategory(
                  expandedCategory === stat.category ? null : stat.category
                )}
              />
            ))}

            {/* Revenus section */}
            {stats.revenus.length > 0 && (
              <RevenusCard revenus={stats.revenus} totalRevenus={stats.totalRevenus} />
            )}
          </div>
        </div>
      </div>
    </PageLayout>
  );
}

// Helper function to generate conic gradient for pie chart
function generateConicGradient(stats: CategoryStats[]): string {
  if (stats.length === 0) return "#374151";

  let currentAngle = 0;
  const gradientParts = stats.map(stat => {
    const startAngle = currentAngle;
    const endAngle = currentAngle + (stat.percentage * 3.6);
    currentAngle = endAngle;
    return `${stat.color} ${startAngle}deg ${endAngle}deg`;
  });

  return `conic-gradient(${gradientParts.join(", ")})`;
}

// Summary Card Component
type SummaryCardProps = {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  label: string;
  value: number;
  valueColor: string;
};

function SummaryCard({ icon, iconBg, iconColor, label, value, valueColor }: SummaryCardProps) {
  return (
    <div
      className={cn(
        "p-4",
        "bg-card rounded-xl",
        "border border-border"
      )}
    >
      <div className={cn("flex items-center justify-center size-10 rounded-full mb-3", iconBg, iconColor)}>
        {icon}
      </div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("text-xl font-bold", valueColor)}>
        {value.toFixed(2)} €
      </p>
    </div>
  );
}

// Revenus : liste modifiable + ajout
type RevenuForm = { title: string; amount: string; day: string };

function RevenusEditor({
  revenus,
  totalRevenus,
  onSave,
}: {
  revenus: Prelevement[];
  totalRevenus: number;
  onSave: (id: number | null, title: string, amount: number, day: number) => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  // id du revenu en cours de modification, "new" pour un ajout
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [form, setForm] = useState<RevenuForm>({ title: "", amount: "", day: "1" });
  const [saving, setSaving] = useState(false);

  const startEdit = (item: Prelevement) => {
    setEditing(item.id);
    setForm({ title: item.title.trim(), amount: String(Math.abs(item.amount)), day: String(item.day) });
  };
  const startNew = () => {
    setEditing("new");
    setForm({ title: "Salaire", amount: "", day: "1" });
  };

  const submit = async () => {
    const amount = Number.parseFloat(form.amount.replace(",", "."));
    const day = Number.parseInt(form.day);
    if (!form.title.trim() || isNaN(amount) || amount <= 0 || isNaN(day) || day < 1 || day > 31) return;
    setSaving(true);
    await onSave(editing === "new" ? null : editing, form.title.trim(), amount, day);
    setSaving(false);
    setEditing(null);
  };

  const formFields = (
    <div className="space-y-2 rounded-xl bg-bg-tertiary/60 p-3">
      <Input
        placeholder="Nom (ex : Salaire, Titres-restaurant)"
        value={form.title}
        onChange={(e) => setForm({ ...form, title: e.target.value })}
        className="h-9 text-sm"
      />
      <div className="grid grid-cols-2 gap-2">
        <Input
          type="number"
          inputMode="decimal"
          step="0.01"
          placeholder="Montant (€)"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          className="h-9 text-sm"
        />
        <Input
          type="number"
          min="1"
          max="31"
          placeholder="Jour du mois"
          value={form.day}
          onChange={(e) => setForm({ ...form, day: e.target.value })}
          className="h-9 text-sm"
        />
      </div>
      <div className="flex gap-2">
        <Button onClick={submit} disabled={saving} size="sm" className="h-9 flex-1 text-sm">
          <Check className="mr-1 size-3" />
          Enregistrer
        </Button>
        <Button onClick={() => setEditing(null)} variant="outline" size="sm" className="h-9 text-sm">
          Annuler
        </Button>
      </div>
    </div>
  );

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 p-4 transition-colors hover:bg-bg-tertiary/50"
      >
        <div className="flex size-10 items-center justify-center rounded-full bg-green-500/20">
          <Banknote className="size-5 text-green-400" />
        </div>
        <div className="flex-1 text-left">
          <p className="text-sm font-medium">Salaire & revenus</p>
          <p className="text-xs font-medium text-green-400">
            {revenus.length > 0 ? `+${totalRevenus.toFixed(0)} € par mois` : "Ajouter"}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="size-4 text-muted-foreground" />
        ) : (
          <ChevronDown className="size-4 text-muted-foreground" />
        )}
      </button>

      {expanded && (
        <div className="space-y-2 border-t border-border p-3">
          {revenus.map((item) =>
            editing === item.id ? (
              <div key={item.id}>{formFields}</div>
            ) : (
              <button
                key={item.id}
                type="button"
                onClick={() => startEdit(item)}
                className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-bg-tertiary/50"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{item.title.trim()}</p>
                  <p className="text-xs text-muted-foreground">le {item.day} du mois</p>
                </div>
                <span className="text-sm font-semibold tabular-nums text-green-400">
                  +{Math.abs(item.amount).toFixed(2)} €
                </span>
                <Pencil className="size-3.5 text-muted-foreground" />
              </button>
            )
          )}

          {editing === "new" ? (
            formFields
          ) : (
            <button
              type="button"
              onClick={startNew}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-medium text-accent-primary"
            >
              <Plus className="size-4" /> Ajouter un revenu
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// Revenus Card Component
function RevenusCard({ revenus, totalRevenus }: { revenus: Prelevement[]; totalRevenus: number }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div
      className={cn(
        "bg-card rounded-xl",
        "border border-border",
        "overflow-hidden"
      )}
    >
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="w-full p-4 flex items-center gap-3 hover:bg-bg-tertiary/50 transition-colors"
      >
        <div
          className="size-10 rounded-full flex items-center justify-center"
          style={{ backgroundColor: `${CATEGORY_COLORS.revenu}20` }}
        >
          <TrendingUp className="size-5" style={{ color: CATEGORY_COLORS.revenu }} />
        </div>
        <div className="flex-1 text-left">
          <p className="font-medium">{CATEGORY_LABELS.revenu}</p>
          <p className="text-sm text-muted-foreground">
            {revenus.length} entrée{revenus.length > 1 ? "s" : ""}
          </p>
        </div>
        <p className="text-lg font-semibold text-green-400">
          +{totalRevenus.toFixed(2)} €
        </p>
      </button>
      {expanded && (
        <div className="border-t border-border px-4 pb-4">
          <div className="pt-3 space-y-2">
            {revenus.map(item => (
              <div key={item.id} className="flex items-center justify-between py-1">
                <span className="text-sm text-muted-foreground">{item.title}</span>
                <span className="text-sm font-medium text-green-400">
                  +{Math.abs(item.amount).toFixed(2)} €
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Category Card Component
type CategoryCardProps = {
  stat: CategoryStats;
  isExpanded: boolean;
  onToggle: () => void;
};

function CategoryCard({ stat, isExpanded, onToggle }: CategoryCardProps) {
  return (
    <div
      className={cn(
        "bg-card rounded-xl",
        "border border-border",
        "overflow-hidden"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 flex items-center gap-3 hover:bg-bg-tertiary/50 transition-colors"
      >
        <div
          className="size-10 rounded-full flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${stat.color}20` }}
        >
          <div
            className="size-4 rounded-full"
            style={{ backgroundColor: stat.color }}
          />
        </div>
        <div className="flex-1 text-left">
          <p className="font-medium">{stat.label}</p>
          <p className="text-sm text-muted-foreground">
            {stat.count} prélèvement{stat.count > 1 ? "s" : ""} • {stat.percentage.toFixed(1)}%
          </p>
        </div>
        <div className="flex items-center gap-2">
          <p className="text-lg font-semibold">
            {stat.total.toFixed(2)} €
          </p>
          {isExpanded ? (
            <ChevronUp className="size-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="size-4 text-muted-foreground" />
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="border-t border-border px-4 pb-4">
          <div className="pt-3 space-y-2">
            {stat.items.map(item => (
              <div key={item.id} className="flex items-center justify-between py-1">
                <span className="text-sm text-muted-foreground">{item.title}</span>
                <span className="text-sm font-medium">{item.amount.toFixed(2)} €</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
