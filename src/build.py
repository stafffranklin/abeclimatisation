#!/usr/bin/env python3
"""Génère le site statique ABE Climatisation dans public/ (FR + EN).

Usage :  python3 src/build.py
Les textes sont des paires (fr, en). Les gabarits sont dans src/templates/.
"""
import json, os, shutil
from pathlib import Path
from jinja2 import Environment, FileSystemLoader, select_autoescape
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'public'          # fichiers statiques sources (assets, api)
OUT = ROOT / 'public'          # dossier de sortie (modifiable avec --out)
BASE = ''                      # préfixe d'URL (ex. /v2 pour un aperçu)
VERSION = '20261209'

# ------------------------------------------------------------------ identité
SITE = dict(
    domain='https://www.abeclimatisation.com',
    phone='438 938-8530', tel='+14389388530',
    email='info@abeclimatisation.com',
    address='6199, boulevard Métropolitain Est, Saint-Léonard (Québec) H1P 1X7',
    address_short='6199, boul. Métropolitain Est, Saint-Léonard',
    address_l1='6199, boulevard Métropolitain Est', address_l2='Saint-Léonard (Québec) H1P 1X7',
    rbq='5747-7218-01',
    facebook='https://www.facebook.com/AbeClimatisation/',
    abode='https://abodefinancial.com/fr/quebec-partner/abe-climatisation-inc/',
    maps_link='https://www.google.com/maps/search/?api=1&query=6199+Boulevard+M%C3%A9tropolitain+E,+Saint-L%C3%A9onard,+QC+H1P+1X7',
)

URLS = {
    'home': ('/', '/en/'),
    'thermopompes': ('/thermopompes/', '/en/heat-pumps/'),
    'climatisation': ('/climatisation/', '/en/air-conditioning/'),
    'chauffage': ('/chauffage/', '/en/heating/'),
    'air': ('/qualite-de-l-air/', '/en/indoor-air-quality/'),
    'refrigeration': ('/refrigeration/', '/en/refrigeration/'),
    'subventions': ('/subventions/', '/en/rebates/'),
    'financement': ('/financement/', '/en/financing/'),
    'realisations': ('/realisations/', '/en/projects/'),
    'soumission': ('/soumission/', '/en/quote/'),
    'contact': ('/contact/', '/en/contact/'),
    'confidentialite': ('/confidentialite/', '/en/privacy/'),
    'conditions': ('/conditions-utilisation/', '/en/terms-of-use/'),
}

BRANDS = [('gree', 'GREE'), ('mitsubishi-electric', 'Mitsubishi Electric'), ('daikin', 'Daikin'), ('lg', 'LG'),
          ('carrier', 'Carrier'), ('fujitsu', 'Fujitsu'), ('lennox', 'Lennox'), ('trane', 'Trane'), ('york', 'York'),
          ('goodman', 'Goodman'), ('comfortmaker', 'Comfortmaker'), ('zephyr', 'Zephyr'), ('panasonic', 'Panasonic'),
          ('sharp', 'Sharp'), ('tosot', 'Tosot'), ('moovair', 'Moovair')]

ZONES = ['Montréal', 'Laval', 'Longueuil', 'Brossard', 'Rive-Sud', 'Rive-Nord', 'Terrebonne', 'Repentigny',
         'Saint-Léonard', 'Anjou', 'Montréal-Nord', 'Rivière-des-Prairies']


def Lx(v, lang):
    """Résout récursivement les paires (fr, en)."""
    if isinstance(v, tuple) and len(v) == 2 and all(isinstance(x, str) for x in v):
        return v[0] if lang == 'fr' else v[1]
    if isinstance(v, dict):
        return {k: Lx(x, lang) for k, x in v.items()}
    if isinstance(v, list):
        return [Lx(x, lang) for x in v]
    if isinstance(v, tuple):
        return tuple(Lx(x, lang) for x in v)
    return v


