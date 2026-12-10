# abeclimatisation.com (site en ligne)

Cette branche `main` contient le site **tel qu'il est publié** : Hostinger la déploie
directement à la racine de abeclimatisation.com à chaque envoi.

Ne pas modifier les fichiers ici à la main. Les sources (gabarits, textes, script de
construction, schéma de base de données, documentation) sont sur la branche `refonte` :

```
git checkout refonte
python3 src/build.py          # régénère public/
# puis copier public/ à la racine de main et envoyer
```

Site conçu par TagVolt Agency.
