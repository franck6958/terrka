import { NextResponse } from "next/server";
import { createUtilisateur, type NewUtilisateurInput } from "@/lib/queries";
import { genererMotDePasseProvisoire, getSessionUser, hashPassword } from "@/lib/auth";
import { ROLE_LABEL } from "@/lib/status";

export const dynamic = "force-dynamic";

// Crée un compte utilisateur (BF-02). Réservé au super-administrateur, qui reçoit
// le mot de passe provisoire une seule fois et le transmet à la personne.
export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    if (!session) return NextResponse.json({ error: "Non authentifié." }, { status: 401 });
    if (session.role !== "super-admin") {
      return NextResponse.json({ error: "Réservé au super-administrateur." }, { status: 403 });
    }

    const body = (await req.json()) as Partial<NewUtilisateurInput>;
    if (!body.nom || !body.email || !body.role) {
      return NextResponse.json({ error: "Nom, e-mail et rôle sont requis." }, { status: 400 });
    }
    if (!Object.hasOwn(ROLE_LABEL, body.role)) {
      return NextResponse.json({ error: "Rôle invalide." }, { status: 400 });
    }
    const motDePasseProvisoire = genererMotDePasseProvisoire();
    const utilisateur = await createUtilisateur(
      { nom: body.nom, email: body.email.trim().toLowerCase(), role: body.role },
      await hashPassword(motDePasseProvisoire)
    );
    return NextResponse.json({ utilisateur, motDePasseProvisoire }, { status: 201 });
  } catch (err) {
    console.error("POST /api/utilisateurs", err);
    // Violation de contrainte d'unicité de l'e-mail.
    const message =
      err instanceof Error && /unique|duplicate/i.test(err.message)
        ? "Un compte avec cet e-mail existe déjà."
        : "Erreur lors de la création du compte.";
    const status = message.includes("existe déjà") ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
