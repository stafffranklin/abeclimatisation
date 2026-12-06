<?php
/**
 * ABE Climatisation — Traitement formulaire de soumission
 * KiffLabs © 2026
 */

// Sécurité
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Location: index.html');
    exit;
}

// Récupérer les données
$prenom  = htmlspecialchars(strip_tags($_POST['prenom']    ?? ''));
$nom     = htmlspecialchars(strip_tags($_POST['nom']       ?? ''));
$tel     = htmlspecialchars(strip_tags($_POST['telephone'] ?? ''));
$email   = filter_var($_POST['courriel'] ?? '', FILTER_SANITIZE_EMAIL);
$adresse = htmlspecialchars(strip_tags($_POST['adresse']   ?? ''));
$service = htmlspecialchars(strip_tags($_POST['service']   ?? ''));
$message = htmlspecialchars(strip_tags($_POST['message']   ?? ''));
$date    = date('d/m/Y H:i');
$ip      = $_SERVER['REMOTE_ADDR'] ?? 'N/A';

// Validation minimale
if (empty($prenom) || empty($tel) || empty($service)) {
    header('Location: index.html#form?soumission=erreur');
    exit;
}

// ── Email principal à André ──
$to      = 'abeclimatisation@gmail.com';
$subject = "=?UTF-8?B?" . base64_encode("🔔 Nouvelle soumission — $prenom $nom | $service") . "?=";