# ------------------------------------------------------------------ services
SERVICES = {
 'thermopompes': dict(
    label=('Thermopompes', 'Heat pumps'),
    img='/assets/img/realisations/thermopompe-gree-mur-brique-720.webp',
    short=('Murales ou centrales, ENERGY STAR et climat froid. Chauffent l’hiver, climatisent l’été.', 'Wall-mounted or central, ENERGY STAR and cold-climate. Heat in winter, cool in summer.'),
    tags=[('Murale', 'Wall-mounted'), ('Centrale', 'Central'), ('Entretien', 'Maintenance')],
    title=('Thermopompe à Montréal : murale et centrale | ABE Climatisation', 'Heat pumps in Montréal: wall-mounted and central | ABE Climatisation'),
    desc=('Vente et installation de thermopompes murales et centrales à Montréal, Laval, Rive-Sud et Rive-Nord. Techniciens RBQ, CMEQ, CCQ. Prix garanti par écrit, aide LogisVert.', 'Wall-mounted and central heat pump sales and installation in Montréal, Laval, South and North Shore. RBQ, CMEQ, CCQ technicians. Written price guarantee, LogisVert rebate.'),
    h1=('Thermopompes murales et centrales', 'Wall-mounted and central heat pumps'),
    lead=('Installation à Montréal, Laval, sur la Rive-Sud et la Rive-Nord. Un seul appareil pour chauffer l’hiver et climatiser l’été, admissible à l’aide LogisVert d’Hydro-Québec.', 'Installed in Montréal, Laval, the South Shore and the North Shore. One unit to heat in winter and cool in summer, eligible for Hydro-Québec’s LogisVert rebate.'),
    hero_img='/assets/img/realisations/thermopompe-gree-hiver-mur.webp',
    hero_alt=('Thermopompe GREE installée par ABE au mur d’une maison en hiver', 'GREE heat pump installed by ABE on a house wall in winter'),
    crumb=('Thermopompes', 'Heat pumps'), kicker=('Thermopompes', 'Heat pumps'),
    intro_title=('Murale ou centrale : ça dépend de votre maison', 'Wall-mounted or central: it depends on your home'),
    intro=[('Une maison chauffée par plinthes, sans conduits, s’équipe en général d’une thermopompe murale. Une maison qui a déjà une fournaise et des conduits peut passer à une thermopompe centrale, qui distribue l’air dans toutes les pièces.', 'A home heated with baseboards and no ductwork usually gets a wall-mounted heat pump. A home that already has a furnace and ducts can switch to a central heat pump, which distributes air to every room.'),
           ('Le propriétaire vient voir la maison avant de proposer un modèle. Il calcule la puissance nécessaire, vérifie le panneau électrique et l’emplacement de l’unité extérieure, puis vous remet un prix écrit.', 'The owner visits the home before recommending a model. He calculates the capacity needed, checks the electrical panel and the outdoor unit location, then gives you a written price.')],
    points=[('Modèles ENERGY STAR et ENERGY STAR climat froid', 'ENERGY STAR and ENERGY STAR cold-climate models'),
            ('Installation par techniciens titulaires des cartes CCQ', 'Installed by CCQ-carded technicians'),
            ('Raccordement électrique fait par une entreprise membre de la CMEQ', 'Electrical connection by a CMEQ member company'),
            ('Meilleur prix garanti par écrit', 'Best price guaranteed in writing')],
    side_img='/assets/img/realisations/thermopompe-gree-mur-brique.webp',
    side_alt=('Unité extérieure GREE sur support mural, maison en brique', 'GREE outdoor unit on a wall bracket, brick house'),
    side_cap=('Installation résidentielle ABE', 'ABE residential installation'),
    rows_title=('Installation, entretien et réparation', 'Installation, maintenance and repair'),
    rows=[
      dict(id='murale', title=('Thermopompe murale', 'Wall-mounted heat pump'), text=('Une unité extérieure reliée à une ou plusieurs têtes murales. Pour les maisons à plinthes, les condos, les plex et les agrandissements.', 'An outdoor unit connected to one or more wall heads. For baseboard-heated homes, condos, plexes and additions.'), tags=[('Une ou plusieurs têtes', 'One or more heads'), ('Sans conduits', 'Ductless')]),
      dict(id='centrale', title=('Thermopompe centrale', 'Central heat pump'), text=('Se raccorde aux conduits existants et à la fournaise, qui sert d’appoint par grand froid. L’air chaud ou frais circule dans toute la maison.', 'Connects to the existing ducts and furnace, which acts as backup in extreme cold. Warm or cool air reaches the whole house.'), tags=[('Avec conduits', 'Ducted'), ('Fournaise d’appoint', 'Furnace backup')]),
      dict(id='conversion', title=('Conversion du mazout', 'Oil conversion'), text=('Retrait du système au mazout et passage à une thermopompe électrique. On vous indique quelles aides s’appliquent encore, puisque Chauffez vert et la CAMT sont terminés.', 'Removal of the oil system and switch to an electric heat pump. We tell you which rebates still apply, since Chauffez vert and OHPA have ended.'), tags=[('Mazout vers électrique', 'Oil to electric')]),
      dict(id='entretien', title=('Entretien et réparation', 'Maintenance and repair'), text=('Nettoyage des serpentins et des filtres, vérification du réfrigérant et des raccords électriques, réparation des pannes. Urgences 24 h sur 24.', 'Coil and filter cleaning, refrigerant and electrical checks, breakdown repairs. 24/7 emergencies.'), tags=[('Entretien annuel', 'Annual service'), ('Pannes 24/7', '24/7 breakdowns')]),
    ],
    rebate=dict(title=('Jusqu’à 120 $ par 1 000 BTU/h avec LogisVert', 'Up to $120 per 1,000 BTU/h with LogisVert'),
                text=('Une thermopompe ENERGY STAR climat froid de 24 000 BTU/h à -8 °C donne droit à environ 2 880 $ d’Hydro-Québec. Faites le calcul pour votre modèle.', 'A 24,000 BTU/h ENERGY STAR cold-climate heat pump at -8 °C earns about $2,880 from Hydro-Québec. Run the numbers for your model.'),
                note=('L’aide est versée par Hydro-Québec après l’installation ; la demande se fait sur logisvert.ca dans les 9 mois. On vous remet les documents nécessaires.', 'Hydro-Québec pays the rebate after installation; apply on logisvert.ca within 9 months. We give you the documents you need.')),
    gallery=[('realisations/thermopompe-gree-neige-sol-720', ('GREE au sol, installation hivernale', 'GREE on the ground, winter install')),
             ('realisations/zephyr-double-ventilateur-brique-720', ('Zephyr double ventilateur sur brique', 'Zephyr dual-fan unit on brick')),
             ('realisations/thermopompe-centrale-gree-sous-sol', ('Thermopompe centrale GREE au sous-sol', 'GREE central heat pump in a basement')),
             ('realisations/thermopompe-lg-mur-brique-720', ('Thermopompe LG sur mur de brique', 'LG heat pump on a brick wall'))],
    faq_title=('Thermopompe : ce qu’on nous demande souvent', 'Heat pumps: what people often ask'),
    faq=[(('Une thermopompe chauffe-t-elle par grand froid ?', 'Does a heat pump heat in extreme cold?'), ('Oui. Les modèles certifiés ENERGY STAR climat froid sont conçus pour l’hiver québécois. Sous un certain seuil, propre à chaque modèle, le chauffage d’appoint (plinthes ou fournaise) prend le relais.', 'Yes. ENERGY STAR cold-climate models are designed for Québec winters. Below a model-specific threshold, backup heat (baseboards or furnace) takes over.')),
         (('Murale ou centrale, laquelle choisir ?', 'Wall-mounted or central: which one?'), ('Sans conduits, la murale est presque toujours le bon choix. Avec une fournaise et des conduits en bon état, la centrale chauffe et climatise toute la maison. Le propriétaire vous conseille lors de la visite.', 'Without ducts, wall-mounted is almost always right. With a furnace and ducts in good shape, a central unit heats and cools the whole house. The owner advises you during the visit.')),
         (('Combien de temps prend l’installation ?', 'How long does installation take?'), ('Selon le modèle et la disponibilité de l’équipement, l’installation peut se faire dans un délai de 48 heures après l’acceptation de la soumission.', 'Depending on the model and equipment availability, installation can be done within 48 hours of accepting the quote.')),
         (('Quelle aide puis-je obtenir ?', 'What rebate can I get?'), ('Avec LogisVert, Hydro-Québec verse 50 $ par 1 000 BTU/h à -8 °C pour un modèle ENERGY STAR et 120 $ pour un modèle climat froid. Notre estimateur fait le calcul.', 'With LogisVert, Hydro-Québec pays $50 per 1,000 BTU/h at -8 °C for an ENERGY STAR model and $120 for a cold-climate model. Our estimator does the math.'))],
    brands=True, seasons=True, steps=True, fin=True, urgent=None,
    cta_title=('Un prix écrit pour votre thermopompe', 'A written price for your heat pump'),
 ),
 'climatisation': dict(
    label=('Climatisation', 'Air conditioning'),
    img='/assets/img/realisations/climatiseur-gree-mural-salon.webp',
    short=('Climatiseurs muraux et centraux, installation rapide avant les chaleurs.', 'Wall-mounted and central air conditioners, installed before the heat arrives.'),
    tags=[('Mural', 'Wall-mounted'), ('Central', 'Central'), ('Nettoyage', 'Cleaning')],
    title=('Climatisation à Montréal : climatiseur mural et central | ABE Climatisation', 'Air conditioning in Montréal: wall-mounted and central units | ABE Climatisation'),
    desc=('Installation, entretien et réparation de climatiseurs muraux et centraux à Montréal et environs. Résidentiel et commercial. Prix garanti par écrit.', 'Wall-mounted and central air conditioner installation, maintenance and repair in Montréal and area. Residential and commercial. Written price guarantee.'),
    h1=('Climatiseurs muraux et centraux', 'Wall-mounted and central air conditioners'),
    lead=('Pour une chambre, un étage complet ou un local commercial. Installation, nettoyage et réparation par l’équipe d’ABE.', 'For a bedroom, a whole floor or a commercial space. Installation, cleaning and repair by the ABE team.'),
    hero_img='/assets/img/realisations/climatiseur-mural-interieur-blanc.webp',
    hero_alt=('', ''),
    crumb=('Climatisation', 'Air conditioning'), kicker=('Climatisation', 'Air conditioning'),
    intro_title=('Climatiser sans bruit ni fenêtre bloquée', 'Cooling without noise or a blocked window'),
    intro=[('Un climatiseur mural se pose au mur et se relie à une unité extérieure : la fenêtre reste libre et l’appareil est silencieux dans la pièce. Un climatiseur central utilise les conduits de la maison pour refroidir toutes les pièces.', 'A wall-mounted unit sits on the wall and connects to an outdoor unit: the window stays free and the indoor unit is quiet. A central air conditioner uses the home’s ducts to cool every room.'),
           ('Si vous remplacez un vieux climatiseur, pensez à la thermopompe : elle climatise aussi bien l’été et chauffe l’hiver, avec l’aide LogisVert en prime.', 'If you are replacing an old air conditioner, consider a heat pump: it cools just as well in summer, heats in winter, and qualifies for LogisVert.')],
    points=[('Gamme écoénergétique certifiée ENERGY STAR', 'ENERGY STAR certified energy-efficient range'),
            ('Résidentiel, commercial et industriel', 'Residential, commercial and industrial'),
            ('Nettoyage professionnel et entretien annuel', 'Professional cleaning and annual maintenance')],
    side_img='/assets/img/realisations/climatiseur-gree-mural-salon.webp',
    side_alt=('Climatiseur GREE installé par ABE au-dessus d’une porte', 'GREE air conditioner installed by ABE above a doorway'),
    side_cap=('Tête murale GREE installée par ABE', 'GREE wall head installed by ABE'),
    rows_title=('Du climatiseur de chambre au système commercial', 'From bedroom units to commercial systems'),
    rows=[
      dict(id='mural', title=('Climatiseur mural', 'Wall-mounted air conditioner'), text=('Une ou plusieurs têtes reliées à une unité extérieure. Idéal pour les condos, les chambres à l’étage et les sous-sols aménagés.', 'One or more heads connected to an outdoor unit. Ideal for condos, upstairs bedrooms and finished basements.'), tags=[('Silencieux', 'Quiet'), ('Sans conduits', 'Ductless')]),
      dict(id='central', title=('Climatiseur central', 'Central air conditioner'), text=('Raccordé à la fournaise et aux conduits existants. Une seule unité extérieure pour toute la maison.', 'Connected to the existing furnace and ducts. One outdoor unit for the whole house.'), tags=[('Toute la maison', 'Whole house')]),
      dict(id='commercial', title=('Commercial et multilogement', 'Commercial and multi-unit'), text=('Installation de dizaines d’unités sur un même chantier, levage par grue en toiture et coordination avec l’entrepreneur général.', 'Dozens of units on a single job site, crane lifts to the roof and coordination with the general contractor.'), tags=[('Toitures', 'Rooftops'), ('Levage par grue', 'Crane lifts')]),
      dict(id='entretien', title=('Entretien et nettoyage', 'Maintenance and cleaning'), text=('Nettoyage de la tête intérieure avec housse de protection, nettoyage de l’unité extérieure et vérification complète avant l’été.', 'Indoor head cleaning with a protective cover, outdoor unit cleaning and a full check before summer.'), tags=[('Avant l’été', 'Before summer')]),
    ],
    rebate=None,
    gallery=[('realisations/nettoyage-climatiseur-entretien', ('Nettoyage d’un climatiseur mural', 'Wall unit cleaning')),
             ('realisations/technicien-entretien-climatiseur', ('Technicien ABE en entretien', 'ABE technician servicing a unit')),
             ('realisations/toiture-rangees-unites-exterieures-720', ('Rangées d’unités sur une toiture', 'Rows of units on a rooftop')),
             ('realisations/comfortmaker-installation-toiture', ('Comfortmaker en toiture', 'Comfortmaker on a rooftop'))],
    faq_title=('Climatisation : questions fréquentes', 'Air conditioning: common questions'),
    faq=[(('Quand faut-il prévoir l’installation ?', 'When should I book installation?'), ('Le plus tôt possible au printemps. Pendant les vagues de chaleur, la demande augmente et les délais aussi.', 'As early as possible in spring. During heat waves, demand and lead times both go up.')),
         (('À quelle fréquence nettoyer un climatiseur mural ?', 'How often should a wall unit be cleaned?'), ('Une fois par an pour un usage normal. Les filtres, eux, se nettoient toutes les quelques semaines pendant la saison.', 'Once a year for normal use. The filters themselves should be cleaned every few weeks during the season.')),
         (('Climatiseur ou thermopompe ?', 'Air conditioner or heat pump?'), ('Une thermopompe fait les deux : elle climatise l’été et chauffe l’hiver, et elle est admissible à LogisVert. Pour un usage d’été seulement, un climatiseur peut suffire.', 'A heat pump does both: it cools in summer, heats in winter and qualifies for LogisVert. For summer-only use, an air conditioner can be enough.'))],
    brands=False, seasons=False, steps=False, fin=False, urgent=None,
    cta_title=('Faites installer avant l’été', 'Get installed before summer'),
 ),
 'chauffage': dict(
    label=('Chauffage', 'Heating'),
    img='/assets/img/realisations/thermopompe-centrale-gree-sous-sol.webp',
    short=('Gaz, électrique, conversion du mazout. Réparation et entretien.', 'Gas, electric, oil conversion. Repair and maintenance.'),
    tags=[('Gaz', 'Gas'), ('Électrique', 'Electric'), ('Mazout', 'Oil')],
    title=('Chauffage à Montréal : gaz, électrique, conversion du mazout | ABE Climatisation', 'Heating in Montréal: gas, electric, oil conversion | ABE Climatisation'),
    desc=('Installation et réparation de systèmes de chauffage au gaz et électriques, conversion du mazout vers la thermopompe. Résidentiel, commercial et industriel à Montréal.', 'Gas and electric heating installation and repair, oil to heat pump conversion. Residential, commercial and industrial in Montréal.'),
    h1=('Chauffage résidentiel, commercial et industriel', 'Residential, commercial and industrial heating'),
    lead=('Fournaises au gaz et électriques, conversion du mazout et réparation en urgence, 24 heures sur 24.', 'Gas and electric furnaces, oil conversion and emergency repair, 24 hours a day.'),
    hero_img='/assets/img/flotte/camion-abe-nuit-service-24h.webp',
    hero_alt=('', ''),
    crumb=('Chauffage', 'Heating'), kicker=('Chauffage', 'Heating'),
    intro_title=('Une panne de chauffage ne peut pas attendre lundi', 'A heating breakdown can’t wait until Monday'),
    intro=[('ABE répond aux urgences de chauffage jour et nuit, 7 jours sur 7. Appelez au 438 938-8530 : un technicien vous rappelle et se déplace.', 'ABE answers heating emergencies day and night, 7 days a week. Call 438 938-8530: a technician calls you back and comes out.'),
           ('Pour un remplacement planifié, le propriétaire compare avec vous les options (gaz, électrique ou thermopompe avec appoint) selon votre maison et votre facture actuelle.', 'For a planned replacement, the owner compares the options with you (gas, electric or heat pump with backup) based on your home and current bills.')],
    points=[('Tous nos techniciens détiennent les cartes de compétence CCQ', 'All our technicians hold CCQ competency cards'),
            ('Travaux électriques par une entreprise membre de la CMEQ', 'Electrical work by a CMEQ member company'),
            ('Résidentiel, commercial et industriel', 'Residential, commercial and industrial')],
    side_img='/assets/img/realisations/thermopompe-centrale-gree-sous-sol.webp',
    side_alt=('Technicien ABE devant une thermopompe centrale GREE installée au sous-sol', 'ABE technician next to a GREE central unit in a basement'),
    side_cap=('Système central installé par ABE', 'Central system installed by ABE'),
    rows_title=('Systèmes de chauffage que nous installons', 'Heating systems we install'),
    rows=[
      dict(id='gaz', title=('Chauffage au gaz', 'Gas heating'), text=('Installation et remplacement de fournaises au gaz naturel, réparation et entretien.', 'Natural gas furnace installation and replacement, repair and maintenance.'), tags=[('Fournaise', 'Furnace'), ('Entretien', 'Maintenance')]),
      dict(id='electrique', title=('Chauffage électrique', 'Electric heating'), text=('Fournaises électriques et systèmes centraux, raccordement électrique conforme.', 'Electric furnaces and central systems, code-compliant electrical connection.'), tags=[('Fournaise électrique', 'Electric furnace')]),
      dict(id='conversion', title=('Conversion du mazout', 'Oil conversion'), text=('Retrait du système au mazout et installation d’une thermopompe électrique avec appoint. Chauffez vert et la CAMT sont terminés : on vérifie avec vous l’aide LogisVert, qui reste offerte.', 'Removal of the oil system and installation of an electric heat pump with backup. Chauffez vert and OHPA have ended: we check the LogisVert rebate with you, which is still available.'), tags=[('Mazout vers thermopompe', 'Oil to heat pump')]),
      dict(id='reparation', title=('Réparation d’urgence', 'Emergency repair'), text=('Pannes de fournaise ou de thermopompe, jour et nuit, 7 jours sur 7.', 'Furnace or heat pump breakdowns, day and night, 7 days a week.'), tags=[('24 h/24', '24/7')]),
    ],
    rebate=dict(title=('Remplacer le mazout en 2026', 'Replacing oil heating in 2026'),
                text=('Les deux grands programmes de conversion sont fermés. LogisVert reste offert pour la thermopompe qui remplace votre système au mazout.', 'Both major conversion programs are closed. LogisVert is still available for the heat pump that replaces your oil system.'),
                note=('Chauffez vert : terminé le 31 mars 2026. CAMT : plus de nouvelles demandes depuis le 31 juillet 2026.', 'Chauffez vert: ended March 31, 2026. OHPA: no new applications since July 31, 2026.')),
    gallery=[('realisations/technicien-entretien-climatiseur', ('Technicien ABE en intervention', 'ABE technician on a call')),
             ('flotte/camion-abe-arriere', ('Installation, réparation, entretien', 'Installation, repair, maintenance')),
             ('realisations/levage-grue-projet-commercial-720', ('Levage d’équipement commercial', 'Commercial equipment lift')),
             ('realisations/levage-equipement-contre-soleil-720', ('Installation d’équipement industriel', 'Industrial equipment install'))],
    faq_title=('Chauffage : questions fréquentes', 'Heating: common questions'),
    faq=[(('Vous déplacez-vous la nuit pour une panne ?', 'Do you come out at night for a breakdown?'), ('Oui, le service d’urgence fonctionne 24 heures sur 24, 7 jours sur 7. Appelez au 438 938-8530.', 'Yes, emergency service runs 24/7. Call 438 938-8530.')),
         (('Puis-je garder ma fournaise avec une thermopompe ?', 'Can I keep my furnace with a heat pump?'), ('Oui. Une thermopompe centrale se raccorde à la fournaise existante, qui sert d’appoint par grand froid.', 'Yes. A central heat pump connects to the existing furnace, which acts as backup in extreme cold.')),
         (('Existe-t-il encore une aide pour quitter le mazout ?', 'Is there still a rebate to get off oil?'), ('Chauffez vert et la CAMT sont terminés. L’aide LogisVert d’Hydro-Québec s’applique à la thermopompe installée. On vérifie votre cas lors de la visite.', 'Chauffez vert and OHPA have ended. Hydro-Québec’s LogisVert rebate applies to the heat pump installed. We check your case during the visit.'))],
    brands=False, seasons=False, steps=False, fin=True, urgent=('Panne de chauffage ?', 'Heating breakdown?'),
    cta_title=('Un remplacement à planifier ?', 'Planning a replacement?'),
 ),
 'air': dict(
    label=('Qualité de l’air', 'Indoor air quality'),
    img='/assets/img/realisations/technicien-entretien-climatiseur.webp',
    short=('Échangeurs d’air VRC et VRE, humidificateurs, diagnostic.', 'HRV and ERV air exchangers, humidifiers, diagnostics.'),
    tags=[('VRC / VRE', 'HRV / ERV'), ('Humidificateur', 'Humidifier')],
    title=('Échangeur d’air VRC/VRE et humidificateur à Montréal | ABE Climatisation', 'HRV/ERV air exchangers and humidifiers in Montréal | ABE Climatisation'),
    desc=('Installation et entretien d’échangeurs d’air VRC et VRE et d’humidificateurs à Montréal. Diagnostic de la qualité de l’air. Meilleur prix garanti par écrit.', 'HRV and ERV air exchanger and humidifier installation and maintenance in Montréal. Indoor air diagnostics. Best price guaranteed in writing.'),
    h1=('Échangeurs d’air et humidificateurs', 'Air exchangers and humidifiers'),
    lead=('Renouveler l’air d’une maison bien isolée et garder un taux d’humidité confortable, été comme hiver.', 'Bring fresh air into a well-insulated home and keep humidity comfortable, summer and winter.'),
    hero_img=None,
    hero_alt=('', ''),
    crumb=('Qualité de l’air', 'Air quality'), kicker=('Qualité de l’air', 'Air quality'),
    intro_title=('Fenêtres embuées, air sec, odeurs : ça se règle', 'Foggy windows, dry air, odours: it can be fixed'),
    intro=[('Une maison étanche garde la chaleur, mais aussi l’humidité et les odeurs. L’échangeur d’air fait entrer de l’air frais et sort l’air vicié en récupérant une partie de la chaleur.', 'An airtight home keeps heat in, but also moisture and odours. An air exchanger brings in fresh air and exhausts stale air while recovering part of the heat.'),
           ('En hiver, l’air chauffé devient sec. Un humidificateur raccordé à la fournaise ramène l’humidité à un niveau confortable pour la peau, la respiration et les planchers de bois.', 'In winter, heated air gets dry. A humidifier connected to the furnace brings humidity back to a comfortable level for skin, breathing and wood floors.')],
    points=[('Conseils et diagnostic sur place', 'On-site advice and diagnostics'),
            ('Meilleur prix garanti par écrit, toutes marques', 'Best price guaranteed in writing, all brands'),
            ('Entretien et réparation', 'Maintenance and repair')],
    side_img=None, side_alt=('', ''), side_cap=None,
    rows_title=('Nos solutions pour un air sain', 'Our solutions for healthy air'),
    rows=[
      dict(id='vrc-vre', title=('Échangeur VRC / VRE', 'HRV / ERV exchanger'), text=('Le VRC récupère la chaleur de l’air sortant ; le VRE récupère aussi une partie de l’humidité. Le choix dépend de la maison et des occupants.', 'An HRV recovers heat from outgoing air; an ERV also recovers some of the moisture. The right one depends on the home and its occupants.'), tags=[('Air frais', 'Fresh air'), ('Récupération de chaleur', 'Heat recovery')]),
      dict(id='humidificateur', title=('Humidificateur', 'Humidifier'), text=('Humidificateur central raccordé à la fournaise, réglé selon la température extérieure pour éviter la condensation sur les fenêtres.', 'Central humidifier connected to the furnace, set according to outdoor temperature to avoid window condensation.'), tags=[('Hiver', 'Winter')]),
      dict(id='diagnostic', title=('Conseils et diagnostic', 'Advice and diagnostics'), text=('Visite pour comprendre la cause du problème (humidité, sécheresse, odeurs) avant de proposer un appareil.', 'A visit to find the cause of the problem (moisture, dryness, odours) before recommending equipment.'), tags=[('Sur place', 'On site')]),
      dict(id='entretien', title=('Entretien', 'Maintenance'), text=('Nettoyage du noyau et des filtres de l’échangeur, remplacement des pièces d’usure de l’humidificateur.', 'Exchanger core and filter cleaning, replacement of humidifier wear parts.'), tags=[('Annuel', 'Annual')]),
    ],
    rebate=None, gallery=None,
    faq_title=('Qualité de l’air : questions fréquentes', 'Air quality: common questions'),
    faq=[(('VRC ou VRE : lequel choisir ?', 'HRV or ERV: which one?'), ('En règle générale, le VRC convient aux maisons qui ont trop d’humidité en hiver, et le VRE à celles où l’air devient très sec. Le propriétaire vous conseille après avoir vu la maison.', 'As a rule, an HRV suits homes with too much winter moisture, and an ERV suits homes where the air gets very dry. The owner advises you after seeing the home.')),
         (('Mes fenêtres sont embuées le matin. Est-ce grave ?', 'My windows fog up in the morning. Is that serious?'), ('C’est un signe d’humidité trop élevée. À la longue, elle peut abîmer les cadres et favoriser la moisissure. Un échangeur d’air bien réglé règle souvent le problème.', 'It is a sign of excess humidity. Over time it can damage frames and encourage mould. A properly set air exchanger often solves the problem.'))],
    brands=False, seasons=False, steps=False, fin=False, urgent=None,
    cta_title=('Un diagnostic avant de choisir l’appareil', 'A diagnosis before choosing equipment'),
 ),
 'refrigeration': dict(
    label=('Réfrigération', 'Refrigeration'),
    img='/assets/img/realisations/levage-grue-projet-commercial-720.webp',
    short=('Chambres froides et systèmes de réfrigération pour commerces et restaurants.', 'Walk-in coolers and refrigeration systems for stores and restaurants.'),
    tags=[('Chambres froides', 'Walk-ins'), ('Commerces', 'Stores')],
    title=('Réfrigération commerciale et chambres froides à Montréal | ABE Climatisation', 'Commercial refrigeration and walk-in coolers in Montréal | ABE Climatisation'),
    desc=('Installation, entretien et réparation de chambres froides et de systèmes de réfrigération pour commerces, restaurants et supermarchés à Montréal.', 'Walk-in cooler and refrigeration system installation, maintenance and repair for stores, restaurants and supermarkets in Montréal.'),
    h1=('Chambres froides et réfrigération commerciale', 'Walk-in coolers and commercial refrigeration'),
    lead=('Pour les commerces, restaurants, épiceries et supermarchés qui doivent garder leurs produits à basse température.', 'For stores, restaurants, grocers and supermarkets that must keep products at low temperature.'),
    hero_img=None,
    hero_alt=('', ''),
    crumb=('Réfrigération', 'Refrigeration'), kicker=('Réfrigération', 'Refrigeration'),
    intro_title=('Quand la chambre froide arrête, la marchandise est en jeu', 'When a walk-in stops, your stock is at risk'),
    intro=[('ABE installe et entretient les chambres froides et les systèmes de réfrigération des commerces. En cas de panne, le service d’urgence répond 24 heures sur 24.', 'ABE installs and services walk-in coolers and refrigeration systems for businesses. If one fails, emergency service answers 24/7.'),
           ('Un entretien régulier des compresseurs, des évaporateurs et des joints de porte réduit le risque de panne et la consommation d’électricité.', 'Regular maintenance of compressors, evaporators and door seals reduces the risk of breakdown and electricity use.')],
    points=[('Commerces, restaurants, supermarchés', 'Stores, restaurants, supermarkets'),
            ('Installation, entretien et réparation', 'Installation, maintenance and repair'),
            ('Urgences 24 h/24, 7 j/7', '24/7 emergencies')],
    side_img='/assets/img/realisations/levage-grue-projet-commercial.webp',
    side_alt=('Levage par grue d’un équipement sur un projet commercial ABE', 'Crane lift of equipment on an ABE commercial project'),
    side_cap=('Projet commercial ABE', 'ABE commercial project'),
    rows_title=('Services de réfrigération', 'Refrigeration services'),
    rows=[
      dict(id='chambres-froides', title=('Chambres froides', 'Walk-in coolers'), text=('Installation de chambres froides et de congélateurs pour la restauration et le commerce alimentaire.', 'Walk-in cooler and freezer installation for restaurants and food retail.'), tags=[('Réfrigération', 'Cooling'), ('Congélation', 'Freezing')]),
      dict(id='systemes', title=('Systèmes de réfrigération', 'Refrigeration systems'), text=('Compresseurs, condenseurs et évaporateurs pour comptoirs réfrigérés et entrepôts.', 'Compressors, condensers and evaporators for refrigerated counters and warehouses.'), tags=[('Commercial', 'Commercial')]),
      dict(id='entretien', title=('Entretien', 'Maintenance'), text=('Inspection et nettoyage planifiés pour éviter les pannes en pleine saison.', 'Scheduled inspection and cleaning to avoid breakdowns in peak season.'), tags=[('Préventif', 'Preventive')]),
      dict(id='reparation', title=('Réparation d’urgence', 'Emergency repair'), text=('Intervention jour et nuit pour limiter les pertes de marchandise.', 'Day and night service to limit product loss.'), tags=[('24 h/24', '24/7')]),
    ],
    rebate=None, gallery=None, faq=None, faq_title='',
    brands=False, seasons=False, steps=False, fin=False, urgent=('Chambre froide en panne ?', 'Walk-in cooler down?'),
    cta_title=('Parlez-nous de votre commerce', 'Tell us about your business'),
 ),
}

