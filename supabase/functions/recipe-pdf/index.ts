// Edge Function : PDF réservé aux utilisateurs authentifiés.
// Déploiement : supabase functions deploy recipe-pdf
// La fonction valide le JWT, puis lit une recette publiée avec le client utilisateur.
// Le PDF est assemblé côté fonction ; aucune clé secrète n'est exposée au navigateur.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { PDFDocument, StandardFonts } from "https://esm.sh/pdf-lib@1.17.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Méthode non autorisée" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Authentification requise" }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json({ error: "Session invalide" }, 401);

  let body: { recipe_id?: string };
  try { body = await req.json(); } catch { return json({ error: "Corps JSON invalide" }, 400); }
  if (!body.recipe_id) return json({ error: "recipe_id obligatoire" }, 400);

  const { data: recipe, error } = await userClient
    .from("recipes")
    .select("title,country,category,description,preparation_time,ingredients,steps")
    .eq("id", body.recipe_id)
    .eq("is_published", true)
    .single();

  if (error || !recipe) return json({ error: "Recette introuvable" }, 404);

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const margin = 48;
  const maxWidth = 595.28 - margin * 2;
  let y = 790;

  const write = (text: string, size = 11, font = regular, color = { r: 0.16, g: 0.25, b: 0.21 }) => {
    const words = String(text ?? "").replace(/[^\x20-\xFF]/g, "?").split(/\s+/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && line) {
        page.drawText(line, { x: margin, y, size, font, color });
        y -= size + 5;
        line = word;
      } else line = candidate;
    }
    if (line) { page.drawText(line, { x: margin, y, size, font, color }); y -= size + 7; }
  };

  write("LES CARNETS DE SOUAD", 10, bold, { r: 0.72, g: 0.40, b: 0.29 });
  y -= 12;
  write(recipe.title, 23, bold);
  write(`${recipe.country} · ${recipe.category} · ${recipe.preparation_time || "Durée non précisée"}`, 10);
  y -= 8;
  write("Présentation", 14, bold);
  write(recipe.description, 11);
  y -= 8;
  write("Ingrédients", 14, bold);
  for (const item of (recipe.ingredients || [])) write(`• ${item}`, 11);
  y -= 8;
  write("Préparation", 14, bold);
  for (let i = 0; i < (recipe.steps || []).length; i++) write(`${i + 1}. ${recipe.steps[i]}`, 11);
  page.drawText("Les carnets de Souad", { x: margin, y: 35, size: 9, font: regular, color: { r: 0.5, g: 0.5, b: 0.5 } });

  const bytes = await pdf.save();
  const base64 = btoa(String.fromCharCode(...bytes));
  return json({ pdf_base64: base64, filename: "recette-souad.pdf" }, 200);
});

function json(body: unknown, status: number) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
