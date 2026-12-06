# abeclimatisation.com

Site web d'ABE Climatisation Inc. (thermopompes, climatisation, chauffage, qualité de l'air,
réfrigération — Montréal, Laval, Rive-Sud, Rive-Nord). Réalisé et maintenu par TagVolt Agency.

Type de projet : **A, site vitrine**, avec enregistrement des demandes du site pour le futur CRM
(voir `docs/ARCHITECTURE.md`).

## Structure

```
public/            → contenu publié dans public_html (généré + fichiers statiques)
  assets/css, js, fonts, img/{hero,realisations,services,flotte,marques,logo}
  api/demande.php  → réception des formulaires (courriel + base de données)
  .htaccess, sitemap.xml, robots.txt, 404.html
src/
  build.py         → génère les 24 pages (FR + EN) à partir des gabarits
  templates/       → gabarits Jinja (base, accueil, service, subventions…)
database/
  schema.sql                 → tables `demandes` et `demande_fichiers`
  abe-config.example.php     → modèle de configuration privée (à copier hors de public_html)
docs/              → architecture, éléments à fournir par le client
```

## Modifier le site

1. Les textes sont dans `src/build.py` (services, galerie, titres) et dans `src/templates/`.
   Chaque texte existe en paire `('français', 'English')`.
2. Couleurs et polices : variables en tête de `public/assets/css/style.css`.
3. Régénérer : `pip install jinja2 pillow` puis `python3 src/build.py`.
4. Envoyer sur `main` : la publication se fait automatiquement.

Les taux LogisVert de l'estimateur sont dans `public/assets/js/estimateur.js` (constante `RATES`),
d'après le guide Hydro-Québec v1.11 du 30 novembre 2026. À vérifier à chaque nouvelle version du guide.

## Publication

Chaque envoi sur `main` publie le dossier `public/` sur Hostinger
(GitHub Actions + FTP, `.github/workflows/deploy.yml`). La publication n'efface rien sur le serveur.

Secrets requis (Settings → Secrets and variables → Actions) :

| Secret | Valeur |
|---|---|
| `FTP_SERVER` | hôte FTP indiqué dans hPanel |
| `FTP_USERNAME` | utilisateur du compte FTP dédié |
| `FTP_PASSWORD` | mot de passe de ce compte |

Le compte FTP dédié doit pointer directement sur `public_html` du domaine.