# Ordre des services dans les menus et sur l'accueil
SERVICE_ORDER = ['thermopompes', 'climatisation', 'chauffage', 'air', 'refrigeration']

GALLERY = [  # fichier, catégorie, (fr, en), petite version disponible
 ('realisations/toiture-chantier-hiver-vue-large', 'com', ('Grand chantier en toiture, Montréal', 'Large rooftop job site, Montréal'), True),
 ('realisations/thermopompe-gree-mur-brique', 'res', ('Thermopompe GREE sur support mural', 'GREE heat pump on a wall bracket'), True),
 ('realisations/levage-grue-projet-commercial', 'com', ('Levage par grue, projet commercial', 'Crane lift, commercial project'), True),
 ('realisations/climatiseur-mural-interieur-blanc', 'res', ('Tête murale intérieure', 'Indoor wall head'), True),
 ('realisations/toiture-rangees-unites-exterieures', 'com', ('Rangées d’unités extérieures en toiture', 'Rows of outdoor units on a roof'), True),
 ('realisations/technicien-entretien-climatiseur', 'ent', ('Entretien d’un climatiseur mural', 'Wall unit maintenance'), False),
 ('realisations/zephyr-double-ventilateur-brique', 'res', ('Zephyr double ventilateur', 'Zephyr dual-fan unit'), True),
 ('realisations/quatre-thermopompes-toit-plat', 'com res', ('Quatre thermopompes sur toit plat', 'Four heat pumps on a flat roof'), True),
 ('realisations/levage-equipement-contre-soleil', 'com', ('Levage d’équipement industriel', 'Industrial equipment lift'), True),
 ('realisations/thermopompe-gree-hiver-mur', 'res', ('GREE installée en hiver', 'GREE installed in winter'), True),
 ('realisations/nettoyage-climatiseur-entretien', 'ent', ('Nettoyage professionnel avec housse', 'Professional cleaning with cover'), False),
 ('realisations/thermopompe-centrale-gree-sous-sol', 'res', ('Thermopompe centrale GREE', 'GREE central heat pump'), False),
 ('realisations/technicien-installation-zephyr', 'res', ('Technicien ABE à l’installation', 'ABE technician installing'), True),
 ('realisations/comfortmaker-installation-toiture', 'com', ('Comfortmaker en toiture', 'Comfortmaker on a roof'), False),
 ('realisations/thermopompe-lg-mur-brique', 'res', ('Thermopompe LG', 'LG heat pump'), True),
 ('realisations/climatiseur-gree-mural-salon', 'res', ('Climatiseur GREE au-dessus d’une porte', 'GREE unit above a doorway'), False),
 ('realisations/thermopompe-gree-neige-sol', 'res', ('GREE au sol, en hiver', 'GREE on the ground in winter'), True),
 ('realisations/rangee-unites-toiture-verticale', 'com', ('Unités alignées en toiture', 'Units lined up on a roof'), False),
 ('realisations/thermopompe-support-toit-balcon', 'res', ('Unité sur support, toit de balcon', 'Unit on a stand, balcony roof'), True),
 ('realisations/unite-exterieure-vue-dessus', 'res', ('Unité extérieure vue du dessus', 'Outdoor unit from above'), True),
 ('flotte/camion-abe-atelier', 'flo', ('Camion ABE à l’atelier', 'ABE van at the shop'), True),
 ('flotte/camion-abe-nuit-service-24h', 'flo', ('Service 24 h, de nuit', '24-hour service, at night'), False),
 ('flotte/camion-abe-rue', 'flo', ('Camion ABE en route', 'ABE van on the road'), True),
 ('flotte/camion-abe-arriere', 'flo', ('Installation, réparation, entretien', 'Installation, repair, maintenance'), False),
]


