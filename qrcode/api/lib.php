<?php
/**
 * ABE Technicien · serveur (bibliothèque commune)
 * Base SQLite dans un dossier privé au-dessus de public_html (abe-data/).
 * Si un fichier abe-config.php au-dessus de public_html définit ABE_DB_DSN,
 * ABE_DB_USER et ABE_DB_PASS, la base MySQL est utilisée à la place.
 * Aucun mot de passe dans ce fichier. TagVolt Agency, 2026.
 */
declare(strict_types=1);

const ABE_TZ = 'America/Toronto';
const CHECKLIST = ['Filtres nettoyés', 'Serpentins nettoyés', 'Drain vérifié', 'Pression du réfrigérant vérifiée', 'Connexions électriques serrées', 'Essai chauffage et climatisation'];
date_default_timezone_set(ABE_TZ);

function priv_dir(): string {
    $d = dirname($_SERVER['DOCUMENT_ROOT'] ?? dirname(__DIR__, 2)) . '/abe-data';
    if (!is_dir($d)) @mkdir($d, 0750, true);
    if (!is_dir($d . '/media')) @mkdir($d . '/media', 0750, true);
    return $d;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    $cfg = dirname($_SERVER['DOCUMENT_ROOT'] ?? dirname(__DIR__, 2)) . '/abe-config.php';
    if (is_file($cfg)) require_once $cfg;
    if (defined('ABE_DB_DSN')) {
        $pdo = new PDO(ABE_DB_DSN, defined('ABE_DB_USER') ? ABE_DB_USER : null, defined('ABE_DB_PASS') ? ABE_DB_PASS : null);
    } else {
        $pdo = new PDO('sqlite:' . priv_dir() . '/abe.sqlite');
        $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;');
    }
    $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    schema($pdo);
    return $pdo;
}

function q(string $sql, array $p = []): PDOStatement {
    $s = db()->prepare($sql); $s->execute($p);
    if (preg_match('/^\s*(?:INSERT|UPDATE|DELETE)(?:\s+OR\s+\w+)?\s+(?:INTO\s+|FROM\s+)?(\w+)/i', $sql, $m) && $s->rowCount() > 0
        && !in_array(strtolower($m[1]), ['settings', 'tokens', 'ratelimit', 'typing', 'audit', 'push_subs'], true)) bump();
    return $s;
}
/* Compteur de révision : chaque écriture utile l'augmente, les écrans le surveillent (synchronisation instantanée). */
function bump(): void { static $n = 0; if ($n++) return; db()->exec("UPDATE settings SET v=CAST(v AS INTEGER)+1 WHERE k='rev'"); }
function all(string $sql, array $p = []): array { return q($sql, $p)->fetchAll(); }
function one(string $sql, array $p = []): ?array { $r = q($sql, $p)->fetch(); return $r ?: null; }
function val(string $sql, array $p = []) { $r = q($sql, $p)->fetchColumn(); return $r === false ? null : $r; }
function setting(string $k, ?string $v = null): ?string {
    if ($v !== null) { q('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO UPDATE SET v=excluded.v', [$k, $v]); return $v; }
    $r = val('SELECT v FROM settings WHERE k=?', [$k]); return $r === null ? null : (string)$r;
}
function today(int $off = 0): string { return date('Y-m-d', strtotime(($off >= 0 ? '+' : '') . $off . ' day')); }
function now_ms(): int { return (int)round(microtime(true) * 1000); }
function jd($v): string { return json_encode($v, JSON_UNESCAPED_UNICODE); }
function jdec(?string $s, $def = []) { if ($s === null || $s === '') return $def; $v = json_decode($s, true); return $v === null ? $def : $v; }
function clean($v, int $max = 500): string { $v = is_scalar($v) ? (string)$v : ''; $v = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $v) ?? ''; return mb_substr(trim($v), 0, $max); }

function out($data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $msg, int $code = 400): void { out(['ok' => false, 'message' => $msg], $code); }

function audit(?int $uid, string $action, string $detail = ''): void {
    q('INSERT INTO audit(user_id,action,detail,t) VALUES(?,?,?,?)', [$uid, $action, mb_substr($detail, 0, 500), now_ms()]);
}

