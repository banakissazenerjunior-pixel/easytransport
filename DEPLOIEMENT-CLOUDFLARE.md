# EasyTransport — déploiement Cloudflare Pages

## Contenu
- `index.html` : point d’entrée de la PWA.
- `App.js` : application et appels REST/RPC vers Supabase uniquement.
- `service-worker.js` : cache réseau/hors-ligne.
- `manifest.json` : configuration PWA.
- `_headers` : en-têtes HTTP.

## Base de données utilisée
Le frontend est configuré pour utiliser exclusivement le projet Supabase `oqgcmqfscygatifwexni` (`https://oqgcmqfscygatifwexni.supabase.co`). Aucune connexion Neon n’est utilisée par cette version. La clé intégrée est une clé publique anon ; ne jamais la remplacer par une clé `service_role` ou une clé secrète.

## Déploiement Cloudflare Pages
1. Décompresser l’archive révisée.
2. Dans Cloudflare Dashboard, ouvrir **Workers & Pages → Create → Pages → Upload assets** (ou connecter le dépôt Git).
3. Téléverser le contenu du dossier à la racine, pas le dossier parent.
4. Aucun build command n’est nécessaire pour cette version statique. Le répertoire de sortie est `/`.
5. Tester l’application après déploiement.

## Pré-requis backend avant utilisation
Le projet Supabase doit encore recevoir le schéma SQL compatible avec l’application, les fonctions RPC nécessaires et les politiques RLS correspondantes. Le frontend ne crée pas ces éléments. Les tables principales attendues sont `transporteurs`, `routes`, `trips`, `reservations`, `admin_accounts` et `lifetime_stats`.

Ne pas considérer l’application comme prête pour la production tant que les tables, fonctions RPC, politiques RLS et tests de réservation/connexion/validation n’ont pas été réalisés. Neon n’est pas modifié et peut être conservé comme sauvegarde historique pendant la migration.