# Mur de photos du hero : 3 colonnes de vrais chantiers (fichier, légende, forme)
WALL = [
 [('realisations/toiture-chantier-hiver-vue-large-720', ('Toiture multilogement, Montréal', 'Multi-unit rooftop, Montréal'), 'l'),
  ('realisations/thermopompe-gree-mur-brique-720', ('Thermopompe GREE résidentielle', 'Residential GREE heat pump'), 'p'),
  ('flotte/camion-abe-rue-720', ('Camion ABE en route', 'ABE van on the road'), 'l'),
  ('realisations/levage-grue-projet-commercial-720', ('Levage par grue', 'Crane lift'), 'p'),
  ('realisations/climatiseur-gree-mural-salon', ('Climatiseur mural GREE', 'GREE wall unit'), 'l')],
 [('realisations/thermopompe-support-toit-balcon-720', ('Thermopompe sur toit de balcon', 'Heat pump on a balcony roof'), 'p'),
  ('realisations/toiture-rangees-unites-exterieures-720', ('Unités en toiture', 'Rooftop units'), 'l'),
  ('realisations/zephyr-double-ventilateur-brique-720', ('Zephyr double ventilateur', 'Zephyr dual-fan unit'), 'p'),
  ('flotte/camion-abe-nuit-service-24h', ('Service d’urgence de nuit', 'Night emergency call'), 'l'),
  ('realisations/thermopompe-gree-hiver-mur-720', ('GREE installée en hiver', 'GREE installed in winter'), 'p')],
 [('realisations/quatre-thermopompes-toit-plat-720', ('Quatre thermopompes sur toit plat', 'Four heat pumps on a flat roof'), 'w'),
  ('realisations/levage-equipement-contre-soleil-720', ('Équipement commercial', 'Commercial equipment'), 'p'),
  ('flotte/camion-abe-profil-720', ('La flotte ABE', 'The ABE fleet'), 'l'),
  ('realisations/thermopompe-lg-mur-brique-720', ('Thermopompe LG', 'LG heat pump'), 'p'),
  ('realisations/nettoyage-climatiseur-entretien', ('Entretien annuel', 'Annual maintenance'), 'l')],
]

