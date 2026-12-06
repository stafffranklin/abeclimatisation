<?php
/**
 * Modèle de configuration privée.
 * Copier ce fichier sur Hostinger sous le nom abe-config.php, UN NIVEAU AU-DESSUS
 * de public_html (ex. /home/uXXXX/domains/abeclimatisation.com/abe-config.php),
 * puis remplir les valeurs. Ne jamais le mettre dans Git ni dans public_html.
 */
return [
    'db_dsn'      => 'mysql:host=localhost;dbname=uXXXX_abe;charset=utf8mb4',
    'db_user'     => 'uXXXX_abe',
    'db_pass'     => 'MOT_DE_PASSE_ICI',
    // Dossier privé pour les photos envoyées par les clients (hors de public_html)
    'uploads_dir' => '/home/uXXXX/domains/abeclimatisation.com/abe-uploads',
];
