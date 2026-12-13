import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { creditHistory } from "@/db/schema";

// GET : crédits terminés ou supprimés (plus récent en premier)
export async function GET() {
  try {
    const result = await getDb().select().from(creditHistory).orderBy(desc(creditHistory.lastMonth));
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error fetching credit history:", error);
    // Table pas encore créée : historique vide plutôt qu'une erreur
    return NextResponse.json([]);
  }
}
