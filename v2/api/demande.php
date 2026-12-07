<?php
/**
 * ABE Climatisation — réception des demandes (soumission en étapes + contact)
 * TagVolt Agency, 2026
 *
 * 1. Valide et nettoie les champs (liste blanche pour les choix).
 * 2. Envoie la demande par courriel à ABE, photos jointes.
 * 3. Envoie une confirmation au client.
 * 4. Si le fichier de configuration privé existe (au-dessus de public_html),
 *    enregistre la demande dans MySQL pour le futur CRM (requêtes préparées)
 *    et range les photos dans un dossier privé.
 *
 * Aucun mot de passe dans ce fichier : voir docs/ARCHITECTURE.md.
 */
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const TO_EMAIL   = 'abeclimatisation@gmail.com';
const FROM_EMAIL = 'noreply@abeclimatisation.com';
const SITE_PHONE = '438 938-8530';
const MAX_PHOTOS = 3;
const MAX_BYTES  = 8 * 1024 * 1024;

function reply(bool $ok, string $msg = '', int $code = 200): void {
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $msg], JSON_UNESCAPED_UNICODE);
    exit;
}
function field(string $k, int $max = 200): string {
    $v = isset($_POST[$k]) && is_string($_POST[$k]) ? $_POST[$k] : '';
    $v = trim(preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? '');
    return mb_substr($v, 0, $max);
}
function pick(string $k, array $allowed, string $default = ''): string {
    $v = field($k, 40);
    return in_array($v, $allowed, true) ? $v : $default;
}
function e(string $s): string { return htmlspecialchars($s, ENT_QUOTES, 'UTF-8'); }
function header_safe(string $s): string { return trim(str_replace(["\r", "\n", '<', '>', '"'], ' ', $s)); }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') reply(false, 'Méthode non permise.', 405);

$lang = pick('langue', ['fr', 'en'], 'fr');
$fr = $lang === 'fr';
$T = fn(string $a, string $b): string => $fr ? $a : $b;

// Piège à robots : champ invisible rempli = robot. On répond « ok » sans rien faire.
if (field('site_web') !== '') reply(true);

// Limite : 5 envois par adresse IP par tranche de 10 minutes
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|abe-salt-2026');
$rlFile = sys_get_temp_dir() . '/abe_rl_' . substr($ipHash, 0, 24);
$hits = [];
if (is_file($rlFile)) { $hits = array_filter(explode(',', (string)@file_get_contents($rlFile)), fn($t) => (int)$t > time() - 600); }
if (count($hits) >= 5) reply(false, $T('Trop de demandes en peu de temps. Appelez-nous au ' . SITE_PHONE . '.', 'Too many requests. Please call us at ' . SITE_PHONE . '.'), 429);
$hits[] = (string)time();
@file_put_contents($rlFile, implode(',', $hits), LOCK_EX);

// ---------- Champs ----------
$type      = pick('type', ['soumission', 'contact'], 'contact');
$prenom    = field('prenom', 80);
$nom       = field('nom', 80);
$telephone = field('telephone', 30);
$courriel  = field('courriel', 160);
$adresse   = field('adresse', 200);
$cp        = strtoupper(field('code_postal', 7));
$message   = field('message', 3000);
$estim     = field('estimation', 300);
$service   = pick('service', ['thermopompe-murale', 'thermopompe-centrale', 'climatisation', 'chauffage', 'qualite-air', 'refrigeration', 'financement', 'autre'], $type === 'contact' ? '' : 'autre');
$nature    = pick('nature', ['installation', 'remplacement', 'reparation', 'entretien']);
$batiment  = pick('batiment', ['maison', 'condo', 'plex', 'multilogement', 'commercial', 'industriel']);
$chauffage = pick('chauffage_actuel', ['electrique', 'fournaise-electrique', 'gaz', 'mazout', 'thermopompe', 'inconnu']);
$delai     = pick('delai', ['urgent', '1-mois', '3-mois', 'info']);
$consent   = field('consentement', 2) === '1';

