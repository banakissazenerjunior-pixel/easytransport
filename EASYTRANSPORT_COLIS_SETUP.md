# EasyTransport — module Colis ajouté

Le module client et le guichet ont été ajoutés à `App.js`.

## Parcours intégré dans l'interface

1. L'expéditeur saisit ses coordonnées, celles du destinataire et les villes.
2. L'écran de paiement affiche les frais fixes de 300 FCFA.
3. L'application appelle le backend pour démarrer le paiement.
4. Elle ne présente le ticket définitif qu'après confirmation serveur du paiement.
5. Le ticket permet de partager le code de retrait par WhatsApp ou SMS.
6. Le guichet transmet le code au backend; celui-ci doit valider le retrait une seule fois et déclencher la notification à l'expéditeur.

## Contrats backend requis

La version fournie utilise actuellement une couche Supabase REST/RPC existante. Les fonctions ci-dessous doivent être déployées dans le backend réellement utilisé par l'application. Elles ne sont pas créées automatiquement par le frontend :

- `start_parcel_payment`: enregistre le colis avec statut `pending_payment`, montant `300` et retourne `payment_id` + `payment_url` du prestataire.
- `confirm_parcel_payment`: vérifie le paiement côté serveur auprès du prestataire (ne jamais se fier uniquement à un paramètre URL), puis retourne `payment_status='paid'`, `pickup_code`, référence, villes et données de partage.
- `validate_parcel_pickup_and_notify`: verrouille le colis, refuse les codes inconnus ou déjà utilisés, marque le retrait une seule fois et déclenche une notification SMS/WhatsApp à l'expéditeur.

## Important avant la production

- Le projet fourni pointe encore vers Supabase (`cyofszvdigqyshclvofq`), pas vers Neon. Ne mettez jamais une chaîne de connexion Neon ou une clé `service_role` dans `App.js`.
- Le fournisseur de paiement et ses identifiants serveur ne sont pas présents dans l'archive. Le paiement reste donc bloqué de manière sûre tant que `start_parcel_payment` ne retourne pas une URL réelle.
- Les notifications SMS/WhatsApp nécessitent un fournisseur configuré côté serveur.
- Le bouton de guichet est une interface; l'accès doit être protégé par une authentification guichet et des droits backend avant déploiement public.
- La création du compte Super Admin existante dépend toujours des RPC Supabase déjà présentes (`admin_account_exists`, `signup_admin`). Ce changement n'a pas modifié ni validé ces RPC.
