-- ABE Climatisation : demandes reçues par le site (base du futur CRM)
-- MySQL / MariaDB (Hostinger). Version 1, décembre 2026.
-- Les changements de structure suivants iront dans database/migrations/ (numérotés).

SET NAMES utf8mb4;

CREATE TABLE IF NOT EXISTS demandes (
  id                   INT UNSIGNED NOT NULL AUTO_INCREMENT,
  cree_le              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  modifie_le           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  type_demande         ENUM('soumission','contact') NOT NULL,
  langue               CHAR(2) NOT NULL DEFAULT 'fr',
  service              VARCHAR(40) NULL,
  nature               VARCHAR(20) NULL,          -- installation, remplacement, reparation, entretien
  batiment             VARCHAR(20) NULL,
  chauffage_actuel     VARCHAR(30) NULL,
  delai                VARCHAR(20) NULL,
  prenom               VARCHAR(80) NOT NULL,
  nom                  VARCHAR(80) NULL,
  telephone            VARCHAR(30) NOT NULL,
  courriel             VARCHAR(160) NOT NULL,
  adresse              VARCHAR(200) NULL,
  code_postal          VARCHAR(7) NULL,
  message              TEXT NULL,
  estimation_logisvert VARCHAR(300) NULL,
  consentement         TINYINT(1) NOT NULL DEFAULT 0,
  courriel_envoye      TINYINT(1) NOT NULL DEFAULT 0,
  statut               ENUM('nouvelle','a_rappeler','visite_planifiee','soumission_envoyee','gagnee','perdue','archivee') NOT NULL DEFAULT 'nouvelle',
  ip_hash              CHAR(64) NULL,             -- empreinte de l'adresse IP, jamais l'adresse en clair
  user_agent           VARCHAR(255) NULL,
  PRIMARY KEY (id),
  KEY idx_statut (statut),
  KEY idx_cree_le (cree_le),
  KEY idx_courriel (courriel),
  KEY idx_telephone (telephone)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS demande_fichiers (
  id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
  demande_id  INT UNSIGNED NOT NULL,
  chemin      VARCHAR(400) NOT NULL,              -- dossier privé, hors de public_html
  type_mime   VARCHAR(40) NOT NULL,
  taille      INT UNSIGNED NOT NULL,
  cree_le     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_demande (demande_id),
  CONSTRAINT fk_fichier_demande FOREIGN KEY (demande_id) REFERENCES demandes (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