/* ---------- schéma ---------- */
function schema(PDO $pdo): void {
    $v = (int)($pdo->query("SELECT name FROM sqlite_master WHERE type='table' AND name='settings'")->fetchColumn() ? $pdo->query("SELECT v FROM settings WHERE k='schema'")->fetchColumn() : 0);
    if ($v >= 4) return;
    if ($v < 1) {
    $pdo->exec(<<<SQL
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY, prenom TEXT NOT NULL, nom TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'tech', pin_hash TEXT NOT NULL, camion TEXT, tel TEXT, actif INTEGER NOT NULL DEFAULT 1, fails INTEGER NOT NULL DEFAULT 0, lock_until INTEGER NOT NULL DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS tokens(token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id), expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS clients(id INTEGER PRIMARY KEY, nom TEXT NOT NULL, tel TEXT, courriel TEXT, rue TEXT, quartier TEXT, acces TEXT, notes TEXT, consent_sms INTEGER NOT NULL DEFAULT 1, created INTEGER);
CREATE TABLE IF NOT EXISTS labels(id TEXT PRIMARY KEY, created INTEGER);
CREATE TABLE IF NOT EXISTS units(id TEXT PRIMARY KEY, client_id INTEGER REFERENCES clients(id), type TEXT, marque TEXT, modele TEXT, serie TEXT, btu INTEGER, refr TEXT, installed TEXT, freq INTEGER NOT NULL DEFAULT 12, garanties TEXT, photo TEXT, scans INTEGER NOT NULL DEFAULT 0, created INTEGER);
CREATE TABLE IF NOT EXISTS jobs(id INTEGER PRIMARY KEY, date TEXT NOT NULL, heure TEXT NOT NULL, tech_id INTEGER REFERENCES users(id), client_id INTEGER REFERENCES clients(id), unit_id TEXT, type TEXT NOT NULL, note TEXT, statut TEXT NOT NULL DEFAULT 'todo', created INTEGER, updated INTEGER);
CREATE INDEX IF NOT EXISTS jobs_date ON jobs(date, tech_id);
CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY, no TEXT UNIQUE, job_id INTEGER, unit_id TEXT, client_id INTEGER, tech_id INTEGER, date TEXT, start TEXT, fin TEXT, dur INTEGER, type TEXT, checks TEXT, mes TEXT, parts TEXT, note TEXT, interne TEXT, reco TEXT, sig TEXT, note5 INTEGER, avant TEXT, apres TEXT, facture_id INTEGER, created INTEGER);
CREATE INDEX IF NOT EXISTS reports_unit ON reports(unit_id);
CREATE TABLE IF NOT EXISTS messages(id INTEGER PRIMARY KEY, tech_id INTEGER NOT NULL, sender TEXT NOT NULL, who TEXT, text TEXT NOT NULL, t INTEGER NOT NULL, read_tech INTEGER NOT NULL DEFAULT 0, read_office INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS notifs(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, ico TEXT, title TEXT, text TEXT, go TEXT, t INTEGER, lu INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS catalog(id INTEGER PRIMARY KEY, nom TEXT NOT NULL, prix REAL NOT NULL DEFAULT 0, sorte TEXT NOT NULL DEFAULT 'travail', unite TEXT, minimum INTEGER NOT NULL DEFAULT 0, actif INTEGER NOT NULL DEFAULT 1);
CREATE TABLE IF NOT EXISTS stock(tech_id INTEGER NOT NULL, part_id INTEGER NOT NULL, qty REAL NOT NULL DEFAULT 0, PRIMARY KEY(tech_id, part_id));
CREATE TABLE IF NOT EXISTS quotes(id INTEGER PRIMARY KEY, no TEXT UNIQUE, client_id INTEGER, unit_id TEXT, tech_id INTEGER, date TEXT, lines TEXT, note TEXT, sub REAL, tps REAL, tvq REAL, total REAL, sig TEXT, statut TEXT NOT NULL DEFAULT 'envoyée', created INTEGER);
CREATE TABLE IF NOT EXISTS invoices(id INTEGER PRIMARY KEY, no TEXT UNIQUE, client_id INTEGER, report_id INTEGER, quote_id INTEGER, date TEXT, echeance TEXT, lines TEXT, sub REAL, tps REAL, tvq REAL, total REAL, statut TEXT NOT NULL DEFAULT 'à payer', paid_at TEXT, mode TEXT, created INTEGER);
CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, unit_id TEXT, symptoms TEXT, message TEXT, nom TEXT, tel TEXT, date TEXT, statut TEXT NOT NULL DEFAULT 'nouvelle', job_id INTEGER, created INTEGER);
CREATE TABLE IF NOT EXISTS reminders(unit_id TEXT PRIMARY KEY, date TEXT, canal TEXT);
CREATE TABLE IF NOT EXISTS push_subs(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, endpoint TEXT UNIQUE NOT NULL, created INTEGER);
CREATE TABLE IF NOT EXISTS clock(user_id INTEGER NOT NULL, date TEXT NOT NULL, in_t INTEGER, out_t INTEGER, PRIMARY KEY(user_id, date));
CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY, user_id INTEGER, action TEXT, detail TEXT, t INTEGER);
CREATE TABLE IF NOT EXISTS ratelimit(k TEXT PRIMARY KEY, n INTEGER, t INTEGER);
SQL);
    $pdo->exec("INSERT INTO settings(k,v) VALUES('schema','1') ON CONFLICT(k) DO UPDATE SET v='1'");
    $pdo->exec("INSERT INTO settings(k,v) VALUES('rev','1') ON CONFLICT(k) DO NOTHING");
    seed();
    }
    if ($v < 2) migrate_v2($pdo);
    if ($v < 3) migrate_v3($pdo);
    migrate_v4($pdo);
}
/* v4 : messages supprimés pour tous ou masqués pour soi. */
function migrate_v4(PDO $pdo): void {
    $cols = array_column($pdo->query('PRAGMA table_info(messages)')->fetchAll(PDO::FETCH_ASSOC), 'name');
    foreach (['del_all', 'hid_tech', 'hid_office', 'mod_t'] as $c) if (!in_array($c, $cols, true)) $pdo->exec("ALTER TABLE messages ADD COLUMN $c INTEGER NOT NULL DEFAULT 0");
    $pdo->exec('CREATE INDEX IF NOT EXISTS messages_mod ON messages(tech_id, mod_t)');
    $pdo->exec("INSERT INTO settings(k,v) VALUES('schema','4') ON CONFLICT(k) DO UPDATE SET v='4'");
}
/* v3 : réglages de l'entreprise, journal des textos et courriels. */
const CO_DEFAULTS = ['co_nom' => 'ABE Climatisation Inc.', 'co_adresse' => '6199 boulevard Métropolitain Est, Saint-Léonard (Québec) H1P 1X7', 'co_tel' => '438 938-8530',
    'co_courriel' => 'info@abeclimatisation.com', 'co_site' => 'abeclimatisation.com', 'co_rbq' => '5747-7218-01', 'co_tps' => '', 'co_tvq' => '', 'co_interac' => 'info@abeclimatisation.com',
    'co_resp_nom' => '', 'co_resp_courriel' => 'info@abeclimatisation.com', 'co_serveur' => 'chez notre hébergeur Hostinger, dans un centre de données situé aux États-Unis',
    'co_msg_route' => 'Bonjour, ici {entreprise}. {tech} est en route vers chez vous. Pour nous joindre : {tel}.',
    'co_msg_rappel' => 'Bonjour {client}, l’entretien de votre {appareil} est recommandé vers le {date}. Prenez rendez-vous au {tel} ou ici : {lien}. {entreprise}. Répondez STOP pour ne plus recevoir de rappels.',
    'co_msg_doc' => 'Bonjour {client}, voici votre {document} {no} de {entreprise} ({montant}) : {lien}'];