$errors = [];
if ($prenom === '') $errors[] = $T('prénom', 'first name');
if (strlen(preg_replace('/\D/', '', $telephone)) < 10) $errors[] = $T('téléphone', 'phone');
if (!filter_var($courriel, FILTER_VALIDATE_EMAIL)) $errors[] = $T('courriel', 'email');
if ($type === 'contact' && $message === '') $errors[] = 'message';
if (!$consent) $errors[] = $T('consentement', 'consent');
if ($errors) reply(false, $T('Vérifiez : ', 'Please check: ') . implode(', ', $errors) . '.', 422);

// ---------- Photos ----------
$photos = [];
if ($type === 'soumission' && !empty($_FILES['photos']['name']) && is_array($_FILES['photos']['name'])) {
    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $okMime = ['image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'image/heic' => 'heic', 'image/heif' => 'heif'];
    $n = min(count($_FILES['photos']['name']), MAX_PHOTOS);
    for ($i = 0; $i < $n; $i++) {
        if (($_FILES['photos']['error'][$i] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) continue;
        $tmp = $_FILES['photos']['tmp_name'][$i];
        if (!is_uploaded_file($tmp) || filesize($tmp) > MAX_BYTES) continue;
        $mime = $finfo->file($tmp) ?: '';
        if (!isset($okMime[$mime])) continue;
        $photos[] = ['tmp' => $tmp, 'mime' => $mime, 'name' => 'photo-' . ($i + 1) . '.' . $okMime[$mime]];
    }
}

// ---------- Libellés lisibles ----------
$L = [
  'thermopompe-murale' => 'Thermopompe murale', 'thermopompe-centrale' => 'Thermopompe centrale', 'climatisation' => 'Climatisation',
  'chauffage' => 'Chauffage', 'qualite-air' => 'Qualité de l’air', 'refrigeration' => 'Réfrigération', 'financement' => 'Financement',
  'autre' => 'Autre', 'installation' => 'Installation neuve', 'remplacement' => 'Remplacement', 'reparation' => 'Réparation / panne',
  'entretien' => 'Entretien', 'maison' => 'Maison', 'condo' => 'Condo', 'plex' => 'Duplex / plex', 'multilogement' => 'Multilogement',
  'commercial' => 'Commerce / bureau', 'industriel' => 'Industriel', 'electrique' => 'Plinthes électriques',
  'fournaise-electrique' => 'Fournaise électrique', 'gaz' => 'Gaz naturel', 'mazout' => 'Mazout', 'thermopompe' => 'Thermopompe existante',
  'inconnu' => 'Ne sait pas', 'urgent' => 'URGENT (panne)', '1-mois' => 'D’ici un mois', '3-mois' => 'D’ici 3 mois', 'info' => 'S’informe',
];
$lab = fn(string $k): string => $k === '' ? '—' : ($L[$k] ?? $k);

// ---------- Courriel à ABE ----------
$rows = [
  'Nom' => trim("$prenom $nom"), 'Téléphone' => $telephone, 'Courriel' => $courriel,
  'Adresse des travaux' => trim($adresse . ($cp ? " ($cp)" : '')),
];
if ($type === 'soumission') {
  $rows += ['Type de demande' => $lab($nature), 'Bâtiment' => $lab($batiment), 'Chauffage actuel' => $lab($chauffage), 'Délai' => $lab($delai)];
  if ($estim) $rows['Estimation LogisVert'] = $estim;
}
$rows['Langue du client'] = $fr ? 'Français' : 'Anglais';
$tr = '';
foreach ($rows as $k => $v) { if ($v === '') continue; $tr .= '<tr><td style="padding:8px 12px;color:#5a6a7e;font-size:13px;width:170px;vertical-align:top">' . e($k) . '</td><td style="padding:8px 12px;font-size:15px;font-weight:600;color:#16233a">' . nl2br(e($v)) . '</td></tr>'; }
$telLink = preg_replace('/[^\d+]/', '', $telephone);
$title = $type === 'soumission' ? ($delai === 'urgent' ? 'URGENT · ' : '') . 'Soumission : ' . $lab($service) : 'Message du site';
$html = '<!DOCTYPE html><html lang="fr"><body style="margin:0;background:#f4f2ee;font-family:Arial,sans-serif">'
  . '<div style="max-width:620px;margin:0 auto;background:#fff">'
  . '<div style="background:#0c1d36;padding:24px 28px;border-bottom:5px solid #E8680A"><p style="margin:0;color:#E8680A;font-size:12px;letter-spacing:2px;font-weight:700;text-transform:uppercase">abeclimatisation.com</p>'
  . '<h1 style="margin:6px 0 0;color:#fff;font-size:22px">' . e($title) . '</h1></div>'
  . '<table style="width:100%;border-collapse:collapse;margin:16px 0">' . $tr . '</table>'
  . ($message !== '' ? '<div style="margin:0 28px 20px;padding:14px 16px;background:#f4f2ee;border-left:4px solid #1B3F72;font-size:15px;line-height:1.6">' . nl2br(e($message)) . '</div>' : '')
  . ($photos ? '<p style="margin:0 28px 16px;font-size:14px;color:#5a6a7e">' . count($photos) . ' photo(s) en pièce jointe.</p>' : '')
  . '<p style="margin:0 28px 28px"><a href="tel:' . e($telLink) . '" style="display:inline-block;background:#E8680A;color:#fff;padding:12px 22px;text-decoration:none;font-weight:700">Rappeler ' . e($telephone) . '</a></p>'
  . '<p style="margin:0;padding:14px 28px;background:#f4f2ee;font-size:11px;color:#8794a6">Reçu le ' . date('Y-m-d H:i') . ' · Répondre à ce courriel écrit directement au client.</p>'
  . '</div></body></html>';

$boundary = 'abe_' . bin2hex(random_bytes(12));
$subject  = '=?UTF-8?B?' . base64_encode($title . ' · ' . trim("$prenom $nom")) . '?=';
$headers  = "MIME-Version: 1.0\r\nFrom: ABE Climatisation (site) <" . FROM_EMAIL . ">\r\n";
$headers .= 'Reply-To: =?UTF-8?B?' . base64_encode(header_safe("$prenom $nom")) . "?= <" . header_safe($courriel) . ">\r\n";
$headers .= "Content-Type: multipart/mixed; boundary=\"$boundary\"\r\n";
$body  = "--$boundary\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" . chunk_split(base64_encode($html)) . "\r\n";
foreach ($photos as $p) {
    $body .= "--$boundary\r\nContent-Type: {$p['mime']}; name=\"{$p['name']}\"\r\nContent-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"{$p['name']}\"\r\n\r\n"
           . chunk_split(base64_encode((string)file_get_contents($p['tmp']))) . "\r\n";
}
$body .= "--$boundary--";
$sent = @mail(TO_EMAIL, $subject, $body, $headers, '-f' . FROM_EMAIL);

// ---------- Enregistrement pour le CRM (si configuré) ----------
$saved = false;
$docRoot = rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? dirname(__DIR__)), '/');
$cfgFile = dirname($docRoot) . '/abe-config.php';   // au-dessus de public_html
if (is_file($cfgFile)) {
    try {
        $cfg = require $cfgFile;
        $pdo = new PDO($cfg['db_dsn'], $cfg['db_user'], $cfg['db_pass'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]);
        $st = $pdo->prepare('INSERT INTO demandes (type_demande, langue, service, nature, batiment, chauffage_actuel, delai, prenom, nom, telephone, courriel, adresse, code_postal, message, estimation_logisvert, consentement, courriel_envoye, ip_hash, user_agent)
                             VALUES (:type, :langue, :service, :nature, :batiment, :chauffage, :delai, :prenom, :nom, :tel, :courriel, :adresse, :cp, :message, :estim, 1, :sent, :ip, :ua)');
        $st->execute([':type' => $type, ':langue' => $lang, ':service' => $service ?: null, ':nature' => $nature ?: null, ':batiment' => $batiment ?: null,
            ':chauffage' => $chauffage ?: null, ':delai' => $delai ?: null, ':prenom' => $prenom, ':nom' => $nom ?: null, ':tel' => $telephone,
            ':courriel' => $courriel, ':adresse' => $adresse ?: null, ':cp' => $cp ?: null, ':message' => $message ?: null, ':estim' => $estim ?: null,
            ':sent' => $sent ? 1 : 0, ':ip' => $ipHash, ':ua' => mb_substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255)]);
        $id = (int)$pdo->lastInsertId();
        if ($photos && !empty($cfg['uploads_dir']) && is_dir($cfg['uploads_dir']) && is_writable($cfg['uploads_dir'])) {
            $dir = rtrim($cfg['uploads_dir'], '/') . '/' . date('Y/m') . '/' . $id;
            @mkdir($dir, 0750, true);
            $sf = $pdo->prepare('INSERT INTO demande_fichiers (demande_id, chemin, type_mime, taille) VALUES (?, ?, ?, ?)');
            foreach ($photos as $p) {
                $dest = $dir . '/' . bin2hex(random_bytes(8)) . '-' . $p['name'];
                if (@move_uploaded_file($p['tmp'], $dest)) $sf->execute([$id, $dest, $p['mime'], filesize($dest)]);
            }
        }
        $saved = true;
    } catch (Throwable $ex) {
        error_log('[ABE demande] base de données : ' . $ex->getMessage());
    }
}

