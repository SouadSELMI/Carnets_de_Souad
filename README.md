# Les carnets de Souad

Site statique HTML/CSS/JavaScript hébergeable sur GitHub Pages, avec Supabase pour l'authentification, la base de données et la fonction PDF.

## 1. Créer le projet Supabase

1. Crée un projet sur https://supabase.com.
2. Dans **Project Settings > API**, récupère l'URL du projet et la clé publishable.
3. Colle-les dans `js/config.js`.
4. Dans **Authentication > Providers > Email**, active la confirmation d'adresse e-mail.
5. Dans **Authentication > URL Configuration**, configure l'URL GitHub Pages comme Site URL et Redirect URL. Exemple : `https://TON-PSEUDO.github.io/TON-DEPOT/`.
6. Dans **SQL Editor**, exécute le contenu de `supabase/schema.sql`.

## 2. Créer ton compte administrateur

1. Lance le site et inscris-toi avec ton adresse.
2. Confirme l'adresse e-mail depuis le message reçu.
3. Dans Supabase > Authentication > Users, copie l'UUID de ton utilisateur.
4. Dans SQL Editor, exécute :
   ```sql
   update public.profiles
   set is_admin = true
   where id = 'COLLER-ICI-TON-UUID';
   ```
5. Déconnecte-toi puis reconnecte-toi. Le formulaire de publication apparaîtra.

Ne donne jamais le rôle administrateur à un compte membre ordinaire.

## 3. Déployer la fonction PDF

Installe la CLI Supabase, connecte-la à ton compte puis, depuis le dossier du projet :

```bash
supabase login
supabase link --project-ref TON_PROJECT_REF
supabase functions deploy recipe-pdf
```

La fonction exige un JWT utilisateur et utilise les politiques RLS pour ne renvoyer que les recettes publiées. Ne désactive pas la vérification JWT de cette fonction.

## 4. Publier sur GitHub Pages

1. Crée un dépôt GitHub, par exemple `les-carnets-de-souad`.
2. Ajoute tous les fichiers de ce dossier à la racine du dépôt.
3. Va dans **Settings > Pages**.
4. Choisis **Deploy from a branch**, branche `main`, dossier `/ (root)`.
5. Enregistre. GitHub Pages publiera le site à l'adresse indiquée dans les paramètres.

## 5. Ajouter tes recettes

Connecte-toi avec ton compte administrateur. Le formulaire **Publier une recette** permet d'ajouter :
- le titre ;
- le pays ;
- la catégorie sucrée ou salée ;
- le temps de préparation ;
- une URL d'image facultative ;
- la description ;
- les ingrédients (un par ligne) ;
- les étapes (une par ligne).

Les recettes publiées apparaissent automatiquement dans le catalogue.

## 6. Limites et sécurité à connaître

- La clé publishable/anon dans `js/config.js` est publique par conception. La sécurité dépend des politiques RLS.
- Ne mets jamais une clé `service_role`, `secret` ou un mot de passe de base de données dans le code du navigateur ou GitHub.
- Le rôle admin est attribué uniquement depuis le SQL Editor. Les membres ne peuvent pas s'auto-promouvoir avec les politiques fournies.
- Le PDF est produit par une Edge Function qui vérifie l'identité. Les données recette sont publiques, mais l'endpoint PDF exige un utilisateur connecté.
- Le PDF initial utilise les polices PDF standard et remplace certains caractères non pris en charge. Une prochaine évolution pourra intégrer une police Unicode pour conserver tous les accents et caractères arabes.
- Configure un SMTP personnalisé avant une utilisation réelle à grande échelle : le service e-mail de test Supabase est limité.
- Cette version est un socle de départ. Avant une mise en production, teste les règles RLS, les parcours d'inscription, la récupération de mot de passe et les cas d'erreur.

## 7. Pistes de tests

| Parcours | Cas nominal | Cas négatif |
|---|---|---|
| Inscription | E-mail valide, mot de passe conforme | E-mail invalide, mot de passe trop court |
| Confirmation | Lien reçu et validé | Compte non confirmé |
| Connexion | Identifiants corrects | Mot de passe erroné |
| Catalogue | Recettes publiées visibles | Aucune recette pour les filtres |
| Filtrage | Pays + catégorie | Combinaison sans résultat |
| PDF | Utilisateur connecté | Appel Edge Function sans JWT : 401 |
| Administration | Admin publie | Membre tente INSERT : refus RLS |
| API | Lecture publique des recettes publiées | Modification par visiteur : refus RLS |

## Structure

```text
les-carnets-de-souad/
├── index.html
├── css/style.css
├── js/config.js
├── js/app.js
└── supabase/
    ├── schema.sql
    └── functions/recipe-pdf/index.ts
```