HOME_GALLERY = [
 ('toiture-chantier-hiver-vue-large', ('Grand chantier en toiture', 'Large rooftop job')),
 ('levage-grue-projet-commercial', ('Levage par grue', 'Crane lift')),
 ('thermopompe-gree-mur-brique', ('GREE résidentielle', 'Residential GREE')),
 ('rangee-unites-toiture-verticale', ('Unités alignées en toiture', 'Units lined up on a roof')),
 ('zephyr-double-ventilateur-brique', ('Zephyr double ventilateur', 'Zephyr dual-fan')),
]

QUOTE_SERVICES = [
 ('thermopompe-murale', ('Thermopompe murale', 'Wall-mounted heat pump'), ('Minibibloc, une ou plusieurs têtes', 'Mini-split, one or more heads')),
 ('thermopompe-centrale', ('Thermopompe centrale', 'Central heat pump'), ('Avec conduits et fournaise', 'With ducts and furnace')),
 ('climatisation', ('Climatisation', 'Air conditioning'), ('Murale ou centrale', 'Wall-mounted or central')),
 ('chauffage', ('Chauffage', 'Heating'), ('Gaz, électrique, conversion du mazout', 'Gas, electric, oil conversion')),
 ('qualite-air', ('Qualité de l’air', 'Air quality'), ('Échangeur VRC/VRE, humidificateur', 'HRV/ERV, humidifier')),
 ('refrigeration', ('Réfrigération', 'Refrigeration'), ('Chambre froide, commerce', 'Walk-in, business')),
 ('financement', ('Financement', 'Financing'), ('36 mois avec Abode Financial', '36 months with Abode Financial')),
 ('autre', ('Autre / je ne sais pas', 'Other / not sure'), ('Décrivez-nous la situation', 'Describe the situation')),
]