function migrate_v3(PDO $pdo): void {
    $pdo->exec('CREATE TABLE IF NOT EXISTS comms(id INTEGER PRIMARY KEY, canal TEXT, dest TEXT, sujet TEXT, corps TEXT, statut TEXT, ref TEXT, err TEXT, sid TEXT, t INTEGER)');
    $st = $pdo->prepare('INSERT INTO settings(k,v) VALUES(?,?) ON CONFLICT(k) DO NOTHING');
    foreach (CO_DEFAULTS as $k => $v) $st->execute([$k, $v]);
    $pdo->exec("INSERT INTO settings(k,v) VALUES('schema','3') ON CONFLICT(k) DO UPDATE SET v='3'");
}
function entreprise(): array { $o = []; foreach (CO_DEFAULTS as $k => $v) if (!str_starts_with($k, 'co_msg')) $o[substr($k, 3)] = setting($k) ?? $v; return $o; }

/* Sauvegarde automatique : une copie de la base par jour (30 gardées), faite à la première requête du jour. */
function backup_dir(): string { $d = priv_dir() . '/backups'; if (!is_dir($d)) @mkdir($d, 0750, true); return $d; }
function backup_now(string $suffix = ''): ?string {
    if (defined('ABE_DB_DSN')) return null;
    $f = backup_dir() . '/abe-' . date('Y-m-d') . $suffix . '.sqlite';
    if (is_file($f)) @unlink($f);
    try { db()->exec('VACUUM INTO ' . db()->quote($f)); }
    catch (Throwable $e) { db()->exec('PRAGMA wal_checkpoint(FULL)'); if (!@copy(priv_dir() . '/abe.sqlite', $f)) return null; }
    $all = glob(backup_dir() . '/abe-*.sqlite') ?: []; rsort($all);
    foreach (array_slice($all, 30) as $old) @unlink($old);
    return $f;
}
function backup_daily(): void {
    if (setting('backup_day') === today()) return;
    setting('backup_day', today());
    backup_now();
}
function backups_list(): array {
    $o = []; foreach (glob(backup_dir() . '/abe-*.sqlite') ?: [] as $f) $o[] = ['nom' => basename($f), 'taille' => filesize($f), 't' => filemtime($f) * 1000];
    usort($o, fn($a, $b) => $b['t'] <=> $a['t']); return $o;
}
/* v2 : pièces jointes dans le chat, chiffrement des notifications, liens clients des factures et soumissions. */
function migrate_v2(PDO $pdo): void {
    $cols = function ($t) use ($pdo) { return array_column($pdo->query("PRAGMA table_info($t)")->fetchAll(PDO::FETCH_ASSOC), 'name'); };
    $add = function ($t, $defs) use ($pdo, $cols) { $have = $cols($t); foreach ($defs as $c => $type) if (!in_array($c, $have, true)) $pdo->exec("ALTER TABLE $t ADD COLUMN $c $type"); };
    $add('messages', ['kind' => 'TEXT', 'file' => 'TEXT', 'fname' => 'TEXT', 'ftype' => 'TEXT', 'fsize' => 'INTEGER', 'cid' => 'TEXT']);
    $add('push_subs', ['p256dh' => 'TEXT', 'auth' => 'TEXT', 'last_code' => 'INTEGER', 'last_t' => 'INTEGER', 'ua' => 'TEXT']);
    $add('quotes', ['token' => 'TEXT', 'signed_at' => 'INTEGER', 'signed_by' => 'TEXT']);
    $add('invoices', ['token' => 'TEXT', 'tech_id' => 'INTEGER', 'note' => 'TEXT']);
    $pdo->exec('CREATE TABLE IF NOT EXISTS typing(tech_id INTEGER NOT NULL, side TEXT NOT NULL, t INTEGER NOT NULL, PRIMARY KEY(tech_id, side))');
    $pdo->exec('CREATE INDEX IF NOT EXISTS messages_tech ON messages(tech_id, id)');
    $pdo->exec("INSERT INTO settings(k,v) VALUES('rev','1') ON CONFLICT(k) DO NOTHING");
    $pdo->exec("INSERT INTO settings(k,v) VALUES('schema','2') ON CONFLICT(k) DO UPDATE SET v='2'");
}

