# Easy Transport Gabon

Plateforme de réservation de billets de bus et d'envoi de colis, reliée à Supabase (projet `easytransport`). Fichiers statiques : aucun outil de build.

## Mise en ligne
Glissez le contenu du zip sur Cloudflare Pages (ou Netlify, Vercel). `config.js` contient l'adresse du projet Supabase et sa clé publique (conçue pour être visible dans le navigateur) ; `support_wa` peut recevoir le numéro WhatsApp de l'assistance (format international sans +, par exemple 241XXXXXXXX).

## Réglages Supabase à faire une fois
1. Authentication, Users : créer le compte du propriétaire, puis celui de l'associée (e-mail, mot de passe, confirmation automatique). Les inscrire ensuite comme administrateurs (table `admin_users`).
2. Authentication, Sign In / Providers : garder les inscriptions ouvertes (les transporteurs s'inscrivent eux-mêmes). Décider si l'e-mail doit être confirmé.
3. Authentication, URL Configuration : renseigner l'adresse du site déployé comme « Site URL » et l'ajouter aux « Redirect URLs » (indispensable pour le lien « mot de passe oublié »).
4. E-mails de réinitialisation : le service d'e-mail par défaut de Supabase est limité (surtout prévu pour les tests). Pour des transporteurs réels, brancher un service d'envoi (SMTP) dans Authentication, SMTP Settings.

## Fonctionnement
- Voyageur : recherche, jauge de remplissage, réservation sans compte, billet avec QR code, annulation, alerte « prévenez-moi », fret avec code de suivi. Aucun frais au départ ; après le seuil d'utilisateurs fixé par l'administrateur, une commission par réservation s'applique.
- Paiement : le billet et le fret se règlent au guichet du transporteur. Le paiement direct par Mobile Money sera ajouté quand un prestataire de paiement (Airtel Money, Moov Money) sera raccordé.
- Transporteur : inscription, abonnement mensuel, lignes, voyages (point d'embarquement, tarif fret), validation des billets et colis par code ou QR, vente au guichet avec reçu, historique et export CSV.
- Administration : accès caché. Trois touches rapides sur le logo en haut de page ouvrent la connexion (e-mail et mot de passe), réservée aux comptes de la table `admin_users`. Transporteurs, abonnements (enregistrement manuel des paiements), utilisateurs, commissions, réglages, ajout d'administrateurs.
- Notifications : sonnerie, vibration et bannière dans l'application ouverte. L'envoi par WhatsApp ou SMS sera activé avec un prestataire de messages.
