# API – Les carnets de Souad

## 1. Présentation

API du site Les carnets de Souad, développée avec Supabase.

## 2. Technologies

- Supabase Auth : authentification.
- Supabase Database : gestion des recettes et profils.
- Supabase Storage : stockage prévu pour les images.
- Supabase Edge Functions : génération des PDF.

## 3. Tables de la base de données

### profiles

| Champ | Type |
|---|---|
| id | UUID |
| display_name | TEXT |
| is_admin | BOOLEAN |
| created_at | TIMESTAMPTZ |

### recipes

| Champ | Type |
|---|---|
| id | UUID |
| title | TEXT |
| country | TEXT |
| category | TEXT |
| description | TEXT |
| preparation_time | TEXT |
| image_url | TEXT |
| ingredients | JSONB |
| steps | JSONB |
| is_published | BOOLEAN |
| created_by | UUID |
| created_at | TIMESTAMPTZ |

## 4. API REST – Recettes

Base path : `/rest/v1/recipes`

| Méthode | Opération |
|---|---|
| GET | Consulter les recettes publiées |
| POST | Créer une recette |
| PATCH | Modifier une recette |
| DELETE | Supprimer une recette |

Les opérations d'écriture sont réservées aux administrateurs selon les politiques RLS.

## 5. API REST – Profils

Base path : `/rest/v1/profiles`

| Méthode | Opération |
|---|---|
| GET | Consulter son profil |
| PATCH | Modifier son profil |

Chaque utilisateur peut consulter son propre profil.

## 6. API PDF – Edge Function

### Endpoint

`POST /functions/v1/recipe-pdf`

### Authentification

Bearer Token obligatoire.

### Headers

- apikey: clé publique Supabase
- Authorization: Bearer access_token
- Content-Type: application/json

### Body

```json
{
  "recipe_id": "UUID_DE_LA_RECETTE"
}
```

### Réponse HTTP 200

```json
{
  "pdf_base64": "CONTENU_BASE64_DU_PDF",
  "filename": "recette-souad.pdf"
}
```

### Codes HTTP

| Code | Description |
|---|---|
| 200 | PDF généré |
| 400 | Corps JSON invalide ou recipe_id absent |
| 401 | Authentification absente ou invalide |
| 404 | Recette introuvable ou non publiée |
| 405 | Méthode HTTP non autorisée |

### Règles métier

- Utilisateur authentifié obligatoire.
- Seules les recettes publiées sont accessibles.
- Le PDF est généré côté serveur.
- Le PDF est retourné en Base64 dans une réponse JSON.

## 7. Sécurité

- Row Level Security activée sur profiles et recipes.
- Lecture publique limitée aux recettes publiées.
- Écriture des recettes réservée aux administrateurs.
- Les utilisateurs ne peuvent pas s'attribuer le rôle administrateur.
- Génération PDF réservée aux utilisateurs authentifiés.

## 8. Tests API

Les tests Postman devront couvrir :

- Authentification valide et invalide.
- Consultation des recettes.
- Filtrage par pays et catégorie.
- Création d'une recette avec et sans droits.
- Modification et suppression.
- Génération PDF avec et sans authentification.
- Génération PDF pour une recette inexistante ou non publiée.

## 9. Éléments restant à documenter

- Configuration réelle de l'environnement Supabase.
- Paramètres et réponses détaillés de chaque endpoint.
- Configuration du stockage des images.
- Tests et règles de validation des données.
- Collection Postman exportée.

**Version :** 1.0 – Documentation en construction.