PAGES = {
 'home': dict(tpl='home.html', title=('ABE Climatisation | Thermopompes, chauffage et climatisation à Montréal', 'ABE Climatisation | Heat pumps, heating and air conditioning in Montréal'),
              desc=('Thermopompes, climatisation, chauffage et qualité de l’air à Montréal, Laval, Rive-Sud et Rive-Nord. Techniciens RBQ, CMEQ, CCQ. Meilleur prix garanti par écrit, urgences 24/7.', 'Heat pumps, air conditioning, heating and indoor air quality in Montréal, Laval, South and North Shore. RBQ, CMEQ, CCQ technicians. Best price guaranteed in writing, 24/7 emergencies.'),
              preload=None),
 'subventions': dict(tpl='subventions.html', scripts=['estimateur.js'], title=('Subventions thermopompe 2026 et estimateur LogisVert | ABE Climatisation', '2026 heat pump rebates and LogisVert estimator | ABE Climatisation'),
              desc=('Calculez votre aide LogisVert d’Hydro-Québec pour une thermopompe (taux 2026). Chauffez vert et CAMT : ce qui a pris fin. Accompagnement par ABE Climatisation.', 'Calculate your Hydro-Québec LogisVert heat pump rebate (2026 rates). Chauffez vert and OHPA: what has ended. Help from ABE Climatisation.')),
 'financement': dict(tpl='financement.html', title=('Financement 36 mois sans intérêts | ABE Climatisation', '36-month no-interest financing | ABE Climatisation'),
              desc=('Financement Abode Financial sur 36 mois sans intérêts et sans paiement pour vos travaux de thermopompe, climatisation et chauffage à Montréal.', 'Abode Financial financing over 36 months with no interest and no payments for heat pump, air conditioning and heating projects in Montréal.')),
 'realisations': dict(tpl='realisations.html', title=('Réalisations : chantiers de thermopompes et climatisation | ABE Climatisation', 'Projects: heat pump and air conditioning job sites | ABE Climatisation'),
              desc=('Photos de chantiers ABE Climatisation à Montréal : thermopompes résidentielles, toitures commerciales, levages par grue et entretien.', 'ABE Climatisation job site photos in Montréal: residential heat pumps, commercial rooftops, crane lifts and maintenance.')),
 'soumission': dict(tpl='soumission.html', scripts=['soumission.js'], title=('Soumission gratuite | ABE Climatisation', 'Free quote | ABE Climatisation'),
              desc=('Demandez votre soumission gratuite pour une thermopompe, un climatiseur ou un système de chauffage. Réponse sous 24 h, prix garanti par écrit.', 'Request your free quote for a heat pump, air conditioner or heating system. Reply within 24 hours, written price guarantee.')),
 'contact': dict(tpl='contact.html', scripts=['soumission.js'], title=('Nous joindre | ABE Climatisation, Montréal', 'Contact | ABE Climatisation, Montréal'),
              desc=('ABE Climatisation, 6199 boulevard Métropolitain Est, Saint-Léonard (Montréal). 438 938-8530. Ouvert 7 jours de 8 h à 18 h, urgences 24/7.', 'ABE Climatisation, 6199 Métropolitain Blvd East, Saint-Léonard (Montréal). 438 938-8530. Open 7 days 8 a.m.–6 p.m., 24/7 emergencies.')),
 'conditions': dict(tpl='conditions.html', title=('Conditions d’utilisation | ABE Climatisation', 'Terms of use | ABE Climatisation'),
              desc=('Conditions d’utilisation du site abeclimatisation.com.', 'Terms of use of the abeclimatisation.com website.')),
 'confidentialite': dict(tpl='confidentialite.html', title=('Politique de confidentialité | ABE Climatisation', 'Privacy policy | ABE Climatisation'),
              desc=('Politique de confidentialité d’ABE Climatisation Inc. (Loi 25).', 'ABE Climatisation Inc. privacy policy (Law 25).')),
}
for k in SERVICE_ORDER:
    PAGES[k] = dict(tpl='service.html', title=SERVICES[k]['title'], desc=SERVICES[k]['desc'], preload=SERVICES[k]['hero_img'])