$body = '<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8">
<style>
body{font-family:Arial,sans-serif;background:#f4f7fc;margin:0;padding:20px;color:#1e2d42}
.wrap{max-width:620px;margin:0 auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.1)}
.header{background:#1B3F72;padding:28px 32px}
.header h1{color:#fff;margin:0;font-size:20px;font-weight:900;letter-spacing:-.3px}
.header p{color:rgba(255,255,255,.7);margin:5px 0 0;font-size:13px}
.badge{display:inline-block;background:#E8680A;color:#fff;font-size:12px;font-weight:700;padding:4px 14px;border-radius:20px;margin-top:10px}
.body{padding:28px 32px}
.sec{font-size:10px;font-weight:800;letter-spacing:1.5px;text-transform:uppercase;color:#E8680A;margin:20px 0 10px;border-bottom:2px solid #f0f4fb;padding-bottom:5px}
.field{display:flex;margin-bottom:10px;align-items:flex-start}
.label{font-size:13px;font-weight:700;color:#5a6a7e;width:130px;flex-shrink:0;padding-top:1px}
.value{font-size:14px;color:#1e2d42;font-weight:600}
.value a{color:#1B3F72;text-decoration:none}
.service-box{background:#f4f7fc;border:2px solid #E8680A;border-radius:8px;padding:16px 20px;margin:14px 0}
.s-label{font-size:11px;font-weight:800;color:#E8680A;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px}
.s-value{font-size:20px;font-weight:900;color:#1B3F72}
.msg-box{background:#f9fafb;border-left:4px solid #1B3F72;padding:14px 16px;border-radius:0 6px 6px 0;font-size:14px;line-height:1.75;color:#2d3a4a;margin-top:8px}
.cta{display:inline-block;background:#E8680A;color:#fff !important;padding:14px 28px;border-radius:7px;font-size:16px;font-weight:700;text-decoration:none;margin-top:20px}
.meta{font-size:11px;color:#b0bcc8;margin-top:16px;padding-top:10px;border-top:1px solid #f0f4fb}
.footer{background:#f4f7fc;padding:16px 32px;border-top:1px solid #e5eaf2}
.footer p{font-size:11px;color:#94a3b5;margin:0;line-height:1.7}
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <h1>🔔 Nouvelle demande de soumission</h1>
    <p>ABE Climatisation Inc. — Formulaire du site web</p>
    <span class="badge">Reçu le ' . $date . '</span>
  </div>
  <div class="body">

    <div class="sec">👤 Informations du client</div>
    <div class="field">
      <span class="label">Prénom & Nom</span>
      <span class="value">' . $prenom . ' ' . $nom . '</span>
    </div>
    <div class="field">
      <span class="label">Téléphone</span>
      <span class="value"><a href="tel:' . preg_replace('/\D/','',$tel) . '">' . $tel . '</a></span>
    </div>';

if (!empty($email)) {
    $body .= '
    <div class="field">
      <span class="label">Courriel</span>
      <span class="value"><a href="mailto:' . $email . '">' . $email . '</a></span>
    </div>';
}

if (!empty($adresse)) {
    $body .= '
    <div class="field">
      <span class="label">Adresse</span>
      <span class="value">' . $adresse . '</span>
    </div>';
}

$body .= '
    <div class="sec">🔧 Service demandé</div>
    <div class="service-box">
      <div class="s-label">Service requis</div>
      <div class="s-value">' . $service . '</div>
    </div>';

if (!empty($message)) {
    $body .= '
    <div class="sec">💬 Message du client</div>
    <div class="msg-box">' . nl2br($message) . '</div>';
}

$tel_clean = preg_replace('/\D/', '', $tel);
$body .= '
    <a href="tel:' . $tel_clean . '" class="cta">📞 Rappeler maintenant</a>
    <p class="meta">
      Envoyé depuis abeclimatisation.com &nbsp;·&nbsp; IP : ' . $ip . '
    </p>
  </div>
  <div class="footer">
    <p><strong>ABE Climatisation Inc.</strong> · 6245 Bd Métropolitain E, Montréal QC H1P 1X7 · RBQ : 5747-7218-01</p>
    <p>Site réalisé par <strong>KiffLabs</strong> · kifflabs.com</p>
  </div>
</div>
</body>
</html>';

// Headers email André
$headers  = "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/html; charset=UTF-8\r\n";
$headers .= "From: ABE Climatisation Site <noreply@abeclimatisation.com>\r\n";
if (!empty($email)) {
    $headers .= "Reply-To: $prenom $nom <$email>\r\n";
}
$headers .= "X-Mailer: PHP/" . phpversion();

$sent = mail($to, $subject, $body, $headers);

// ── Email de confirmation au client ──
if (!empty($email) && filter_var($email, FILTER_VALIDATE_EMAIL)) {
    $subject_client = "=?UTF-8?B?" . base64_encode("✅ Votre demande de soumission — ABE Climatisation Inc.") . "?=";

    $body_client = '<!DOCTYPE html>
<html lang="fr">
<head><meta charset="UTF-8">
<style>
body{font-family:Arial,sans-serif;background:#f4f7fc;margin:0;padding:20px}
.wrap{max-width:580px;margin:0 auto;background:#fff;border-radius:10px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,.1)}
.header{background:#1B3F72;padding:28px 32px}
.header h1{color:#fff;margin:0;font-size:20px;font-weight:900}
.header p{color:rgba(255,255,255,.7);margin:5px 0 0;font-size:13px}
.body{padding:28px 32px}
.body p{font-size:15px;line-height:1.8;color:#2d3a4a;margin:0 0 14px}
.hl{background:#f4f7fc;border-left:4px solid #E8680A;padding:14px 18px;border-radius:0 6px 6px 0;font-size:16px;font-weight:700;color:#1B3F72;margin:16px 0}
.cta{display:inline-block;background:#E8680A;color:#fff !important;padding:14px 28px;border-radius:7px;font-size:16px;font-weight:700;text-decoration:none;margin-top:6px}
.note{font-size:13px;color:#5a6a7e;margin-top:20px !important}
.footer{background:#f4f7fc;padding:16px 32px;border-top:1px solid #e5eaf2}
.footer p{font-size:11px;color:#94a3b5;margin:0;line-height:1.7}
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <h1>✅ Demande bien reçue !</h1>
    <p>ABE Climatisation Inc. — Confirmation de soumission</p>
  </div>
  <div class="body">
    <p>Bonjour <strong>' . $prenom . '</strong>,</p>
    <p>Nous avons bien reçu votre demande de soumission. Notre équipe vous contactera dans les <strong>24 heures</strong>.</p>
    <div class="hl">📋 Service demandé : ' . $service . '</div>
    <p>En attendant, vous pouvez nous joindre directement :</p>
    <a href="tel:4389388530" class="cta">📞 438 938-8530</a>
    <p class="note">Merci de votre confiance. — <strong>La référence du confort durable.</strong></p>
  </div>
  <div class="footer">
    <p><strong>ABE Climatisation Inc.</strong> · 6245 Bd Métropolitain E, Montréal QC H1P 1X7</p>
    <p>RBQ : 5747-7218-01 · abeclimatisation.com</p>
  </div>
</div>
</body>
</html>';

    $headers_client  = "MIME-Version: 1.0\r\n";
    $headers_client .= "Content-Type: text/html; charset=UTF-8\r\n";
    $headers_client .= "From: ABE Climatisation Inc. <info@abeclimatisation.com>\r\n";
    $headers_client .= "X-Mailer: PHP/" . phpversion();

    mail($email, $subject_client, $body_client, $headers_client);
}

// ── Redirection finale ──
if ($sent) {
    header('Location: index.html?soumission=ok#form');
} else {
    header('Location: index.html?soumission=erreur#form');
}
exit;
?>
