# abeclimatisation.com

Site web d'ABE Climatisation Inc. (thermopompes, chauffage, climatisation — Montréal et environs).
Réalisé et maintenu par TagVolt Agency.

## Publication

Chaque envoi sur la branche `main` publie automatiquement le site sur Hostinger
(GitHub Actions + FTP, fichier `.github/workflows/deploy.yml`).

Secrets requis dans le dépôt (Settings → Secrets and variables → Actions) :

| Secret | Valeur |
|---|---|
| `FTP_SERVER` | hôte FTP Hostinger (ex. `ftp.abeclimatisation.com` ou l'IP indiquée dans hPanel) |
| `FTP_USERNAME` | utilisateur du compte FTP dédié |
| `FTP_PASSWORD` | mot de passe de ce compte |

Le compte FTP dédié doit pointer directement sur `public_html` du domaine.
La publication n'efface jamais de fichiers sur le serveur : elle ajoute et remplace seulement.

## Structure

- `index.html` — page d'accueil
- `send-mail.php` — envoi du formulaire de soumission
- `photos/` — photos de chantiers et visuels
- `Logo_marque/` — logos des fabricants
