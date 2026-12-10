# abeclimatisation.com (site en ligne)

Cette branche `main` contient le site **tel qu'il est publié** : Hostinger la déploie
directement à la racine de abeclimatisation.com à chaque envoi.

Cette branche est la référence : la version en ligne correspond à la v2 validée par
André (déc. 2026), modifiée directement ici. La branche `refonte` contient le script de
construction d'origine, la documentation et le schéma de base de données, mais ses
gabarits sont plus anciens que le site en ligne : ne pas régénérer le site à partir d'elle.

Anciennes instructions (branche `refonte`) :

```
git checkout refonte
python3 src/build.py          # régénère public/
# puis copier public/ à la racine de main et envoyer
```

Site conçu par TagVolt Agency.
