# Carnet d'entretien QR — démonstration (type D)

Démo pour ABE Climatisation, préparée par TagVolt Agency. Données fictives uniquement.

- `/qrcode/` présentation pour André
- `/qrcode/a/?id=ABE-0412` page que voit le client au scan
- `/qrcode/tech/` espace technicien (scan caméra avec jsQR, activation d'étiquette vierge, rapport)
- `/qrcode/tableau/` tableau de bord (entretiens à venir, rappels, demandes)
- `/qrcode/etiquettes/` étiquettes imprimables (3 × 2 po et mini 1,5 po)

Tout est statique. Les données de base sont dans `assets/qr-data.js` (dates relatives à aujourd'hui) ;
les actions faites pendant la démo restent dans le localStorage du navigateur (bouton « Réinitialiser la démo »).

Pour la version réelle : base MySQL/PostgreSQL hébergée au Canada, comptes techniciens, journal,
sauvegardes, envoi réel des textos et courriels. Ne pas réutiliser le stockage local de la démo.

jsQR 1.4.0 (Apache 2.0) dans `assets/vendor/`.