if (!$sent && !$saved) reply(false, $T('L’envoi a échoué. Appelez-nous au ' . SITE_PHONE . '.', 'Sending failed. Please call us at ' . SITE_PHONE . '.'), 500);

// ---------- Confirmation au client ----------
$cSubject = '=?UTF-8?B?' . base64_encode($T('Votre demande à ABE Climatisation', 'Your request to ABE Climatisation')) . '?=';
$cHtml = '<!DOCTYPE html><html><body style="margin:0;background:#f4f2ee;font-family:Arial,sans-serif"><div style="max-width:560px;margin:0 auto;background:#fff">'
  . '<div style="background:#0c1d36;padding:22px 26px;border-bottom:5px solid #E8680A"><h1 style="margin:0;color:#fff;font-size:20px">' . e($T('Demande reçue', 'Request received')) . '</h1></div>'
  . '<div style="padding:24px 26px;font-size:15px;line-height:1.7;color:#16233a">'
  . '<p>' . e($T("Bonjour $prenom,", "Hello $prenom,")) . '</p>'
  . '<p>' . e($T('Nous avons bien reçu votre demande. Le propriétaire vous rappelle dans les 24 heures.', 'We have received your request. The owner will call you back within 24 hours.')) . '</p>'
  . '<p>' . e($T('Pour une panne, appelez directement le ', 'For a breakdown, call ')) . '<a href="tel:+14389388530" style="color:#E8680A;font-weight:700">' . SITE_PHONE . '</a>.</p>'
  . '</div><p style="margin:0;padding:14px 26px;background:#f4f2ee;font-size:12px;color:#8794a6">ABE Climatisation Inc. · 6199, boul. Métropolitain Est, Saint-Léonard · RBQ 5747-7218-01</p></div></body></html>';
$cHeaders = "MIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nFrom: ABE Climatisation Inc. <info@abeclimatisation.com>\r\n";
@mail($courriel, $cSubject, $cHtml, $cHeaders, '-finfo@abeclimatisation.com');

reply(true);
