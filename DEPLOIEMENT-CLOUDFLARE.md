# EasyTransport — audit et déploiement Cloudflare Pages

## Contenu
- `index.html` : point d'entrée de la PWA.
- `App.js` : application React et appels Supabase REST/RPC.
- `service-worker.js` : cache réseau/hors-ligne.
- `manifest.json` et `icons/` : installation PWA.
- `_headers` : en-têtes de sécurité HTTP pour Cloudflare Pages.

## Déploiement Cloudflare Pages (site statique)
1. Décompresser l'archive révisée.
2. Dans Cloudflare Dashboard, ouvrir **Workers & Pages → Create → Pages → Upload assets** (ou connecter un dépôt Git).
3. Pour un déploiement direct, téléverser le contenu du dossier à la racine, pas le dossier parent.
4. Aucun build command n'est nécessaire pour cette version statique. Le répertoire de sortie est la racine (`/`).
5. Tester le site sur l'URL `*.pages.dev`, puis associer le domaine personnalisé.
6. Vérifier la PWA : HTTPS, manifest, icônes et service worker.

## Configuration Supabase indispensable
L'application utilise un projet Supabase configuré dans `App.js`. La clé `anon` est une clé publique destinée au navigateur : elle ne doit jamais être remplacée par une clé `service_role`.

Avant la mise en production, vérifier dans Supabase :
- RLS activé sur toutes les tables exposées par l'API REST ;
- politiques minimales pour `routes`, `trips`, `reservations` et `lifetime_stats` ;
- fonctions RPC `signup_admin`, `login_admin`, `admin_account_exists` et toutes les fonctions `admin_*` ;
- création du premier administrateur atomique (contrainte unique/transaction) et refus systématique des créations suivantes ;
- fonctions sensibles en `SECURITY DEFINER` avec `search_path` fixe, droits d'exécution révoqués à `PUBLIC` lorsque nécessaire ;
- vérification d'identité/autorisation côté SQL pour chaque opération administrative ;
- mots de passe hachés avec une fonction cryptographique adaptée, jamais stockés en clair ;
- limitation de tentatives de connexion et journalisation des opérations sensibles.

## Limite de cet audit
L'archive ne contient pas les migrations SQL, les définitions des fonctions RPC ni les politiques RLS. Leur sécurité et leur compatibilité ne peuvent donc pas être certifiées à partir du frontend seul. Il faut exporter ces éléments depuis Supabase pour terminer l'audit backend.