/* ---------- authentification ---------- */
function auth(?string $role = null): array {
    $tok = $_SERVER['HTTP_X_ABE_TOKEN'] ?? '';
    if (!preg_match('/^[a-f0-9]{64}$/', $tok)) fail('Session expirée, reconnectez-vous.', 401);
    $u = one('SELECT u.* FROM tokens t JOIN users u ON u.id=t.user_id WHERE t.token=? AND t.expires>? AND u.actif=1', [hash('sha256', $tok), time()]);
    if (!$u) fail('Session expirée, reconnectez-vous.', 401);
    if ($role === 'admin' && $u['role'] !== 'admin') fail('Réservé au bureau.', 403);
    unset($u['pin_hash']);
    return $u;
}
function ratelimit(string $k, int $max, int $win): bool {
    $r = one('SELECT n,t FROM ratelimit WHERE k=?', [$k]);
    $now = time();
    if (!$r || $r['t'] < $now - $win) { q('INSERT INTO ratelimit(k,n,t) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=1,t=excluded.t', [$k, $now]); return true; }
    if ($r['n'] >= $max) return false;
    q('UPDATE ratelimit SET n=n+1 WHERE k=?', [$k]); return true;
}
function ip_key(): string { return substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|abe'), 0, 20); }

/* ---------- photos ---------- */
function save_photo(string $dataUrl): ?string {
    if (!preg_match('#^data:image/(jpeg|png|webp);base64,#', $dataUrl, $m)) return null;
    $bin = base64_decode(substr($dataUrl, strpos($dataUrl, ',') + 1), true);
    if ($bin === false || strlen($bin) > 6 * 1024 * 1024) return null;
    $info = @getimagesizefromstring($bin);
    if (!$info || !in_array($info[2], [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP], true)) return null;
    $id = bin2hex(random_bytes(12)) . ($info[2] === IMAGETYPE_PNG ? 'p' : 'j');
    file_put_contents(priv_dir() . '/media/' . $id, $bin);
    return $id;
}
const FILE_TYPES = ['image/jpeg' => 'j', 'image/png' => 'p', 'image/webp' => 'w', 'image/gif' => 'g', 'application/pdf' => 'f',
    'audio/webm' => 'a', 'audio/ogg' => 'o', 'audio/mp4' => 'm', 'audio/x-m4a' => 'm', 'audio/aac' => 'c', 'audio/mpeg' => 'u', 'audio/wav' => 'r',
    'video/mp4' => 'v', 'video/quicktime' => 'q', 'video/webm' => 'e', 'text/plain' => 't',
    'application/msword' => 'd', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'd',
    'application/vnd.ms-excel' => 'x', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' => 'x'];
/** Pièce jointe du chat (data URL) : type vérifié, 20 Mo au plus, nom aléatoire hors du site public. */
function save_file(string $dataUrl): ?array {
    if (!preg_match('#^data:([a-z0-9.+/-]+)((?:;(?!base64,)[^;,]+)*);base64,#i', $dataUrl, $m)) return null;
    $mime = strtolower($m[1]); if ($mime === 'audio/x-m4a') $mime = 'audio/mp4';
    if (!isset(FILE_TYPES[$mime])) return null;
    $bin = base64_decode(substr($dataUrl, strlen($m[0])), true);
    if ($bin === false || $bin === '' || strlen($bin) > 20 * 1024 * 1024) return null;
    if (str_starts_with($mime, 'image/') && !@getimagesizefromstring($bin)) return null;
    if ($mime === 'application/pdf' && !str_starts_with($bin, '%PDF')) return null;
    $id = bin2hex(random_bytes(12)) . FILE_TYPES[$mime];
    file_put_contents(priv_dir() . '/media/' . $id, $bin);
    return [$id, $mime, strlen($bin)];
}
function message_out(array $m): array {
    if (!empty($m['del_all'])) return ['id' => (int)$m['id'], 'sender' => $m['sender'], 'who' => $m['who'], 'text' => '', 't' => (int)$m['t'], 'kind' => 'deleted', 'del' => 1, 'file' => null,
        'read_tech' => 1, 'read_office' => 1, 'cid' => $m['cid'], 'tech_id' => (int)$m['tech_id']];
    return ['id' => (int)$m['id'], 'sender' => $m['sender'], 'who' => $m['who'], 'text' => $m['text'], 't' => (int)$m['t'], 'kind' => $m['kind'] ?: 'text',
        'file' => $m['file'] ? '/qrcode/api/?a=fichier&id=' . $m['file'] : null, 'fname' => $m['fname'], 'ftype' => $m['ftype'], 'fsize' => (int)$m['fsize'],
        'read_tech' => (int)$m['read_tech'], 'read_office' => (int)$m['read_office'], 'cid' => $m['cid'], 'tech_id' => (int)$m['tech_id']];
}
/** Enregistre un message (texte et/ou pièce jointe) dans le fil d'un technicien. */
function msg_insert(int $tech, string $side, string $who, array $IN): array {
    $cid = clean($IN['cid'] ?? '', 40);
    if ($cid && ($d = one('SELECT * FROM messages WHERE tech_id=? AND cid=?', [$tech, $cid]))) return $d;
    $txt = clean($IN['text'] ?? '', 2000);
    $f = null; $fname = null; $kind = 'text';
    if (!empty($IN['file']) && is_string($IN['file'])) {
        $f = save_file($IN['file']); if (!$f) fail('Ce fichier ne peut pas être envoyé (type non accepté ou plus de 20 Mo).');
        $fname = clean($IN['fname'] ?? '', 120) ?: 'fichier';
        $kind = str_starts_with($f[1], 'image/') ? 'image' : (str_starts_with($f[1], 'audio/') ? 'audio' : (str_starts_with($f[1], 'video/') ? 'video' : 'file'));
    }
    if ($txt === '' && !$f) fail('Message vide.');
    q('INSERT INTO messages(tech_id,sender,who,text,t,read_tech,read_office,kind,file,fname,ftype,fsize,cid) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)',
        [$tech, $side, $who, $txt, now_ms(), $side === 'tech' ? 1 : 0, $side === 'bureau' ? 1 : 0, $kind, $f[0] ?? null, $fname, $f[1] ?? null, $f[2] ?? null, $cid ?: null]);
    q('DELETE FROM typing WHERE tech_id=? AND side=?', [$tech, $side]);
    return one('SELECT * FROM messages WHERE id=?', [(int)db()->lastInsertId()]);
}
function msg_preview(array $m): string {
    $k = $m['kind'] ?: 'text';
    $p = ['image' => '📷 Photo', 'audio' => '🎤 Message vocal', 'video' => '🎬 Vidéo', 'file' => '📎 ' . ($m['fname'] ?: 'Fichier')][$k] ?? '';
    return trim(($p ? $p . ' ' : '') . $m['text']);
}
function doc_token(string $table, array $row): string {
    if (!empty($row['token'])) return $row['token'];
    $t = bin2hex(random_bytes(16)); q("UPDATE $table SET token=? WHERE id=?", [$t, $row['id']]); return $t;
}
function photo_url(?string $p): ?string {
    if (!$p) return null;
    if ($p[0] === '/') return $p;
    return '/qrcode/api/?a=photo&id=' . $p;
}
function photos_urls($arr): array { return array_values(array_filter(array_map('photo_url', is_array($arr) ? $arr : []))); }

/* ---------- calculs ---------- */
function add_months(string $d, int $m): string { return date('Y-m-d', strtotime($d . ' +' . $m . ' month')); }
function days_until(string $d): int { return (int)round((strtotime($d . ' 12:00') - strtotime(today() . ' 12:00')) / 86400); }
function unit_full(array $u, bool $public = false): array {
    $hist = all('SELECT r.*, us.prenom || \' \' || substr(us.nom,1,1) || \'.\' AS tech FROM reports r LEFT JOIN users us ON us.id=r.tech_id WHERE r.unit_id=? ORDER BY r.date, r.id', [$u['id']]);
    $c = $u['client_id'] ? one('SELECT * FROM clients WHERE id=?', [$u['client_id']]) : null;
    $last = null; $lastMaint = null;
    foreach ($hist as $h) { $last = $h; if (in_array($h['type'], ['Entretien', 'Installation'], true)) $lastMaint = $h; }
    $base = $lastMaint['date'] ?? ($u['installed'] ?: today());
    $next = add_months($base, (int)$u['freq']);
    $due = days_until($next);
    $status = $due < 0 ? 'late' : ($due <= 45 ? 'soon' : 'ok');
    $gar = array_map(function ($g) use ($u) { $fin = add_months($u['installed'] ?: today(), (int)$g['ans'] * 12); return ['nom' => $g['nom'], 'ans' => (int)$g['ans'], 'fin' => $fin, 'reste' => days_until($fin)]; }, jdec($u['garanties']));
    $H = array_map(function ($h) use ($public) {
        $o = ['id' => (int)$h['id'], 'no' => $h['no'], 'date' => $h['date'], 'type' => $h['type'], 'tech' => $h['tech'] ?: 'ABE', 'note' => $h['note'], 'checks' => jdec($h['checks']),
            'photos' => array_slice(array_merge(photos_urls(jdec($h['avant'])), photos_urls(jdec($h['apres']))), 0, 4), 'sig' => photo_url($h['sig'])];
        if (!$public) { $o['interne'] = $h['interne']; $o['note5'] = $h['note5'] ? (int)$h['note5'] : null; }
        return $o;
    }, $hist);
    $r = ['id' => $u['id'], 'site' => $c['nom'] ?? 'Client', 'quartier' => $c['quartier'] ?? '', 'rue' => $c['rue'] ?? '', 'type' => $u['type'], 'marque' => $u['marque'], 'modele' => $u['modele'], 'serie' => $u['serie'],
        'btu' => (int)$u['btu'], 'refr' => $u['refr'], 'installed' => $u['installed'], 'freq' => (int)$u['freq'], 'photo' => photo_url($u['photo']) ?: '/assets/img/realisations/thermopompe-gree-support-toiture-720.webp',
        'garanties' => $gar, 'hist' => $H, 'next' => $next, 'dueIn' => $due, 'status' => $status, 'statusLabel' => ['late' => 'Entretien en retard', 'soon' => 'Entretien à prévoir', 'ok' => 'À jour'][$status],
        'lastVisit' => $last['date'] ?? $u['installed'], 'scans' => (int)$u['scans']];
    if (!$public) {
        $r['client_id'] = $u['client_id'] ? (int)$u['client_id'] : null; $r['client'] = $c;
        $rem = one('SELECT date, canal FROM reminders WHERE unit_id=?', [$u['id']]); $r['reminder'] = $rem;
    }
    return $r;
}
function next_no(string $table, string $prefix): string {
    $base = $prefix . date('ymd') . '-';
    $n = (int)val("SELECT COUNT(*) FROM $table WHERE no LIKE ?", [$base . '%']) + 1;
    return $base . str_pad((string)$n, 2, '0', STR_PAD_LEFT);
}
function taxes(float $sub): array { $tps = round($sub * 0.05, 2); $tvq = round($sub * 0.09975, 2); return [round($sub, 2), $tps, $tvq, round($sub + $tps + $tvq, 2)]; }
function user_name(int $id): string { $u = one('SELECT prenom, nom FROM users WHERE id=?', [$id]); return $u ? $u['prenom'] . ' ' . mb_substr($u['nom'], 0, 1) . '.' : ''; }

/* ---------- notifications ---------- */
function notify(array $userIds, string $ico, string $title, string $text, string $go = 'today'): void {
    foreach (array_unique($userIds) as $uid) q('INSERT INTO notifs(user_id,ico,title,text,go,t) VALUES(?,?,?,?,?,?)', [$uid, $ico, $title, mb_substr($text, 0, 300), $go, now_ms()]);
    require_once __DIR__ . '/push.php';
    push_users($userIds, ['title' => $title, 'text' => mb_substr($text, 0, 180), 'go' => $go]);
}
function admins(): array { return array_map('intval', array_column(all("SELECT id FROM users WHERE role='admin' AND actif=1"), 'id')); }

/* ---------- données de démonstration ---------- */
function seed(): void {
    $t = now_ms();
    $pin = fn($p) => password_hash($p, PASSWORD_DEFAULT);
    foreach ([['André', 'Bernard', 'admin', '0000', null], ['Jonathan', 'Boucher', 'tech', '1111', 'Camion 1'], ['Kevin', 'Lavoie', 'tech', '2222', 'Camion 2'], ['Samuel', 'Martin', 'tech', '3333', 'Camion 3']] as $u)
        q('INSERT INTO users(prenom,nom,role,pin_hash,camion,created) VALUES(?,?,?,?,?,?)', [$u[0], $u[1], $u[2], $pin($u[3]), $u[4], $t]);
    $CHECK = ['Filtres nettoyés', 'Serpentins nettoyés', 'Drain vérifié', 'Pression du réfrigérant vérifiée', 'Connexions électriques serrées', 'Essai chauffage et climatisation'];
    $P = '/assets/img/realisations/';
    $RAW = [
        ['ABE-0412', 'Résidence Tremblay', 'Saint-Léonard', 'rue Jean-Talon Est', '514 555-0121', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-4471-QC', 12000, 'R-410A', 'thermopompe-gree-mur-brique-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-930, 'Installation', 2, 'Installation sur support mural, ligne de 4,5 m isolée, test d’étanchéité à l’azote.'], [-560, 'Entretien', 3, 'Entretien annuel. Filtres très encrassés : rappel au client de les rincer chaque mois en saison.'], [-190, 'Entretien', 2, 'Entretien annuel complet, appareil en bon état.']], 14, ''],
        ['ABE-0413', 'Résidence Gagnon', 'Anjou', 'avenue de la Nantaise', '514 555-0164', 'Thermopompe centrale', 'Gree', 'Flexx 36 000', 'GF36-1180-QC', 36000, 'R-410A', 'thermopompe-centrale-gree-sous-sol.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-720, 'Installation', 4, 'Remplacement d’une fournaise au mazout par thermopompe centrale. Dossier LogisVert remis au client.'], [-345, 'Entretien', 3, 'Entretien annuel, remplacement du filtre 16×25×1.']], 9, 'Le client travaille de la maison : appeler 10 min avant.'],
        ['ABE-0414', 'Résidence Roy', 'Laval (Vimont)', 'boulevard des Laurentides', '450 555-0177', 'Thermopompe murale', 'Zephyr', 'Arctic 18 000', 'ZA18-9032-QC', 18000, 'R-32', '/qrcode/assets/img/zephyr-etiquette-qr-720.webp', 12, [['Compresseur', 10], ['Pièces', 7], ['Main-d’œuvre ABE', 2]],
            [[-340, 'Installation', 2, 'Unité extérieure sur base surélevée pour la neige.']], 6, ''],
        ['ABE-0415', 'Triplex Bouchard', 'Rosemont', 'rue Masson', '514 555-0109', 'Thermopompe multizone', 'Gree', 'Multi 3 zones 24 000', 'GM24-3307-QC', 24000, 'R-410A', 'trois-thermopompes-gree-mur-brique-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-1100, 'Installation', 4, 'Trois unités murales, une par logement.'], [-740, 'Entretien', 3, 'Entretien des trois unités.'], [-300, 'Entretien', 3, 'Entretien des trois unités. Logement 2 : télécommande remplacée.'], [-120, 'Réparation', 2, 'Sonde de température extérieure remplacée (code d’erreur F3). Pièce couverte par la garantie.']], 21, ''],
        ['ABE-0416', 'Dépanneur Côté', 'Saint-Léonard', 'boulevard Lacordaire', '514 555-0187', 'Unité de toiture', 'Comfortmaker', 'RTU 5 tonnes', 'CM60-7714-QC', 60000, 'R-410A', 'comfortmaker-installation-toiture.webp', 6, [['Compresseur', 10], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
            [[-600, 'Installation', 4, 'Installation à la grue, raccord au conduit existant.'], [-410, 'Entretien', 3, 'Entretien semestriel, courroie ajustée.'], [-230, 'Entretien', 3, 'Entretien semestriel.'], [-205, 'Réparation', 2, 'Contacteur remplacé après un appel de service.']], 33, 'Accès au toit par l’échelle arrière. Clé chez le gérant.'],
        ['ABE-0417', 'Résidence Lavoie', 'Montréal-Nord', 'rue Fleury Est', '514 555-0152', 'Thermopompe murale', 'LG', 'Art Cool 12 000', 'LG12-5520-QC', 12000, 'R-32', 'thermopompe-lg-mur-brique-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-300, 'Installation', 2, 'Installation et mise en service, démonstration de la télécommande au client.']], 4, ''],
        ['ABE-0418', 'Résidence Pelletier', 'Laval (Chomedey)', 'boulevard Cartier Ouest', '450 555-0131', 'Thermopompe murale', 'Gree', 'Sapphire 9 000', 'GS09-2251-QC', 9000, 'R-410A', 'thermopompe-gree-hiver-mur-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-820, 'Installation', 3, 'Installation sur mur de brique.'], [-470, 'Entretien', 2, 'Entretien annuel.']], 3, 'Sonner à la porte de côté. Chien calme dans la cour.'],
        ['ABE-0419', 'Résidence Morin', 'Rivière-des-Prairies', 'boulevard Perras', '514 555-0198', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-6610-QC', 12000, 'R-410A', 'thermopompe-gree-neige-sol-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-500, 'Installation', 4, 'Unité au sol sur support anti-neige.'], [-150, 'Entretien', 3, 'Entretien annuel. Le client a demandé un rappel par texto.']], 8, ''],
        ['ABE-0420', 'Immeuble Saint-Michel', 'Saint-Michel', 'rue Jarry Est', '514 555-0142', 'Thermopompes (6 unités)', 'Kinghome', 'Série K 12 000', 'KH12-8890-QC', 72000, 'R-410A', 'rangee-thermopompes-kinghome-immeuble-720.webp', 12, [['Compresseur', 7], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
            [[-640, 'Installation', 4, 'Six unités, une par logement. Contrat d’entretien avec le propriétaire.'], [-275, 'Entretien', 3, 'Entretien des six unités, logement 4 : drain débouché.']], 17, 'Concierge au 514 555-0143.'],
        ['ABE-0421', 'Résidence Fortin', 'Saint-Léonard', 'rue Valdombre', '514 555-0115', 'Thermopompe murale', 'Gree', 'Sapphire 12 000', 'GS12-7012-QC', 12000, 'R-410A', 'thermopompe-gree-support-toiture-720.webp', 12, [['Compresseur', 10], ['Pièces', 10], ['Main-d’œuvre ABE', 2]],
            [[-60, 'Installation', 2, 'Installation sur support de toiture. Subvention LogisVert : dossier envoyé.']], 2, ''],
        ['ABE-0422', 'Résidence Ouellet', 'Anjou', 'boulevard des Galeries-d’Anjou', '514 555-0126', 'Climatiseur mural', 'Gree', 'Lomo 9 000', 'GL09-1144-QC', 9000, 'R-32', 'climatiseur-gree-mural-salon.webp', 12, [['Compresseur', 7], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
            [[-760, 'Installation', 3, 'Climatiseur mural dans le salon.'], [-330, 'Entretien', 2, 'Entretien annuel.']], 5, ''],
        ['ABE-0423', 'Restaurant Chez Nadia', 'Villeray', 'rue Saint-Hubert', '514 555-0158', 'Unité de toiture', 'Gree', 'Commercial 48 000', 'GC48-2290-QC', 48000, 'R-410A', 'deux-thermopompes-gree-toit-commercial-720.webp', 6, [['Compresseur', 5], ['Pièces', 5], ['Main-d’œuvre ABE', 1]],
            [[-380, 'Installation', 4, 'Deux unités sur toit commercial.'], [-150, 'Entretien', 3, 'Entretien semestriel, serpentins très gras (cuisine) : fréquence de 6 mois recommandée.']], 12, 'Livraison par la ruelle. Demander Nadia.'],
    ];
    foreach ($RAW as $r) {
        q('INSERT INTO clients(nom,tel,rue,quartier,acces,created) VALUES(?,?,?,?,?,?)', [$r[1], $r[4], $r[3], $r[2], $r[16], $t]);
        $cid = (int)db()->lastInsertId();
        $photo = $r[11][0] === '/' ? $r[11] : $P . $r[11];
        $inst = today($r[14][0][0]);
        q('INSERT INTO units(id,client_id,type,marque,modele,serie,btu,refr,installed,freq,garanties,photo,scans,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$r[0], $cid, $r[5], $r[6], $r[7], $r[8], $r[9], $r[10], $inst, $r[12], jd(array_map(fn($g) => ['nom' => $g[0], 'ans' => $g[1]], $r[13])), $photo, $r[15], $t]);
        q('INSERT INTO labels(id,created) VALUES(?,?)', [$r[0], $t]);
        $n = 0;
        foreach ($r[14] as $h) {
            $n++; $d = today($h[0]);
            q('INSERT INTO reports(no,unit_id,client_id,tech_id,date,start,fin,dur,type,checks,mes,parts,note,reco,avant,apres,note5,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
                ['INT-' . str_replace('-', '', substr($d, 2)) . '-' . $r[0] . '-' . $n, $r[0], $cid, $h[2], $d, '09:00', '10:00', 60, $h[1], jd($h[1] === 'Entretien' ? $CHECK : []), '{}', '{}', $h[3], 'Aucune', '[]', '[]', $h[1] === 'Installation' ? null : 5, $t]);
        }
    }
    for ($i = 1; $i <= 12; $i++) q('INSERT INTO labels(id,created) VALUES(?,?)', ['ABE-06' . str_pad((string)$i, 2, '0', STR_PAD_LEFT), $t]);
    foreach ([['Thermopompe murale 12 000 BTU, installée', 3950, 'travail', null, 0], ['Thermopompe murale 18 000 BTU, installée', 4650, 'travail', null, 0], ['Thermopompe centrale 36 000 BTU, installée', 9800, 'travail', null, 0],
        ['Entretien annuel', 189, 'travail', null, 0], ['Appel de service (première heure)', 145, 'travail', null, 0], ['Main-d’œuvre (heure)', 115, 'travail', null, 0], ['Contrat d’entretien annuel', 175, 'travail', null, 0], ['Nettoyage en profondeur', 189, 'travail', null, 0],
        ['Filtre 16×25×1', 18, 'piece', 'unité', 3], ['Condensateur de démarrage', 95, 'piece', 'unité', 2], ['Contacteur', 85, 'piece', 'unité', 2], ['Sonde de température', 65, 'piece', 'unité', 1], ['Télécommande', 75, 'piece', 'unité', 1],
        ['Réfrigérant R-410A', 45, 'piece', 'lb', 5], ['Réfrigérant R-32', 40, 'piece', 'lb', 5], ['Pompe de condensat', 165, 'piece', 'unité', 1], ['Tuyau de drain', 3, 'piece', 'pi', 15]] as $c)
        q('INSERT INTO catalog(nom,prix,sorte,unite,minimum) VALUES(?,?,?,?,?)', $c);
    $parts = all("SELECT id, nom, minimum FROM catalog WHERE sorte='piece'");
    foreach ([2, 3, 4] as $tid) foreach ($parts as $p) q('INSERT INTO stock(tech_id,part_id,qty) VALUES(?,?,?)', [$tid, $p['id'], $p['nom'] === 'Filtre 16×25×1' && $tid === 2 ? 2 : ($p['minimum'] * 2 + 1)]);
    q('INSERT INTO requests(unit_id,symptoms,message,nom,tel,date,statut,created) VALUES(?,?,?,?,?,?,?,?)', ['ABE-0420', jd(['Ne chauffe plus assez']), 'Logement 3, la locataire dit que l’air sort tiède depuis hier soir.', 'Gestion Saint-Michel', '514 555-0142', today(-2), 'nouvelle', $t]);
    setting('demo', '1');
    demo_day(true);
}

/* Journée de démonstration : si aucun rendez-vous n'existe aujourd'hui, on en prépare une. */
function demo_day(bool $force = false): void {
    if (setting('demo') !== '1') return;
    if (!$force && setting('demo_day') === today()) return;
    if ((int)val('SELECT COUNT(*) FROM jobs WHERE date=?', [today()]) > 0) { setting('demo_day', today()); return; }
    $cid = fn($u) => (int)val('SELECT client_id FROM units WHERE id=?', [$u]);
    $t = now_ms();
    $plan = [[0, '08:30', 2, 'ABE-0418', 'Entretien', 'Entretien annuel en retard, le client a été relancé.'], [0, '10:30', 2, 'ABE-0416', 'Réparation', 'Cliquetis au démarrage (demande reçue par QR).'], [0, '13:30', 2, 'ABE-0413', 'Entretien', 'Entretien annuel, filtre 16×25×1 à prévoir.'],
        [0, '09:00', 3, 'ABE-0423', 'Entretien', 'Entretien semestriel.'], [0, '13:00', 3, 'ABE-0422', 'Entretien', ''], [0, '08:30', 4, 'ABE-0415', 'Entretien', 'Entretien des trois unités.'], [0, '14:00', 4, 'ABE-0420', 'Réparation', 'Logement 3 : air tiède.'],
        [1, '08:00', 2, 'ABE-0412', 'Entretien', ''], [1, '10:30', 2, 'ABE-0422', 'Entretien', ''], [1, '14:00', 2, 'ABE-0414', 'Entretien', ''], [2, '09:00', 2, 'ABE-0420', 'Réparation', ''], [2, '13:00', 2, 'ABE-0423', 'Entretien', ''], [3, '08:30', 2, 'ABE-0415', 'Entretien', ''], [3, '11:00', 2, 'ABE-0419', 'Inspection', ''], [4, '09:30', 2, 'ABE-0421', 'Inspection', '']];
    foreach ($plan as $p) q('INSERT INTO jobs(date,heure,tech_id,client_id,unit_id,type,note,statut,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)', [today($p[0]), $p[1], $p[2], $cid($p[3]), $p[3], $p[4], $p[5], 'todo', $t, $t]);
    // installation sur étiquette vierge pour Jonathan
    $blank = val("SELECT l.id FROM labels l LEFT JOIN units u ON u.id=l.id WHERE u.id IS NULL ORDER BY l.id LIMIT 1");
    if ($blank) {
        q('INSERT INTO clients(nom,tel,rue,quartier,acces,created) VALUES(?,?,?,?,?,?)', ['Résidence Nguyen', '514 555-0119', 'rue Bélanger', 'Anjou', 'Stationnement dans l’entrée. Unité extérieure côté cour.', $t]);
        q('INSERT INTO jobs(date,heure,tech_id,client_id,unit_id,type,note,statut,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?)', [today(), '15:30', 2, (int)db()->lastInsertId(), $blank, 'Installation', 'Thermopompe murale 12 000 BTU. Coller et activer l’étiquette ' . $blank . '.', 'todo', $t, $t]);
    }
    $j = 2;
    q('INSERT INTO messages(tech_id,sender,who,text,t,read_tech,read_office) VALUES(?,?,?,?,?,?,?)', [$j, 'bureau', 'André', 'Bon matin. Le dépanneur de 10 h 30 préfère qu’on appelle avant d’arriver.', $t - 3 * 3600e3, 1, 1]);
    q('INSERT INTO messages(tech_id,sender,who,text,t,read_tech,read_office) VALUES(?,?,?,?,?,?,?)', [3, 'tech', 'Kevin L.', 'Chez Nadia, serpentins très gras. Je recommande l’entretien aux 6 mois.', $t - 70 * 60e3, 1, 0]);
    q('INSERT INTO notifs(user_id,ico,title,text,go,t) VALUES(?,?,?,?,?,?)', [$j, 'cal', 'Journée prête', 'Vos rendez-vous d’aujourd’hui sont dans Journée.', 'today', $t]);
    setting('demo_day', today());
}