SEASONS = {
 'fr': {'cold': {'label': 'Chauffage + appoint', 'text': 'Par grand froid, la thermopompe climat froid continue de chauffer et le système d’appoint (plinthes ou fournaise) complète au besoin.'},
        'heat': {'label': 'Chauffage', 'text': 'La thermopompe capte la chaleur de l’air extérieur et la transfère dans la maison. C’est la saison où elle fait baisser la facture.'},
        'idle': {'label': 'Ventilation', 'text': 'Entre les saisons, l’appareil fait circuler l’air doucement, sans chauffer ni refroidir.'},
        'cool': {'label': 'Climatisation', 'text': 'Le cycle s’inverse : la chaleur de la maison est rejetée dehors. Le même appareil remplace le climatiseur.'}},
 'en': {'cold': {'label': 'Heating + backup', 'text': 'In extreme cold, a cold-climate heat pump keeps heating and the backup system (baseboards or furnace) tops up as needed.'},
        'heat': {'label': 'Heating', 'text': 'The heat pump captures heat from the outdoor air and moves it inside. This is when it cuts your energy bill.'},
        'idle': {'label': 'Fan', 'text': 'Between seasons, the unit gently circulates air without heating or cooling.'},
        'cool': {'label': 'Cooling', 'text': 'The cycle reverses: heat from the house is pushed outside. The same unit replaces your air conditioner.'}},
}


