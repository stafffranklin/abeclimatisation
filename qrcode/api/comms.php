<?php
/**
 * Textos (Twilio) et courriels (fonction mail du serveur).
 * Les identifiants Twilio ne sont jamais dans le code : ils se placent dans
 * abe-config.php, au-dessus de public_html (voir abe-config.exemple.php).
 * En mode démonstration, rien ne part : chaque envoi est noté « simulé ».
 */
declare(strict_types=1);

function phone_e164(string $t): ?string {
    $d = preg_replace('/\D/', '', $t) ?? '';
    if (strlen($d) === 10) $d = '1' . $d;
    return (strlen($d) === 11 && $d[0] === '1') ? '+' . $d : null;
}
function sms_ready(): bool { return defined('ABE_TWILIO_SID') && defined('ABE_TWILIO_TOKEN') && defined('ABE_TWILIO_FROM') && ABE_TWILIO_SID && ABE_TWILIO_TOKEN && ABE_TWILIO_FROM; }
function mail_from(): string { return defined('ABE_MAIL_FROM') && ABE_MAIL_FROM ? ABE_MAIL_FROM : 'noreply@' . preg_replace('/^www\./', '', $_SERVER['HTTP_HOST'] ?? 'abeclimatisation.com'); }

function comm_log(string $canal, string $dest, string $sujet, string $corps, string $statut, string $ref = '', string $err = '', string $sid = ''): array {
    q('INSERT INTO comms(canal,dest,sujet,corps,statut,ref,err,sid,t) VALUES(?,?,?,?,?,?,?,?,?)', [$canal, mb_substr($dest, 0, 120), mb_substr($sujet, 0, 200), mb_substr($corps, 0, 1600), $statut, mb_substr($ref, 0, 60), mb_substr($err, 0, 300), $sid, now_ms()]);
    return ['canal' => $canal, 'dest' => $dest, 'statut' => $statut, 'err' => $err];
}

/** Statuts : envoyé, simulé (démo), en attente (Twilio pas configuré), invalide, échec. */
function sms_send(string $to, string $body, string $ref = '', bool $force = false): array {
    $n = phone_e164($to);
    if (!$n) return comm_log('texto', $to, '', $body, 'invalide', $ref, 'Numéro de téléphone invalide');
    if (setting('demo') === '1' && !$force) return comm_log('texto', $n, '', $body, 'simulé', $ref, 'Mode démonstration : aucun texto réel');
    if (!sms_ready()) return comm_log('texto', $n, '', $body, 'en attente', $ref, 'Service de textos pas encore configuré');
    if (!function_exists('curl_init')) return comm_log('texto', $n, '', $body, 'échec', $ref, 'curl absent du serveur');
    $ch = curl_init('https://api.twilio.com/2010-04-01/Accounts/' . rawurlencode(ABE_TWILIO_SID) . '/Messages.json');
    curl_setopt_array($ch, [CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 10, CURLOPT_USERPWD => ABE_TWILIO_SID . ':' . ABE_TWILIO_TOKEN,
        CURLOPT_POSTFIELDS => http_build_query(['To' => $n, 'From' => ABE_TWILIO_FROM, 'Body' => $body])]);
    $res = curl_exec($ch); $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE); $cerr = curl_error($ch); curl_close($ch);
    $j = json_decode((string)$res, true) ?: [];
    if ($code >= 200 && $code < 300) return comm_log('texto', $n, '', $body, 'envoyé', $ref, '', (string)($j['sid'] ?? ''));
    return comm_log('texto', $n, '', $body, 'échec', $ref, $cerr ?: ('Twilio ' . $code . ' : ' . ($j['message'] ?? '')));
}

function mail_send(string $to, string $subject, string $body, string $ref = '', bool $force = false): array {
    $to = trim($to);
    if (!filter_var($to, FILTER_VALIDATE_EMAIL)) return comm_log('courriel', $to, $subject, $body, 'invalide', $ref, 'Adresse courriel invalide');
    if (setting('demo') === '1' && !$force) return comm_log('courriel', $to, $subject, $body, 'simulé', $ref, 'Mode démonstration : aucun courriel réel');
    $from = mail_from(); $name = setting('co_nom') ?: 'ABE Climatisation';
    $headers = 'From: ' . mb_encode_mimeheader($name, 'UTF-8') . ' <' . $from . ">\r\n" . 'Reply-To: ' . (setting('co_courriel') ?: $from) . "\r\n" .
        "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\nX-Mailer: ABE";
    $ok = @mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, $headers, '-f' . $from);
    return comm_log('courriel', $to, $subject, $body, $ok ? 'envoyé' : 'échec', $ref, $ok ? '' : 'Le serveur a refusé l’envoi');
}

/** Gabarits de messages, avec la signature de l'entreprise. */
function msg_fill(string $tpl, array $v): string {
    foreach ($v as $k => $x) $tpl = str_replace('{' . $k . '}', (string)$x, $tpl);
    return trim(preg_replace('/\{[a-z_]+\}/', '', $tpl) ?? $tpl);
}
function site_url(string $path = ''): string {
    $h = $_SERVER['HTTP_HOST'] ?? 'abeclimatisation.com';
    return 'https://' . $h . $path;
}
