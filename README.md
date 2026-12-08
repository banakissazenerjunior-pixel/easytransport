# Easy Transport Gabon (version démonstration)

PWA de billets de bus et de fret. Les données restent sur l'appareil : aucun compte à créer, aucune confirmation à faire.

## Mise en ligne
Glissez le contenu du zip sur Cloudflare Pages, Netlify ou Vercel (ou ouvrez `index.html` dans Spck).

## Modèle économique
Abonnement mensuel payé par le transporteur. Au départ, le voyageur réserve gratuitement et paie seulement le prix du billet (ou du fret). Dès que le nombre d'utilisateurs (numéros de téléphone distincts ayant réservé en ligne) atteint un seuil, une commission de 100 FCFA par réservation de billet s'ajoute pour le voyageur, non remboursée en cas d'annulation. Le seuil (500, valeur d'exemple) et la commission se règlent dans l'espace Administration. Un transporteur dont l'abonnement expire n'apparaît plus dans les recherches.
Le prix de l'abonnement (20 000 FCFA par mois, valeur d'exemple à ajuster) et les jours offerts à l'inscription (30) se règlent dans l'espace Administration.

## Pour tester
- Des transporteurs, lignes et voyages de démonstration sont déjà chargés pour les 7 prochains jours.
- Client : départs avec jauge de remplissage, réservation, paiement Mobile Money simulé (PIN de 4 chiffres au choix), billet avec QR code, envoi WhatsApp, annulation sous 2 h (90 % du billet remboursé).
- Alerte de trajet : si une recherche ne donne rien (ou que tout est complet), le client laisse son numéro et il est prévenu dès qu'un départ s'ouvre (pastille sur « Mes billets », bandeau sur l'accueil, sonnerie, vibration, bannière et notification du navigateur si autorisée (bouton « Tester le son » et bouton de démonstration pour simuler l'ouverture d'un départ) ; aucun vrai message WhatsApp ou SMS n'est envoyé dans la démo).
- Fret : onglet Colis. Recherche d'un départ avec fret, déclaration du colis, paiement, code de suivi COL-XXXXXX avec QR. Un message écrit (« Bonjour monsieur/madame … vous a envoyé un colis de type … code de retrait à présenter au guichet ») s'envoie au destinataire par WhatsApp, par SMS classique, ou se copie. Le transporteur fait avancer le colis (embarqué, arrivé, remis) et le client suit son statut.
- Transporteur (aucun son, uniquement des indications visuelles : bandeau « nouvelles réservations » et marqueur « Nouveau ») : « Entrer avec le compte démo » (060000001 / demo), ou créer un compte. Abonnement, validation d'un billet ou d'un colis par son code ou le contenu du QR, vente au guichet en espèces avec reçu, historique des réservations (filtres, recherche, export CSV), point d'embarquement et tarif fret par voyage.
- Administration : lien en bas de page, accès libre. Transporteurs inscrits, abonnements actifs, revenus d'abonnements, réglages de l'abonnement, suspension d'un transporteur. Un bouton remet les données de démo à zéro.

## Version réelle
Le dossier `version-reelle/` contient l'ancienne version reliée à Supabase (avant l'abonnement, le fret et les alertes). Elle sera à mettre à jour au moment du passage en réel.