def schema(lang):
    return json.dumps({
        "@context": "https://schema.org", "@type": "HVACBusiness", "name": "ABE Climatisation Inc.",
        "url": SITE['domain'] + ('/' if lang == 'fr' else '/en/'), "telephone": "+1-438-938-8530", "email": SITE['email'],
        "image": SITE['domain'] + "/assets/img/og-abe-climatisation.jpg",
        "logo": SITE['domain'] + "/assets/img/logo/abe-climatisation-logo.jpg",
        "address": {"@type": "PostalAddress", "streetAddress": "6199 Boulevard Métropolitain E", "addressLocality": "Saint-Léonard",
                    "addressRegion": "QC", "postalCode": "H1P 1X7", "addressCountry": "CA"},
        "areaServed": ["Montréal", "Laval", "Longueuil", "Rive-Sud", "Rive-Nord"],
        "openingHoursSpecification": [{"@type": "OpeningHoursSpecification", "dayOfWeek": ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"], "opens": "08:00", "closes": "18:00"}],
        "sameAs": [SITE['facebook']], "identifier": "RBQ " + SITE['rbq'],
    }, ensure_ascii=False)


def prefix(html):
    """Préfixe les chemins absolus internes (aperçu dans un sous-dossier) et bloque l'indexation."""
    if not BASE:
        return html
    import re
    html = re.sub(r'((?:href|src|action|data-full)=")/(?!/)', r'\1' + BASE + '/', html)
    return html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<meta name="robots" content="noindex, nofollow">', 1)


def copy_static():
    """Copie assets, api et fichiers racine vers un dossier de sortie différent de public/."""
    for item in ('assets', 'api'):
        shutil.copytree(SRC / item, OUT / item, dirs_exist_ok=True)
    shutil.copy2(SRC / 'favicon.ico', OUT / 'favicon.ico')
    man = (SRC / 'site.webmanifest').read_text(encoding='utf-8').replace('"/assets/', '"' + BASE + '/assets/')
    (OUT / 'site.webmanifest').write_text(man, encoding='utf-8')
    ht = (SRC / '.htaccess').read_text(encoding='utf-8')
    ht = ht.replace('ErrorDocument 404 /404.html', f'ErrorDocument 404 {BASE}/404.html')
    ht = ht.replace('  RewriteRule ^send-mail\\.php$ /soumission/ [L,R=301]\n', '')
    ht = ht.replace('RewriteRule ^index\\.html$ / [L,R=301]', f'RewriteRule ^index\\.html$ {BASE}/ [L,R=301]')
    ht = ht.replace('<IfModule mod_headers.c>\n', '<IfModule mod_headers.c>\n  Header always set X-Robots-Tag "noindex, nofollow"\n', 1)
    (OUT / '.htaccess').write_text(ht, encoding='utf-8')


def build():
    if OUT != SRC:
        OUT.mkdir(parents=True, exist_ok=True)
        copy_static()
    env = Environment(loader=FileSystemLoader(str(ROOT / 'src/templates')), autoescape=select_autoescape(['html']), trim_blocks=True, lstrip_blocks=True)
    sitemap = []
    brand_dims = []
    for slug, alt in BRANDS:
        w, h = Image.open(SRC / f'assets/img/marques/{slug}.webp').size
        brand_dims.append((slug, alt, w, h))

    for lang in ('fr', 'en'):
        fr = lang == 'fr'
        T = lambda a, b: a if fr else b
        def url(key, l=None):
            return URLS[key][0 if (l or lang) == 'fr' else 1]
        svc = {k: Lx(v, lang) for k, v in SERVICES.items()}
        nav_children = lambda k: [{'label': r['title'], 'href': url(k) + '#' + r['id']} for r in svc[k]['rows']]
        gal = []
        for f, cat, cap, sm in GALLERY:
            w, h = Image.open(SRC / f'assets/img/{f}{"-720" if sm else ""}.webp').size
            gal.append(dict(file=f, cat=cat, cap=Lx(cap, lang), sm=sm, w=w, h=h))
        for key, p in PAGES.items():
            page = dict(key=key, title=Lx(p['title'], lang), desc=Lx(p['desc'], lang), preload=p.get('preload'), scripts=p.get('scripts'))
            nav = [
              {'label': T('Thermopompes', 'Heat pumps'), 'href': url('thermopompes'), 'children': nav_children('thermopompes'), 'active': key == 'thermopompes'},
              {'label': T('Services', 'Services'), 'href': url('climatisation'), 'active': key in ('climatisation', 'chauffage', 'air', 'refrigeration'),
               'children': [{'label': svc[k]['label'], 'href': url(k)} for k in SERVICE_ORDER[1:]]},
              {'label': T('Subventions', 'Rebates'), 'href': url('subventions'), 'active': key in ('subventions', 'financement'),
               'children': [{'label': T('Estimateur LogisVert', 'LogisVert estimator'), 'href': url('subventions') + '#estimateur'},
                            {'label': T('Programmes en vigueur', 'Current programs'), 'href': url('subventions') + '#logisvert'},
                            {'label': T('Financement 36 mois', '36-month financing'), 'href': url('financement')}]},
              {'label': T('Réalisations', 'Projects'), 'href': url('realisations'), 'active': key == 'realisations'},
              {'label': T('Contact', 'Contact'), 'href': url('contact'), 'active': key == 'contact'},
            ]
            ctx = dict(fr=fr, lang=lang, T=T, url=url, site=SITE, page=page, nav=nav, v=VERSION, schema=schema(lang),
                       brands=brand_dims, zones=ZONES if fr else [z.replace('Rive-Sud', 'South Shore').replace('Rive-Nord', 'North Shore') for z in ZONES],
                       services=[dict(key=k, **svc[k]) for k in SERVICE_ORDER],
                       seasons_i18n=json.dumps(SEASONS[lang], ensure_ascii=False),
                       home_gallery=[(g[0], Lx(g[1], lang)) for g in HOME_GALLERY],
                       gallery=gal, quote_services=Lx(QUOTE_SERVICES, lang), wall=Lx(WALL, lang))
            if p['tpl'] == 'service':
                pass
            if p['tpl'] == 'service.html':
                s = dict(svc[key])
                s['faq_schema'] = json.dumps({"@context": "https://schema.org", "@type": "FAQPage", "mainEntity": [
                    {"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in (s.get('faq') or [])]}, ensure_ascii=False) if s.get('faq') else '{}'
                ctx['s'] = s
            html = env.get_template(p['tpl']).render(**ctx)
            dest = OUT / url(key).strip('/') / 'index.html' if url(key) != '/' else OUT / 'index.html'
            import re
            html = re.sub(r'(?<=\d) (?=(\d{3}\b|°C|\$|BTU|%|h\b|mois\b|months\b|logements?\b))', '\u00a0', html)
            if fr:
                html = re.sub(r' (?=[:;?!»])', '\u00a0', html)
                html = html.replace('« ', '«\u00a0')
            html = prefix(html)
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(html, encoding='utf-8')
            sitemap.append(url(key))
        if fr:
            page = dict(key='home', title='Page introuvable | ABE Climatisation', desc='Page introuvable.', preload=None, scripts=None)
            ctx.update(page=page)
            (OUT / '404.html').write_text(prefix(env.get_template('404.html').render(**ctx)), encoding='utf-8')

    if BASE:
        print('OK aperçu', BASE, len(sitemap), 'pages')
        return
    # sitemap + robots
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for key in URLS:
        if key in ('confidentialite', 'conditions'):
            continue
        for l in (0, 1):
            xml.append(f'  <url><loc>{SITE["domain"]}{URLS[key][l]}</loc>'
                       f'<xhtml:link rel="alternate" hreflang="fr-CA" href="{SITE["domain"]}{URLS[key][0]}"/>'
                       f'<xhtml:link rel="alternate" hreflang="en-CA" href="{SITE["domain"]}{URLS[key][1]}"/></url>')
    xml.append('</urlset>')
    (OUT / 'sitemap.xml').write_text('\n'.join(xml), encoding='utf-8')
    (OUT / 'robots.txt').write_text(f'User-agent: *\nDisallow: /api/\nAllow: /\n\nSitemap: {SITE["domain"]}/sitemap.xml\n', encoding='utf-8')
    print('OK', len(sitemap), 'pages')


if __name__ == '__main__':
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument('--base', default='', help='préfixe d’URL, ex. /v2')
    ap.add_argument('--out', default='', help='dossier de sortie, ex. /tmp/v2')
    a = ap.parse_args()
    BASE = a.base.rstrip('/')
    if a.out:
        OUT = Path(a.out).resolve()
    build()
