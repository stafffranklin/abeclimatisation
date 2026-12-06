# Architecture et données — abeclimatisation.com

Document en langage clair pour ABE Climatisation Inc.

## Ce que fait le site

Site statique (HTML, CSS, JavaScript) en français et en anglais. Deux formulaires envoient des
renseignements personnels : la soumission en 4 étapes et le formulaire de contact. Les deux passent
par un seul fichier serveur, `public/api/demande.php`.

## Données recueillies et pourquoi

| Donnée | Pourquoi |
|---|---|
| Prénom, nom, téléphone, courriel | rappeler le client |
| Adresse et code postal des travaux | préparer la visite |
| Service, type de bâtiment, chauffage actuel, délai | préparer la soumission |
| Message, photos (3 au maximum) | prix plus juste |
| Estimation LogisVert (si le client l'envoie) | accompagnement subvention |
| Empreinte chiffrée de l'adresse IP (pas l'adresse elle-même) | limiter le pourriel |

Rien d'autre. Aucun témoin publicitaire ; la carte Google ne se charge qu'au clic.

## Où vont les données

1. **Courriel** à `abeclimatisation@gmail.com`, photos en pièces jointes (comme l'ancien site).
2. **Base de données MySQL** sur l'hébergement Hostinger, tables `demandes` et `demande_fichiers`
   (`database/schema.sql`), seulement si le fichier privé `abe-config.php` existe.
   Les photos vont alors dans un dossier privé hors de `public_html`.

### Pays de l'hébergement : à vérifier

Hostinger n'a pas de centre de données au Canada. Le serveur de ce compte est probablement en
Amérique du Nord (États-Unis) ou en Europe : vérifier dans hPanel → Hébergement → Détails.
Au Québec, la Loi 25 demande une évaluation des facteurs relatifs à la vie privée avant de
communiquer des renseignements personnels hors du Québec. Pour un volume modeste de demandes de
soumission, c'est en général une courte évaluation documentée ; ABE devrait la valider avec son
conseiller. Si ABE préfère un stockage au Canada, la base peut être placée chez un fournisseur
infonuagique en région Montréal ou Toronto sans changer le site.

## Sécurité

- Aucun mot de passe dans le code ni dans Git. Les accès à la base sont dans `abe-config.php`,
  placé **au-dessus** de `public_html`.
- Requêtes SQL préparées uniquement ; toutes les entrées sont validées côté serveur, les choix
  sont vérifiés contre une liste blanche, et tout est échappé dans les courriels.
- Photos : type réel vérifié (JPEG, PNG, WebP, HEIC), 8 Mo maximum, 3 par demande.
- Anti-pourriel : champ piège invisible + 5 envois maximum par IP par 10 minutes.
- Le dossier `api/` n'expose que `demande.php` ; `.sql`, `.md`, sauvegardes et fichiers cachés
  sont bloqués par `.htaccess`.
- HTTPS : à forcer dans hPanel (SSL → Forcer HTTPS) ou dans Cloudflare si le domaine y passe.

## Mise en service de la base (une fois)

1. hPanel → Bases de données MySQL : créer la base et son utilisateur.
2. phpMyAdmin → importer `database/schema.sql`.
3. Créer le dossier privé `abe-uploads` à côté de `public_html`.
4. Copier `database/abe-config.example.php` sous le nom `abe-config.php` à côté de `public_html`
   et remplir les valeurs.

Tant que ces étapes ne sont pas faites, le site fonctionne : les demandes partent par courriel.

## Sauvegardes et conservation

- Sauvegardes automatiques de Hostinger (quotidiennes ou hebdomadaires selon le forfait) ; faire
  un test de restauration de la base après la mise en service et le noter ici.
- Conserver les demandes le temps du dossier et des obligations légales, puis supprimer.
  Statut `archivee` prévu dans la table pour faire le tri.

## Si ABE quitte TagVolt

Le code est dans le dépôt GitHub, le site est du HTML standard. Les données s'exportent depuis
phpMyAdmin (Exporter → CSV ou SQL). Rien ne dépend d'un service propriétaire de TagVolt.
