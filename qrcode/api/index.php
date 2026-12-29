<?php
/**
 * ABE Technicien · API JSON
 * Appel : /qrcode/api/?a=<action>  (GET pour lire, POST JSON pour écrire)
 * Jeton de session dans l'en-tête X-ABE-Token.
 * TagVolt Agency, 2026.
 */
declare(strict_types=1);
require __DIR__ . '/lib.php';

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
$a = preg_replace('/[^a-z_]/', '', $_GET['a'] ?? '');
if ($a !== 'photo') { header('Content-Type: application/json; charset=utf-8'); header('Cache-Control: no-store'); }
$IN = [];
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') { $IN = json_decode((string)file_get_contents('php://input'), true) ?: []; }
$P = fn(string $k, int $max = 500) => clean($IN[$k] ?? ($_GET[$k] ?? ''), $max);
$I = fn(string $k) => (int)($IN[$k] ?? ($_GET[$k] ?? 0));

try {
    db();
    demo_day();
    backup_daily();
    switch ($a) {

    /* ================= public ================= */
    case 'users':
        out(['ok' => true, 'users' => array_map(fn($u) => ['id' => (int)$u['id'], 'prenom' => $u['prenom'], 'nom' => $u['nom'], 'role' => $u['role'], 'camion' => $u['camion']],
            all('SELECT id, prenom, nom, role, camion FROM users WHERE actif=1 ORDER BY role DESC, prenom')), 'demo' => setting('demo') === '1']);

    case 'login':
        $u = one('SELECT * FROM users WHERE id=? AND actif=1', [$I('user_id')]);
        if (!$u) fail('Profil introuvable.');
        if ((int)$u['lock_until'] > time()) fail('Trop d’essais. Réessayez dans ' . ((int)$u['lock_until'] - time()) . ' s.', 429);
        if (!password_verify($P('pin', 12), $u['pin_hash'])) {
            $f = (int)$u['fails'] + 1;
            if ($f >= 5) { q('UPDATE users SET fails=0, lock_until=? WHERE id=?', [time() + 30, $u['id']]); audit((int)$u['id'], 'connexion bloquée'); fail('Trop d’essais. Application bloquée 30 secondes.', 429); }
            q('UPDATE users SET fails=? WHERE id=?', [$f, $u['id']]);
            fail('NIP incorrect · ' . (5 - $f) . ' essai' . (5 - $f > 1 ? 's' : '') . ' restant' . (5 - $f > 1 ? 's' : ''), 401);
        }
        if ($P('role', 10) === 'admin' && $u['role'] !== 'admin') fail('Ce profil n’a pas accès au bureau.', 403);
        q('UPDATE users SET fails=0, lock_until=0 WHERE id=?', [$u['id']]);
        $tok = bin2hex(random_bytes(32));
        q('INSERT INTO tokens(token,user_id,expires) VALUES(?,?,?)', [hash('sha256', $tok), $u['id'], time() + 30 * 86400]);
        q('DELETE FROM tokens WHERE expires<?', [time()]);
        audit((int)$u['id'], 'connexion');
        out(['ok' => true, 'token' => $tok, 'user' => ['id' => (int)$u['id'], 'prenom' => $u['prenom'], 'nom' => $u['nom'], 'role' => $u['role'], 'camion' => $u['camion']]]);

    case 'carnet':
        $id = strtoupper($P('id', 12));
        $u = one('SELECT * FROM units WHERE id=?', [$id]);
        if (!$u) { if (one('SELECT id FROM labels WHERE id=?', [$id])) out(['ok' => true, 'blank' => true, 'id' => $id, 'demo' => setting('demo') === '1']); fail('Étiquette introuvable.', 404); }
        if (($_GET['scan'] ?? '') === '1') q('UPDATE units SET scans=scans+1 WHERE id=?', [$id]);
        out(['ok' => true, 'unit' => unit_full($u, true), 'demo' => setting('demo') === '1', 'entreprise' => entreprise()]);

    case 'entreprise':
        out(['ok' => true, 'entreprise' => entreprise(), 'demo' => setting('demo') === '1']);

    case 'demande':
        if (!empty($IN['site_web'])) out(['ok' => true, 'id' => 0]);
        if (!ratelimit('dem' . ip_key(), 5, 600)) fail('Trop de demandes en peu de temps. Appelez ABE au 438 938-8530.', 429);
        $unit = strtoupper($P('unit', 12)); $nom = $P('nom', 80); $tel = $P('tel', 30);
        $sy = array_slice(array_map(fn($s) => clean($s, 60), is_array($IN['symptoms'] ?? null) ? $IN['symptoms'] : []), 0, 8);
        if (!$nom || !$tel || !$sy || !one('SELECT id FROM units WHERE id=?', [$unit])) fail('Indiquez votre nom, votre téléphone et au moins un symptôme.', 422);
        q('INSERT INTO requests(unit_id,symptoms,message,nom,tel,date,created) VALUES(?,?,?,?,?,?,?)', [$unit, jd($sy), $P('message', 600), $nom, $tel, today(), now_ms()]);
        $rid = (int)db()->lastInsertId();
        notify(admins(), 'inbox', 'Demande reçue par QR · ' . $unit, $nom . ' : ' . implode(', ', $sy), 'demandes');
        out(['ok' => true, 'id' => $rid, 'no' => 'R-' . (1000 + $rid)]);

    case 'photo':
        $id = $_GET['id'] ?? '';
        if (!preg_match('/^[a-f0-9]{24}[jp]$/', $id) || !is_file($f = priv_dir() . '/media/' . $id)) { http_response_code(404); exit; }
        header('Content-Type: ' . (substr($id, -1) === 'p' ? 'image/png' : 'image/jpeg'));
        header('Cache-Control: private, max-age=31536000, immutable');
        readfile($f); exit;

    case 'fichier':
        $id = $_GET['id'] ?? '';
        if (!preg_match('/^[a-f0-9]{24}[a-z0-9]$/', $id) || !is_file($f = priv_dir() . '/media/' . $id)) { http_response_code(404); exit; }
        $m = one('SELECT ftype, fname FROM messages WHERE file=? LIMIT 1', [$id]);
        if (!$m) { http_response_code(404); exit; }
        $size = filesize($f); $start = 0; $end = $size - 1;
        header('Content-Type: ' . $m['ftype']);
        header('X-Content-Type-Options: nosniff');
        header('Accept-Ranges: bytes');
        header('Cache-Control: private, max-age=31536000, immutable');
        $inline = preg_match('#^(image|audio|video)/|^application/pdf$#', $m['ftype']);
        header('Content-Disposition: ' . ($inline ? 'inline' : 'attachment') . "; filename*=UTF-8''" . rawurlencode($m['fname'] ?: 'fichier'));
        if (preg_match('/bytes=(\d*)-(\d*)/', $_SERVER['HTTP_RANGE'] ?? '', $r)) {
            if ($r[1] !== '') { $start = (int)$r[1]; if ($r[2] !== '') $end = min($end, (int)$r[2]); } elseif ($r[2] !== '') { $start = max(0, $size - (int)$r[2]); }
            if ($start > $end) { http_response_code(416); header("Content-Range: bytes */$size"); exit; }
            http_response_code(206); header("Content-Range: bytes $start-$end/$size");
        }
        header('Content-Length: ' . ($end - $start + 1));
        $fh = fopen($f, 'rb'); fseek($fh, $start); $left = $end - $start + 1;
        while ($left > 0 && !feof($fh)) { $chunk = fread($fh, min(65536, $left)); echo $chunk; $left -= strlen($chunk); }
        fclose($fh); exit;

    case 'doc':
        $t = $P('t', 40); if (!preg_match('/^[a-f0-9]{32}$/', $t)) fail('Lien invalide.', 404);
        if ($x = one('SELECT * FROM invoices WHERE token=?', [$t])) out(['ok' => true, 'kind' => 'facture', 'doc' => invoice_out($x), 'entreprise' => entreprise()]);
        if ($x = one('SELECT * FROM quotes WHERE token=?', [$t])) { $o = quote_out($x); $o['client'] = $x['client_id'] ? one('SELECT nom, quartier, rue, tel, courriel FROM clients WHERE id=?', [$x['client_id']]) : null; out(['ok' => true, 'kind' => 'soumission', 'doc' => $o, 'entreprise' => entreprise()]); }
        fail('Ce document n’existe plus. Appelez ABE au 438 938-8530.', 404);

    case 'doc_signer':
        $t = $P('t', 40);
        $x = preg_match('/^[a-f0-9]{32}$/', $t) ? one('SELECT * FROM quotes WHERE token=?', [$t]) : null;
        if (!$x) fail('Soumission introuvable.', 404);
        if ($x['sig']) out(['ok' => true, 'doc' => quote_out($x)]);
        if (!ratelimit('sig' . ip_key(), 10, 600)) fail('Trop d’essais. Réessayez plus tard.', 429);
        $sig = !empty($IN['sig']) && is_string($IN['sig']) ? save_photo($IN['sig']) : null;
        $nom = $P('nom', 80);
        if (!$sig || !$nom) fail('Écrivez votre nom et signez dans le cadre.');
        q("UPDATE quotes SET sig=?, statut='acceptée', signed_at=?, signed_by=? WHERE id=?", [$sig, now_ms(), $nom, $x['id']]);
        $site = (string)val('SELECT nom FROM clients WHERE id=?', [$x['client_id']]);
        notify(array_merge(admins(), $x['tech_id'] ? [(int)$x['tech_id']] : []), 'tag', 'Soumission acceptée en ligne · ' . $site, $x['no'] . ' signée par ' . $nom . ' · ' . number_format((float)$x['total'], 2, ',', ' ') . ' $', 'soumissions');
        out(['ok' => true, 'doc' => quote_out(one('SELECT * FROM quotes WHERE id=?', [$x['id']]))]);

    case 'vapid':
        require_once __DIR__ . '/push.php';
        out(['ok' => true, 'key' => vapid_keys()[1]]);

    case 'push_dernier':
        $s = one('SELECT user_id FROM push_subs WHERE endpoint=?', [clean($IN['endpoint'] ?? '', 1000)]);
        if (!$s) out(['ok' => true, 'n' => null]);
        $n = one('SELECT title, text, go FROM notifs WHERE user_id=? AND lu=0 ORDER BY id DESC LIMIT 1', [$s['user_id']]);
        out(['ok' => true, 'n' => $n, 'count' => (int)val('SELECT COUNT(*) FROM notifs WHERE user_id=? AND lu=0', [$s['user_id']])]);

    /* ================= technicien (et bureau) ================= */
    case 'logout':
        $tok = $_SERVER['HTTP_X_ABE_TOKEN'] ?? '';
        q('DELETE FROM tokens WHERE token=?', [hash('sha256', $tok)]);
        out(['ok' => true]);

    case 'etat':
        $me = auth();
        $uid = (int)$me['id'];
        $jobs = all('SELECT j.*, c.nom AS site, c.quartier, c.rue, c.tel, c.acces FROM jobs j LEFT JOIN clients c ON c.id=j.client_id WHERE j.tech_id=? AND j.date BETWEEN ? AND ? ORDER BY j.date, j.heure', [$uid, today(), today(6)]);
        $jobs = array_map(function ($j) {
            $u = $j['unit_id'] ? one('SELECT * FROM units WHERE id=?', [$j['unit_id']]) : null;
            $uf = $u ? unit_full($u) : null;
            return ['id' => (int)$j['id'], 'date' => $j['date'], 'heure' => $j['heure'], 'type' => $j['type'], 'note' => $j['note'], 'statut' => $j['statut'], 'unit' => $j['unit_id'], 'blank' => !$u,
                'site' => $j['site'], 'quartier' => $j['quartier'], 'rue' => $j['rue'], 'tel' => $j['tel'], 'acces' => $j['acces'],
                'u' => $uf ? ['type' => $uf['type'], 'marque' => $uf['marque'], 'photo' => $uf['photo'], 'status' => $uf['status'], 'statusLabel' => $uf['statusLabel']] : null];
        }, $jobs);
        $units = array_map(function ($u) { $f = unit_full($u); unset($f['hist'], $f['client']); return $f; }, all('SELECT * FROM units ORDER BY id'));
        $msgs = array_map('message_out', all('SELECT * FROM messages WHERE tech_id=? AND hid_tech=0 ORDER BY id DESC LIMIT 100', [$uid]));
        $inv = array_map(fn($x) => invoice_out($x), all('SELECT * FROM invoices WHERE tech_id=? AND created>? ORDER BY id DESC LIMIT 30', [$uid, now_ms() - 60 * 86400e3]));
        $notifs = all('SELECT id, ico, title, text, go, t, lu FROM notifs WHERE user_id=? ORDER BY id DESC LIMIT 30', [$uid]);
        $stock = all("SELECT c.id, c.nom, c.unite, c.minimum, c.prix, COALESCE(s.qty,0) AS qty FROM catalog c LEFT JOIN stock s ON s.part_id=c.id AND s.tech_id=? WHERE c.sorte='piece' AND c.actif=1 ORDER BY c.id", [$uid]);
        $cat = all("SELECT id, nom, prix FROM catalog WHERE sorte='travail' AND actif=1 ORDER BY id");
        $quotes = array_map(fn($x) => quote_out($x), all('SELECT * FROM quotes WHERE tech_id=? ORDER BY id DESC LIMIT 20', [$uid]));
        $reports = array_map(fn($r) => report_out($r), all('SELECT * FROM reports WHERE tech_id=? AND created>? ORDER BY id DESC LIMIT 30', [$uid, now_ms() - 60 * 86400e3]));
        $ck = one('SELECT in_t, out_t FROM clock WHERE user_id=? AND date=?', [$uid, today()]);
        $week = []; for ($k = 4; $k >= 0; $k--) { $d = today(-$k); $c = one('SELECT in_t, out_t FROM clock WHERE user_id=? AND date=?', [$uid, $d]); $week[] = [$d, $c && $c['in_t'] ? (int)round((($c['out_t'] ?: ($d === today() ? now_ms() : $c['in_t'])) - $c['in_t']) / 60000) : ($d === today() ? 0 : [0, 432, 455, 418, 470][$k] ?? 0)]; }
        $blanks = array_column(all('SELECT l.id FROM labels l LEFT JOIN units u ON u.id=l.id WHERE u.id IS NULL ORDER BY l.id LIMIT 4'), 'id');
        out(['ok' => true, 'me' => ['id' => $uid, 'prenom' => $me['prenom'], 'nom' => $me['nom'], 'role' => $me['role'], 'camion' => $me['camion']], 'today' => today(),
            'jobs' => $jobs, 'units' => $units, 'msgs' => array_reverse($msgs), 'invoices' => $inv, 'rev' => (int)setting('rev'), 'entreprise' => entreprise(), 'notifs' => $notifs, 'stock' => $stock, 'catalog' => $cat, 'quotes' => $quotes, 'reports' => $reports,
            'clock' => $ck, 'week' => $week, 'blanks' => $blanks, 'demo' => setting('demo') === '1', 'checklist' => CHECKLIST]);

    case 'mes_rdv':
        $me = auth();
        $from = preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('from', 10)) ? $P('from', 10) : today();
        $to = preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('to', 10)) ? $P('to', 10) : today(30);
        if (strtotime($to) - strtotime($from) > 62 * 86400) $to = date('Y-m-d', strtotime($from) + 62 * 86400);
        $tech = ($me['role'] === 'admin' && $I('tech')) ? $I('tech') : (int)$me['id'];
        $rows = all('SELECT j.*, c.nom AS site, c.quartier, c.rue, c.tel, c.acces FROM jobs j LEFT JOIN clients c ON c.id=j.client_id WHERE j.tech_id=? AND j.date BETWEEN ? AND ? ORDER BY j.date, j.heure', [$tech, $from, $to]);
        out(['ok' => true, 'from' => $from, 'to' => $to, 'jobs' => array_map(function ($j) {
            $u = $j['unit_id'] ? one('SELECT type, marque FROM units WHERE id=?', [$j['unit_id']]) : null;
            return ['id' => (int)$j['id'], 'date' => $j['date'], 'heure' => $j['heure'], 'type' => $j['type'], 'note' => $j['note'], 'statut' => $j['statut'], 'unit' => $j['unit_id'], 'blank' => !$u,
                'site' => $j['site'], 'quartier' => $j['quartier'], 'rue' => $j['rue'], 'tel' => $j['tel'], 'acces' => $j['acces'], 'u' => $u ? ['type' => $u['type'], 'marque' => $u['marque'], 'photo' => null] : null];
        }, $rows)]);

    case 'appareil':
        auth();
        $id = strtoupper($P('id', 12));
        $u = one('SELECT * FROM units WHERE id=?', [$id]);
        if (!$u) { if (one('SELECT id FROM labels WHERE id=?', [$id])) out(['ok' => true, 'blank' => true, 'id' => $id]); fail('Étiquette introuvable.', 404); }
        out(['ok' => true, 'unit' => unit_full($u)]);

    case 'job_statut':
        $me = auth();
        $j = one('SELECT * FROM jobs WHERE id=?', [$I('job_id')]);
        if (!$j || ((int)$j['tech_id'] !== (int)$me['id'] && $me['role'] !== 'admin')) fail('Rendez-vous introuvable.', 404);
        $st = $P('statut', 10); if (!in_array($st, ['todo', 'route', 'site'], true)) fail('Statut invalide.');
        q('UPDATE jobs SET statut=?, updated=? WHERE id=?', [$st, now_ms(), $j['id']]);
        $texto = null;
        if ($st === 'route') {
            require_once __DIR__ . '/comms.php';
            $c = $j['client_id'] ? one('SELECT nom, tel FROM clients WHERE id=?', [$j['client_id']]) : null;
            if ($c && $c['tel']) $texto = sms_send($c['tel'], msg_fill(setting('co_msg_route') ?: CO_DEFAULTS['co_msg_route'], ['entreprise' => setting('co_nom'), 'tech' => $me['prenom'], 'tel' => setting('co_tel'), 'client' => $c['nom']]), 'job ' . $j['id'])['statut'];
            else $texto = 'sans numéro';
            audit((int)$me['id'], 'texto « en route »', 'job ' . $j['id'] . ' · ' . $texto);
        }
        if (!val('SELECT in_t FROM clock WHERE user_id=? AND date=?', [$me['id'], today()])) q('INSERT INTO clock(user_id,date,in_t) VALUES(?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET in_t=excluded.in_t', [$me['id'], today(), now_ms()]);
        out(['ok' => true, 'texto' => $texto]);

    case 'pointage':
        $me = auth();
        if ($P('action', 4) === 'in') q('INSERT INTO clock(user_id,date,in_t) VALUES(?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET in_t=COALESCE(clock.in_t, excluded.in_t)', [$me['id'], today(), now_ms()]);
        else q('UPDATE clock SET out_t=? WHERE user_id=? AND date=?', [now_ms(), $me['id'], today()]);
        audit((int)$me['id'], 'pointage ' . $P('action', 4));
        out(['ok' => true, 'clock' => one('SELECT in_t, out_t FROM clock WHERE user_id=? AND date=?', [$me['id'], today()])]);

    case 'rapport':
        $me = auth();
        $uid = (int)$me['id'];
        $cid = (string)($IN['cid'] ?? '');
        if ($cid && ($dup = one("SELECT * FROM reports WHERE no IN (SELECT v FROM settings WHERE k=?)", ['cid_' . $cid]))) out(['ok' => true, 'report' => report_out($dup), 'dup' => true]);
        $unit = strtoupper($P('unit', 12));
        $job = $I('job_id') ? one('SELECT * FROM jobs WHERE id=?', [$I('job_id')]) : null;
        $type = $P('type', 20); if (!in_array($type, ['Entretien', 'Réparation', 'Inspection', 'Installation'], true)) $type = 'Entretien';
        db()->beginTransaction();
        $u = one('SELECT * FROM units WHERE id=?', [$unit]);
        if (!$u) {
            if (!one('SELECT id FROM labels WHERE id=?', [$unit])) { db()->rollBack(); fail('Étiquette inconnue.'); }
            $cl = is_array($IN['client'] ?? null) ? $IN['client'] : []; $eq = is_array($IN['eq'] ?? null) ? $IN['eq'] : []; $gar = is_array($IN['gar'] ?? null) ? $IN['gar'] : [];
            $clientId = $job && $job['client_id'] ? (int)$job['client_id'] : 0;
            if ($clientId) q('UPDATE clients SET nom=?, tel=?, rue=?, quartier=?, consent_sms=? WHERE id=?', [clean($cl['site'] ?? '', 80) ?: 'Client', clean($cl['tel'] ?? '', 30), clean($cl['rue'] ?? '', 120), clean($cl['quartier'] ?? '', 60), !empty($cl['consent']) ? 1 : 0, $clientId]);
            else { q('INSERT INTO clients(nom,tel,rue,quartier,consent_sms,created) VALUES(?,?,?,?,?,?)', [clean($cl['site'] ?? '', 80) ?: 'Client', clean($cl['tel'] ?? '', 30), clean($cl['rue'] ?? '', 120), clean($cl['quartier'] ?? '', 60), !empty($cl['consent']) ? 1 : 0, now_ms()]); $clientId = (int)db()->lastInsertId(); }
            q('INSERT INTO units(id,client_id,type,marque,modele,serie,btu,refr,installed,freq,garanties,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',
                [$unit, $clientId, clean($eq['type'] ?? 'Thermopompe murale', 60), clean($eq['marque'] ?? '', 40), clean($eq['modele'] ?? '', 60), clean($eq['serie'] ?? '', 60), (int)($eq['btu'] ?? 0), clean($eq['refr'] ?? '', 20), today(),
                    in_array((int)($gar['freq'] ?? 12), [6, 12, 24], true) ? (int)$gar['freq'] : 12, jd([['nom' => 'Compresseur', 'ans' => max(0, min(15, (int)($gar['g1'] ?? 10)))], ['nom' => 'Pièces', 'ans' => max(0, min(15, (int)($gar['g2'] ?? 10)))], ['nom' => 'Main-d’œuvre ABE', 'ans' => max(0, min(10, (int)($gar['g3'] ?? 2)))]]), now_ms()]);
            $u = one('SELECT * FROM units WHERE id=?', [$unit]);
            $type = 'Installation';
        }
        $ph = function ($arr) { $o = []; foreach (array_slice(is_array($arr) ? $arr : [], 0, 8) as $p) { if (!is_string($p)) continue; if ($p !== '' && $p[0] === '/' && preg_match('#^/assets/img/[a-z0-9/_\-.]+$#i', $p)) $o[] = $p; elseif (preg_match('/^[a-f0-9]{24}[jp]$/', $p)) $o[] = $p; elseif (($id = save_photo($p))) $o[] = $id; } return $o; };
        $avant = $ph($IN['avant'] ?? []); $apres = $ph($IN['apres'] ?? []);
        if (!$u['photo'] && ($avant || $apres)) q('UPDATE units SET photo=? WHERE id=?', [($avant ?: $apres)[0], $unit]);
        $sig = !empty($IN['sig']) && is_string($IN['sig']) ? save_photo($IN['sig']) : null;
        $parts = []; foreach ((is_array($IN['parts'] ?? null) ? $IN['parts'] : []) as $pid => $qty) { $pid = (int)$pid; $qty = (float)$qty; if ($pid > 0 && $qty > 0 && $qty < 1000) $parts[$pid] = $qty; }
        $checks = array_slice(array_map(fn($c) => clean($c, 80), is_array($IN['checks'] ?? null) ? $IN['checks'] : []), 0, 20);
        $mes = []; foreach (['hp', 'bp', 'tr', 'ts', 'amp', 'v'] as $k) if (isset($IN['mes'][$k]) && is_numeric(str_replace(',', '.', (string)$IN['mes'][$k]))) $mes[$k] = (float)str_replace(',', '.', (string)$IN['mes'][$k]);
        $no = next_no('reports', 'INT-');
        q('INSERT INTO reports(no,job_id,unit_id,client_id,tech_id,date,start,fin,dur,type,checks,mes,parts,note,interne,reco,sig,note5,avant,apres,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
            [$no, $job['id'] ?? null, $unit, $u['client_id'], $uid, today(), date('H:i', time() - 60 * max(1, min(720, $I('dur')))), date('H:i'), max(1, min(720, $I('dur'))), $type, jd($checks), jd($mes), jd($parts), $P('note', 2000), $P('interne', 1000), $P('reco', 80) ?: 'Aucune', $sig, max(0, min(5, $I('note5'))) ?: null, jd($avant), jd($apres), now_ms()]);
        $rid = (int)db()->lastInsertId();
        if ($cid) setting('cid_' . $cid, $no);
        foreach ($parts as $pid => $qty) q('INSERT INTO stock(tech_id,part_id,qty) VALUES(?,?,0) ON CONFLICT(tech_id,part_id) DO NOTHING', [$uid, $pid]) && q('UPDATE stock SET qty=MAX(0, qty-?) WHERE tech_id=? AND part_id=?', [$qty, $uid, $pid]);
        if ($job) q("UPDATE jobs SET statut='done', updated=? WHERE id=?", [now_ms(), $job['id']]);
        db()->commit();
        $site = (string)val('SELECT nom FROM clients WHERE id=?', [$u['client_id']]);
        audit($uid, 'rapport ' . $no, $unit);
        $low = all("SELECT c.nom, s.qty FROM stock s JOIN catalog c ON c.id=s.part_id WHERE s.tech_id=? AND s.qty < c.minimum AND c.id IN (" . (implode(',', array_keys($parts)) ?: '0') . ")", [$uid]);
        foreach ($low as $l) notify([$uid], 'box', 'Stock bas dans le camion', $l['nom'] . ' : il en reste ' . (float)$l['qty'] . '.', 'stock');
        notify(admins(), 'doc', 'Rapport reçu · ' . $site, user_name($uid) . ' · ' . $type . ' · ' . $no . ($I('note5') ? ' · ' . $I('note5') . ' ★' : ''), 'rapports');
        out(['ok' => true, 'report' => report_out(one('SELECT * FROM reports WHERE id=?', [$rid]))]);

    case 'rapport_get':
        $me = auth();
        $r = one('SELECT * FROM reports WHERE id=?', [$I('id')]);
        if (!$r || ($me['role'] !== 'admin' && (int)$r['tech_id'] !== (int)$me['id'])) fail('Rapport introuvable.', 404);
        out(['ok' => true, 'report' => report_out($r)]);

    case 'message':
        $me = auth();
        $m = msg_insert((int)$me['id'], 'tech', user_name((int)$me['id']), $IN);
        if (empty($IN['_dup'])) notify(admins(), 'inbox', 'Message de ' . $me['prenom'], msg_preview($m), 'messages');
        out(['ok' => true, 'msg' => message_out($m)]);

    case 'ping':
        $me = auth();
        $admin = $me['role'] === 'admin';
        $res = ['ok' => true, 'rev' => (int)setting('rev')];
        $tech = $admin ? $I('tech') : (int)$me['id'];
        $lim = now_ms() - 5000;
        if ($admin) $res['typing_ids'] = array_map('intval', array_column(all("SELECT tech_id FROM typing WHERE side='tech' AND t>?", [$lim]), 'tech_id'));
        else $res['typing'] = (int)val("SELECT t FROM typing WHERE tech_id=? AND side='bureau'", [$tech]) > $lim;
        if ($tech && isset($_GET['since'])) {
            if ($I('open')) q($admin ? "UPDATE messages SET read_office=1 WHERE tech_id=? AND sender='tech' AND read_office=0" : "UPDATE messages SET read_tech=1 WHERE tech_id=? AND sender='bureau' AND read_tech=0", [$tech]);
            $hid = $admin ? 'hid_office' : 'hid_tech';
            $res['msgs'] = array_map('message_out', all("SELECT * FROM messages WHERE tech_id=? AND id>? AND $hid=0 ORDER BY id LIMIT 100", [$tech, (int)$_GET['since']]));
            // messages supprimés ou masqués depuis le dernier passage
            $ds = (int)($_GET['ds'] ?? 0);
            $res['mods'] = array_map(function ($m) use ($hid) { return $m[$hid] ? ['id' => (int)$m['id'], 'hide' => 1] : message_out($m); }, all('SELECT * FROM messages WHERE tech_id=? AND mod_t>? ORDER BY mod_t LIMIT 200', [$tech, $ds]));
            $res['mod_t'] = max($ds, (int)val('SELECT MAX(mod_t) FROM messages WHERE tech_id=?', [$tech]));
            $res['read_upto'] = (int)val($admin ? "SELECT MAX(id) FROM messages WHERE tech_id=? AND sender='bureau' AND read_tech=1" : "SELECT MAX(id) FROM messages WHERE tech_id=? AND sender='tech' AND read_office=1", [$tech]);
            $res['typing'] = (int)val('SELECT t FROM typing WHERE tech_id=? AND side=?', [$tech, $admin ? 'tech' : 'bureau']) > now_ms() - 5000;
            if ($I('open')) $res['rev'] = (int)setting('rev');
        }
        out($res);

    case 'chat':
    case 'thread':
        $me = auth();
        $admin = $me['role'] === 'admin';
        $tech = $admin ? ($I('tech') ?: $I('tech_id')) : (int)$me['id'];
        q($admin ? "UPDATE messages SET read_office=1 WHERE tech_id=? AND sender='tech' AND read_office=0" : "UPDATE messages SET read_tech=1 WHERE tech_id=? AND sender='bureau' AND read_tech=0", [$tech]);
        $hid = $admin ? 'hid_office' : 'hid_tech';
        $msgs = array_reverse(array_map('message_out', all("SELECT * FROM messages WHERE tech_id=? AND $hid=0 ORDER BY id DESC LIMIT 150", [$tech])));
        out(['ok' => true, 'msgs' => $msgs, 'mod_t' => (int)val('SELECT MAX(mod_t) FROM messages WHERE tech_id=?', [$tech]), 'read_upto' => (int)val($admin ? "SELECT MAX(id) FROM messages WHERE tech_id=? AND sender='bureau' AND read_tech=1" : "SELECT MAX(id) FROM messages WHERE tech_id=? AND sender='tech' AND read_office=1", [$tech]), 'rev' => (int)setting('rev')]);

    case 'msg_suppr':
        $me = auth();
        $admin = $me['role'] === 'admin';
        $m = one('SELECT * FROM messages WHERE id=?', [$I('id')]);
        if (!$m || (!$admin && (int)$m['tech_id'] !== (int)$me['id'])) fail('Message introuvable.');
        $side = $admin ? 'bureau' : 'tech';
        if (($IN['mode'] ?? '') === 'tous') {
            if ($m['sender'] !== $side) fail('Vous pouvez supprimer pour tout le monde seulement vos propres messages.');
            if (!$m['del_all']) {
                $prev = msg_preview($m);
                q("UPDATE messages SET del_all=1, text='', file=NULL, fname=NULL, ftype=NULL, fsize=0, read_tech=1, read_office=1, mod_t=? WHERE id=?", [now_ms(), $m['id']]);
                if ($m['file'] && !val('SELECT COUNT(*) FROM messages WHERE file=?', [$m['file']])) @unlink(priv_dir() . '/media/' . basename($m['file']));
                // l'aperçu dans la cloche ne doit plus montrer le message
                q("UPDATE notifs SET text='Ce message a été supprimé' WHERE text=? AND go IN ('messages','msgs') AND t BETWEEN ? AND ?", [mb_substr($prev, 0, 300), (int)$m['t'] - 2000, (int)$m['t'] + 60000]);
                audit($me['id'], 'message supprimé pour tous', '#' . $m['id']);
            }
        } else {
            q('UPDATE messages SET ' . ($admin ? 'hid_office' : 'hid_tech') . '=1, mod_t=? WHERE id=?', [now_ms(), $m['id']]);
            if ($admin && $m['sender'] === 'tech') q('UPDATE messages SET read_office=1 WHERE id=?', [$m['id']]);
            if (!$admin && $m['sender'] === 'bureau') q('UPDATE messages SET read_tech=1 WHERE id=?', [$m['id']]);
        }
        out(['ok' => true]);

    case 'ecrit':
        $me = auth();
        $admin = $me['role'] === 'admin';
        $tech = $admin ? $I('tech_id') : (int)$me['id'];
        if ($tech) q('INSERT INTO typing(tech_id,side,t) VALUES(?,?,?) ON CONFLICT(tech_id,side) DO UPDATE SET t=excluded.t', [$tech, $admin ? 'bureau' : 'tech', now_ms()]);
        out(['ok' => true]);

    case 'lu':
        $me = auth();
        if ($P('type', 10) === 'messages') q('UPDATE messages SET read_tech=1 WHERE tech_id=?', [$me['id']]);
        elseif ($P('go', 20) !== '') q('UPDATE notifs SET lu=1 WHERE user_id=? AND go=?', [$me['id'], $P('go', 20)]);
        else q('UPDATE notifs SET lu=1 WHERE user_id=?' . ($I('id') ? ' AND id=' . $I('id') : ''), [$me['id']]);
        out(['ok' => true]);

    case 'soumission':
        $me = auth();
        $unit = strtoupper($P('unit', 12)); $u = one('SELECT * FROM units WHERE id=?', [$unit]);
        if (!$u) fail('Appareil introuvable.');
        $lines = []; $sub = 0;
        foreach ((is_array($IN['lines'] ?? null) ? $IN['lines'] : []) as $l) { $c = one('SELECT nom, prix FROM catalog WHERE id=?', [(int)($l['id'] ?? 0)]); $qty = max(0, min(99, (int)($l['qty'] ?? 0))); if ($c && $qty) { $lines[] = [$c['nom'], $qty, (float)$c['prix']]; $sub += $qty * (float)$c['prix']; } }
        if (!$lines) fail('Ajoutez au moins un travail.');
        [$s, $tps, $tvq, $tot] = taxes($sub);
        $sig = !empty($IN['sig']) && is_string($IN['sig']) ? save_photo($IN['sig']) : null;
        $no = next_no('quotes', 'SOU-');
        q('INSERT INTO quotes(no,client_id,unit_id,tech_id,date,lines,note,sub,tps,tvq,total,sig,statut,created,token) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [$no, $u['client_id'], $unit, $me['id'], today(), jd($lines), $P('note', 600), $s, $tps, $tvq, $tot, $sig, $sig ? 'acceptée' : 'envoyée', now_ms(), bin2hex(random_bytes(16))]);
        $site = (string)val('SELECT nom FROM clients WHERE id=?', [$u['client_id']]);
        notify(admins(), 'tag', 'Soumission ' . ($sig ? 'signée' : 'envoyée') . ' · ' . $site, user_name((int)$me['id']) . ' · ' . number_format($tot, 2, ',', ' ') . ' $', 'soumissions');
        out(['ok' => true, 'quote' => quote_out(one('SELECT * FROM quotes WHERE no=?', [$no]))]);

    case 'stock_set':
        $me = auth();
        q('INSERT INTO stock(tech_id,part_id,qty) VALUES(?,?,?) ON CONFLICT(tech_id,part_id) DO UPDATE SET qty=excluded.qty', [$me['id'], $I('part_id'), max(0, (float)($IN['qty'] ?? 0))]);
        out(['ok' => true]);

    case 'reappro':
        $me = auth();
        $low = all("SELECT c.nom, c.minimum, s.qty FROM stock s JOIN catalog c ON c.id=s.part_id WHERE s.tech_id=? AND s.qty < c.minimum", [$me['id']]);
        if (!$low) fail('Rien à commander : tout est en stock.');
        $txt = 'Réapprovisionnement ' . ($me['camion'] ?: '') . ' : ' . implode(', ', array_map(fn($l) => max(1, $l['minimum'] * 2 + 1 - $l['qty']) . ' × ' . $l['nom'], $low)) . '.';
        q('INSERT INTO messages(tech_id,sender,who,text,t,read_tech) VALUES(?,?,?,?,?,1)', [$me['id'], 'tech', user_name((int)$me['id']), $txt, now_ms()]);
        notify(admins(), 'box', 'Réapprovisionnement · ' . $me['prenom'], $txt, 'messages');
        out(['ok' => true]);

    case 'push_sub':
        $me = auth();
        $ep = clean($IN['endpoint'] ?? '', 1000);
        if (!preg_match('#^https://#', $ep)) fail('Abonnement invalide.');
        $keys = is_array($IN['keys'] ?? null) ? $IN['keys'] : [];
        q('INSERT INTO push_subs(user_id,endpoint,created,p256dh,auth,ua) VALUES(?,?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth, ua=excluded.ua',
            [$me['id'], $ep, now_ms(), clean($keys['p256dh'] ?? '', 200) ?: null, clean($keys['auth'] ?? '', 100) ?: null, clean($_SERVER['HTTP_USER_AGENT'] ?? '', 200)]);
        out(['ok' => true]);

    case 'push_test':
        $me = auth();
        $target = ($me['role'] === 'admin' && $I('user_id')) ? $I('user_id') : (int)$me['id'];
        $go = (string)val('SELECT role FROM users WHERE id=?', [$target]) === 'admin' ? 'aujourdhui' : 'today';
        q('INSERT INTO notifs(user_id,ico,title,text,go,t) VALUES(?,?,?,?,?,?)', [$target, 'bell', 'Test des notifications', 'Si vous lisez ceci sur l’écran verrouillé, tout fonctionne.', $go, now_ms()]);
        require_once __DIR__ . '/push.php';
        $r = push_users([$target], ['title' => 'Test des notifications', 'text' => 'Si vous lisez ceci sur l’écran verrouillé, tout fonctionne.', 'go' => $go]);
        out(['ok' => true, 'results' => $r, 'devices' => count($r)]);

    /* ================= bureau ================= */
    case 'bureau':
        $me = auth('admin');
        $units = array_map(function ($u) { $f = unit_full($u); $f['hist_n'] = count($f['hist']); unset($f['hist']); return $f; }, all('SELECT * FROM units ORDER BY id'));
        $techs = all("SELECT u.id, u.prenom, u.nom, u.camion, u.tel, u.actif, u.role, (SELECT COUNT(*) FROM push_subs p WHERE p.user_id=u.id) AS push_n, (SELECT MAX(last_t) FROM push_subs p WHERE p.user_id=u.id) AS push_t,
            (SELECT last_code FROM push_subs p WHERE p.user_id=u.id ORDER BY last_t DESC LIMIT 1) AS push_code FROM users u ORDER BY u.role DESC, u.prenom");
        $team = [];
        foreach ($techs as $t) {
            if ($t['role'] !== 'tech' || !$t['actif']) continue;
            $js = all('SELECT j.id, j.heure, j.statut, j.type, j.unit_id, c.nom AS site FROM jobs j LEFT JOIN clients c ON c.id=j.client_id WHERE j.tech_id=? AND j.date=? ORDER BY j.heure', [$t['id'], today()]);
            $cur = null; foreach ($js as $j) if ($j['statut'] !== 'done') { $cur = $j; break; }
            $ck = one('SELECT in_t, out_t FROM clock WHERE user_id=? AND date=?', [$t['id'], today()]);
            $team[] = ['id' => (int)$t['id'], 'nom' => $t['prenom'] . ' ' . $t['nom'], 'camion' => $t['camion'], 'jobs' => $js, 'done' => count(array_filter($js, fn($j) => $j['statut'] === 'done')), 'cur' => $cur, 'clock' => $ck,
                'unread' => (int)val("SELECT COUNT(*) FROM messages WHERE tech_id=? AND sender='tech' AND read_office=0", [$t['id']])];
        }
        $reports = array_map(fn($r) => report_out($r, true), all('SELECT * FROM reports WHERE date>=? ORDER BY id DESC LIMIT 60', [today(-30)]));
        $reqs = all('SELECT * FROM requests ORDER BY id DESC LIMIT 30');
        $reqs = array_map(function ($r) { $r['symptoms'] = jdec($r['symptoms']); $r['no'] = 'R-' . (1000 + (int)$r['id']); return $r; }, $reqs);
        $quotes = array_map(fn($x) => quote_out($x, true), all('SELECT * FROM quotes ORDER BY id DESC LIMIT 30'));
        $inv = array_map(fn($x) => invoice_out($x), all('SELECT * FROM invoices ORDER BY id DESC LIMIT 60'));
        $low = all("SELECT u.prenom, u.camion, c.nom, c.minimum, s.qty FROM stock s JOIN catalog c ON c.id=s.part_id JOIN users u ON u.id=s.tech_id WHERE s.qty < c.minimum AND u.actif=1 ORDER BY u.prenom");
        $clients = all('SELECT c.*, (SELECT COUNT(*) FROM units u WHERE u.client_id=c.id) AS n_units FROM clients c ORDER BY c.nom');
        $notifs = all('SELECT id, ico, title, text, go, t, lu FROM notifs WHERE user_id=? ORDER BY id DESC LIMIT 30', [$me['id']]);
        out(['ok' => true, 'me' => ['id' => (int)$me['id'], 'prenom' => $me['prenom']], 'today' => today(), 'units' => $units, 'team' => $team, 'users' => $techs, 'reports' => $reports, 'requests' => $reqs,
            'quotes' => $quotes, 'invoices' => $inv, 'low' => $low, 'clients' => $clients, 'catalog' => all('SELECT * FROM catalog ORDER BY sorte DESC, id'), 'notifs' => $notifs, 'demo' => setting('demo') === '1', 'rev' => (int)setting('rev'), 'entreprise' => entreprise(), 'prix_a_verifier' => setting('prix_a_verifier') === '1',
            'labels' => array_column(all('SELECT l.id FROM labels l LEFT JOIN units u ON u.id=l.id WHERE u.id IS NULL ORDER BY l.id'), 'id')]);

    case 'planning':
        auth('admin');
        $from = preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('from', 10)) ? $P('from', 10) : today();
        $to = preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('to', 10)) ? $P('to', 10) : today(6);
        out(['ok' => true, 'jobs' => all('SELECT j.*, c.nom AS site, c.quartier FROM jobs j LEFT JOIN clients c ON c.id=j.client_id WHERE j.date BETWEEN ? AND ? ORDER BY j.date, j.heure', [$from, $to])]);

    case 'job_save':
        $me = auth('admin');
        $d = $P('date', 10); $h = $P('heure', 5); $tech = $I('tech_id'); $unit = strtoupper($P('unit', 12)) ?: null; $client = $I('client_id');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $d) || !preg_match('/^\d{2}:\d{2}$/', $h) || !one("SELECT id FROM users WHERE id=? AND role='tech'", [$tech])) fail('Date, heure et technicien sont requis.');
        if ($unit && !$client) $client = (int)val('SELECT client_id FROM units WHERE id=?', [$unit]);
        if (!$client) fail('Choisissez un client ou un appareil.');
        $type = $P('type', 20); $note = $P('note', 600);
        if ($I('id')) {
            $old = one('SELECT * FROM jobs WHERE id=?', [$I('id')]);
            q('UPDATE jobs SET date=?, heure=?, tech_id=?, client_id=?, unit_id=?, type=?, note=?, updated=? WHERE id=?', [$d, $h, $tech, $client, $unit, $type, $note, now_ms(), $I('id')]);
            $jid = $I('id');
            if ($old && (int)$old['tech_id'] !== $tech) notify([(int)$old['tech_id']], 'cal', 'Rendez-vous retiré', 'Le bureau a confié un rendez-vous à un collègue.', 'today');
        } else {
            q("INSERT INTO jobs(date,heure,tech_id,client_id,unit_id,type,note,statut,created,updated) VALUES(?,?,?,?,?,?,?,'todo',?,?)", [$d, $h, $tech, $client, $unit, $type, $note, now_ms(), now_ms()]);
            $jid = (int)db()->lastInsertId();
        }
        $site = (string)val('SELECT nom FROM clients WHERE id=?', [$client]);
        notify([$tech], 'cal', ($I('id') ? 'Rendez-vous modifié' : 'Nouveau rendez-vous'), $site . ' · ' . $type . ' · ' . date('j', strtotime($d)) . ' ' . ['', 'janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juill.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'][(int)date('n', strtotime($d))] . ' à ' . (int)substr($h, 0, 2) . ' h' . (substr($h, 3, 2) !== '00' ? ' ' . substr($h, 3, 2) : ''), $d === today() ? 'today' : 'agenda');
        audit((int)$me['id'], 'rendez-vous ' . $jid);
        out(['ok' => true, 'id' => $jid]);

    case 'job_delete':
        $me = auth('admin');
        $j = one('SELECT j.*, c.nom AS site FROM jobs j LEFT JOIN clients c ON c.id=j.client_id WHERE j.id=?', [$I('id')]);
        if (!$j) fail('Rendez-vous introuvable.', 404);
        q('DELETE FROM jobs WHERE id=?', [$j['id']]);
        notify([(int)$j['tech_id']], 'cal', 'Rendez-vous annulé', $j['site'] . ' · ' . $j['date'] . ' à ' . $j['heure'], 'today');
        audit((int)$me['id'], 'rendez-vous supprimé ' . $j['id']);
        out(['ok' => true]);

    case 'client_save':
        $me = auth('admin');
        $f = [$P('nom', 80), $P('tel', 30), $P('courriel', 120), $P('rue', 120), $P('quartier', 60), $P('acces', 300), $P('notes', 1000), !empty($IN['consent_sms']) ? 1 : 0];
        if (!$f[0]) fail('Le nom du client est requis.');
        if ($I('id')) { q('UPDATE clients SET nom=?, tel=?, courriel=?, rue=?, quartier=?, acces=?, notes=?, consent_sms=? WHERE id=?', array_merge($f, [$I('id')])); $cid = $I('id'); }
        else { q('INSERT INTO clients(nom,tel,courriel,rue,quartier,acces,notes,consent_sms,created) VALUES(?,?,?,?,?,?,?,?,?)', array_merge($f, [now_ms()])); $cid = (int)db()->lastInsertId(); }
        audit((int)$me['id'], 'client ' . $cid);
        out(['ok' => true, 'id' => $cid]);

    case 'client':
        auth('admin');
        $c = one('SELECT * FROM clients WHERE id=?', [$I('id')]); if (!$c) fail('Client introuvable.', 404);
        $units = array_map(function ($u) { $f = unit_full($u); return $f; }, all('SELECT * FROM units WHERE client_id=?', [$c['id']]));
        out(['ok' => true, 'client' => $c, 'units' => $units,
            'reports' => array_map(fn($r) => report_out($r, true), all('SELECT * FROM reports WHERE client_id=? ORDER BY id DESC', [$c['id']])),
            'quotes' => array_map(fn($x) => quote_out($x, true), all('SELECT * FROM quotes WHERE client_id=? ORDER BY id DESC', [$c['id']])),
            'invoices' => array_map(fn($x) => invoice_out($x), all('SELECT * FROM invoices WHERE client_id=? ORDER BY id DESC', [$c['id']])),
            'jobs' => all('SELECT * FROM jobs WHERE client_id=? AND date>=? ORDER BY date, heure', [$c['id'], today()])]);

    case 'unit_save':
        $me = auth('admin');
        $id = strtoupper($P('id', 12)); if (!preg_match('/^ABE-\d{4}$/', $id)) fail('Numéro d’étiquette au format ABE-0000.');
        $cid = $I('client_id'); if (!one('SELECT id FROM clients WHERE id=?', [$cid])) fail('Client introuvable.');
        q('INSERT INTO labels(id,created) VALUES(?,?) ON CONFLICT(id) DO NOTHING', [$id, now_ms()]);
        $f = [$cid, $P('type', 60), $P('marque', 40), $P('modele', 60), $P('serie', 60), $I('btu'), $P('refr', 20), preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('installed', 10)) ? $P('installed', 10) : today(), in_array($I('freq'), [6, 12, 24], true) ? $I('freq') : 12];
        if (one('SELECT id FROM units WHERE id=?', [$id])) q('UPDATE units SET client_id=?, type=?, marque=?, modele=?, serie=?, btu=?, refr=?, installed=?, freq=? WHERE id=?', array_merge($f, [$id]));
        else q('INSERT INTO units(client_id,type,marque,modele,serie,btu,refr,installed,freq,id,garanties,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', array_merge($f, [$id, jd([['nom' => 'Compresseur', 'ans' => 10], ['nom' => 'Pièces', 'ans' => 10], ['nom' => 'Main-d’œuvre ABE', 'ans' => 2]]), now_ms()]));
        audit((int)$me['id'], 'appareil ' . $id);
        out(['ok' => true, 'id' => $id]);

    case 'message_bureau':
        $me = auth('admin');
        $tech = $I('tech_id');
        $ids = $tech ? [$tech] : array_map('intval', array_column(all("SELECT id FROM users WHERE role='tech' AND actif=1"), 'id'));
        if ($tech && !one("SELECT id FROM users WHERE id=? AND role='tech'", [$tech])) fail('Technicien introuvable.');
        $first = null;
        foreach ($ids as $t) {
            if (!$first) { $in = $IN; if (!$tech && !empty($IN['cid'])) $in['cid'] = $IN['cid'] . '-all'; $m = msg_insert($t, 'bureau', $me['prenom'], $in); $first = $m; }
            else {
                q('INSERT INTO messages(tech_id,sender,who,text,t,read_tech,read_office,kind,file,fname,ftype,fsize) VALUES(?,?,?,?,?,0,1,?,?,?,?,?)', [$t, 'bureau', $me['prenom'], $first['text'], now_ms(), $first['kind'], $first['file'], $first['fname'], $first['ftype'], $first['fsize']]);
                $m = one('SELECT * FROM messages WHERE id=?', [(int)db()->lastInsertId()]);
            }
            notify([$t], 'inbox', ($tech ? 'Message de ' : 'À toute l’équipe · ') . $me['prenom'], msg_preview($m), 'msgs');
        }
        out(['ok' => true, 'msg' => $first ? message_out($first) : null, 'n' => count($ids)]);

    case 'rappels':
        $me = auth('admin');
        require_once __DIR__ . '/comms.php';
        $canal = $P('canal', 10) === 'Courriel' ? 'Courriel' : 'Texto';
        $n = 0; $stats = [];
        foreach (array_slice(is_array($IN['ids'] ?? null) ? $IN['ids'] : [], 0, 300) as $id) {
            $id = strtoupper(clean($id, 12)); $u = one('SELECT * FROM units WHERE id=?', [$id]); if (!$u) continue;
            $f = unit_full($u); $c = $f['client'] ?? null;
            $msg = msg_fill(setting('co_msg_rappel') ?: CO_DEFAULTS['co_msg_rappel'], ['client' => $c['nom'] ?? '', 'appareil' => mb_strtolower($f['type'] ?: 'appareil'), 'date' => date('j/m/Y', strtotime($f['next'])), 'tel' => setting('co_tel'), 'lien' => site_url('/qrcode/a/?id=' . $id), 'entreprise' => setting('co_nom')]);
            if ($canal === 'Texto') { if (!$c || !$c['tel'] || !(int)$c['consent_sms']) { $stats['sans consentement ou numéro'] = ($stats['sans consentement ou numéro'] ?? 0) + 1; continue; } $r = sms_send($c['tel'], $msg, 'rappel ' . $id); }
            else { if (!$c || !$c['courriel']) { $stats['sans courriel'] = ($stats['sans courriel'] ?? 0) + 1; continue; } $r = mail_send($c['courriel'], 'Entretien de votre appareil · ' . setting('co_nom'), $msg . "\n\n" . setting('co_nom') . ' · ' . setting('co_tel'), 'rappel ' . $id); }
            $stats[$r['statut']] = ($stats[$r['statut']] ?? 0) + 1;
            if (in_array($r['statut'], ['envoyé', 'simulé'], true)) { q('INSERT INTO reminders(unit_id,date,canal) VALUES(?,?,?) ON CONFLICT(unit_id) DO UPDATE SET date=excluded.date, canal=excluded.canal', [$id, today(), $canal]); $n++; }
        }
        audit((int)$me['id'], 'rappels ' . $canal, jd($stats));
        out(['ok' => true, 'n' => $n, 'stats' => $stats]);

    case 'demande_statut':
        $me = auth('admin');
        $st = $P('statut', 12); if (!in_array($st, ['nouvelle', 'planifiée', 'terminée'], true)) fail('Statut invalide.');
        q('UPDATE requests SET statut=? WHERE id=?', [$st, $I('id')]);
        if ($I('tech_id') && $st === 'planifiée') {
            $r = one('SELECT * FROM requests WHERE id=?', [$I('id')]);
            $cid = (int)val('SELECT client_id FROM units WHERE id=?', [$r['unit_id']]);
            $d = preg_match('/^\d{4}-\d{2}-\d{2}$/', $P('date', 10)) ? $P('date', 10) : today(1); $h = preg_match('/^\d{2}:\d{2}$/', $P('heure', 5)) ? $P('heure', 5) : '09:00';
            q("INSERT INTO jobs(date,heure,tech_id,client_id,unit_id,type,note,statut,created,updated) VALUES(?,?,?,?,?,'Réparation',?,'todo',?,?)", [$d, $h, $I('tech_id'), $cid, $r['unit_id'], 'Demande R-' . (1000 + (int)$r['id']) . ' : ' . implode(', ', jdec($r['symptoms'])) . ($r['message'] ? '. ' . $r['message'] : ''), now_ms(), now_ms()]);
            q('UPDATE requests SET job_id=? WHERE id=?', [(int)db()->lastInsertId(), $r['id']]);
            notify([$I('tech_id')], 'cal', 'Nouveau rendez-vous', (string)val('SELECT nom FROM clients WHERE id=?', [$cid]) . ' · Réparation · ' . $d . ' à ' . $h, $d === today() ? 'today' : 'agenda');
        }
        audit((int)$me['id'], 'demande ' . $I('id') . ' ' . $st);
        out(['ok' => true]);

    case 'facture_creer':
        $me = auth();
        $isTech = $me['role'] !== 'admin';
        $lines = []; $client = 0; $rid = null; $qid = null; $techId = null;
        if ($isTech && !$I('report_id')) fail('Réservé au bureau.', 403);
        if ($I('report_id')) {
            $r = one('SELECT * FROM reports WHERE id=?', [$I('report_id')]); if (!$r) fail('Rapport introuvable.');
            if ($isTech && (int)$r['tech_id'] !== (int)$me['id']) fail('Ce rapport n’est pas le vôtre.', 403);
            $techId = (int)$r['tech_id'];
            if ($r['facture_id']) out(['ok' => true, 'invoice' => invoice_out(one('SELECT * FROM invoices WHERE id=?', [$r['facture_id']]))]);
            $client = (int)$r['client_id']; $rid = (int)$r['id'];
            if ($r['type'] === 'Entretien') $lines[] = ['Entretien annuel', 1, (float)val("SELECT prix FROM catalog WHERE nom='Entretien annuel'")];
            elseif ($r['type'] === 'Réparation') { $lines[] = ['Appel de service (première heure)', 1, (float)val("SELECT prix FROM catalog WHERE nom LIKE 'Appel de service%'")]; $extra = max(0, (int)ceil(((int)$r['dur'] - 60) / 30) / 2); if ($extra) $lines[] = ['Main-d’œuvre (heure)', $extra, (float)val("SELECT prix FROM catalog WHERE nom LIKE 'Main-d%'")]; }
            elseif ($r['type'] === 'Inspection') $lines[] = ['Appel de service (première heure)', 1, (float)val("SELECT prix FROM catalog WHERE nom LIKE 'Appel de service%'")];
            elseif ($r['type'] === 'Installation') {
                $un = one('SELECT type, btu FROM units WHERE id=?', [$r['unit_id']]);
                $c = one("SELECT nom, prix FROM catalog WHERE sorte='travail' AND nom LIKE ? ORDER BY id LIMIT 1", ['%' . number_format((int)($un['btu'] ?? 0), 0, ',', ' ') . ' BTU%']);
                $lines[] = $c ? [$c['nom'], 1, (float)$c['prix']] : ['Installation · ' . ($un['type'] ?? 'appareil'), 1, 0];
            }
            foreach (jdec($r['parts']) as $pid => $qty) { $c = one('SELECT nom, prix FROM catalog WHERE id=?', [(int)$pid]); if ($c) $lines[] = [$c['nom'], (float)$qty, (float)$c['prix']]; }
        } elseif ($I('quote_id')) {
            $qq = one('SELECT * FROM quotes WHERE id=?', [$I('quote_id')]); if (!$qq) fail('Soumission introuvable.');
            $client = (int)$qq['client_id']; $qid = (int)$qq['id']; $lines = jdec($qq['lines']);
            q("UPDATE quotes SET statut='facturée' WHERE id=?", [$qid]);
        } else fail('Choisissez un rapport ou une soumission.');
        $sub = array_sum(array_map(fn($l) => $l[1] * $l[2], $lines));
        [$s, $tps, $tvq, $tot] = taxes($sub);
        $no = next_no('invoices', 'FAC-');
        q('INSERT INTO invoices(no,client_id,report_id,quote_id,date,echeance,lines,sub,tps,tvq,total,created,token,tech_id) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [$no, $client, $rid, $qid, today(), today(30), jd($lines), $s, $tps, $tvq, $tot, now_ms(), bin2hex(random_bytes(16)), $techId]);
        $fid = (int)db()->lastInsertId();
        if ($rid) q('UPDATE reports SET facture_id=? WHERE id=?', [$fid, $rid]);
        audit((int)$me['id'], 'facture ' . $no);
        if ($isTech) notify(admins(), 'tag', 'Facture faite sur place · ' . (string)val('SELECT nom FROM clients WHERE id=?', [$client]), user_name((int)$me['id']) . ' · ' . $no . ' · ' . number_format($tot, 2, ',', ' ') . ' $', 'factures');
        out(['ok' => true, 'invoice' => invoice_out(one('SELECT * FROM invoices WHERE id=?', [$fid]))]);

    case 'facture_nouvelle':
    case 'soumission_nouvelle':
        $me = auth('admin');
        $client = $I('client_id'); if (!one('SELECT id FROM clients WHERE id=?', [$client])) fail('Choisissez un client.');
        $lines = []; foreach ((is_array($IN['lines'] ?? null) ? $IN['lines'] : []) as $l) { $n = clean($l[0] ?? '', 120); $qq = (float)($l[1] ?? 0); $pp = (float)($l[2] ?? 0); if ($n && $qq > 0 && $pp >= 0) $lines[] = [$n, $qq, round($pp, 2)]; }
        if (!$lines) fail('Ajoutez au moins une ligne.');
        [$s2, $tps, $tvq, $tot] = taxes(array_sum(array_map(fn($l) => $l[1] * $l[2], $lines)));
        $unit = strtoupper($P('unit', 12)) ?: null; if ($unit && !one('SELECT id FROM units WHERE id=? AND client_id=?', [$unit, $client])) $unit = null;
        if ($a === 'facture_nouvelle') {
            $no = next_no('invoices', 'FAC-');
            q('INSERT INTO invoices(no,client_id,date,echeance,lines,sub,tps,tvq,total,created,token,note) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', [$no, $client, today(), today(max(0, min(90, $I('jours') ?: 30))), jd($lines), $s2, $tps, $tvq, $tot, now_ms(), bin2hex(random_bytes(16)), $P('note', 600)]);
            audit((int)$me['id'], 'facture ' . $no);
            out(['ok' => true, 'invoice' => invoice_out(one('SELECT * FROM invoices WHERE no=?', [$no]))]);
        }
        $no = next_no('quotes', 'SOU-');
        q("INSERT INTO quotes(no,client_id,unit_id,tech_id,date,lines,note,sub,tps,tvq,total,statut,created,token) VALUES(?,?,?,NULL,?,?,?,?,?,?,?,'envoyée',?,?)", [$no, $client, $unit, today(), jd($lines), $P('note', 600), $s2, $tps, $tvq, $tot, now_ms(), bin2hex(random_bytes(16))]);
        audit((int)$me['id'], 'soumission ' . $no);
        out(['ok' => true, 'quote' => quote_out(one('SELECT * FROM quotes WHERE no=?', [$no]))]);

    case 'facture_maj':
        $me = auth('admin');
        $f = one('SELECT * FROM invoices WHERE id=?', [$I('id')]); if (!$f) fail('Facture introuvable.', 404);
        if ($f['statut'] === 'payée') fail('Une facture payée ne se modifie plus.');
        $lines = []; foreach ((is_array($IN['lines'] ?? null) ? $IN['lines'] : []) as $l) { $n = clean($l[0] ?? '', 120); $qq = (float)($l[1] ?? 0); $pp = (float)($l[2] ?? 0); if ($n && $qq > 0 && $pp >= 0) $lines[] = [$n, $qq, round($pp, 2)]; }
        if (!$lines) fail('Ajoutez au moins une ligne.');
        [$s2, $tps, $tvq, $tot] = taxes(array_sum(array_map(fn($l) => $l[1] * $l[2], $lines)));
        q('UPDATE invoices SET lines=?, sub=?, tps=?, tvq=?, total=? WHERE id=?', [jd($lines), $s2, $tps, $tvq, $tot, $f['id']]);
        audit((int)$me['id'], 'facture modifiée ' . $f['no']);
        out(['ok' => true, 'invoice' => invoice_out(one('SELECT * FROM invoices WHERE id=?', [$f['id']]))]);

    case 'facture_payee':
        $me = auth();
        if ($me['role'] !== 'admin' && (int)val('SELECT tech_id FROM invoices WHERE id=?', [$I('id')]) !== (int)$me['id']) fail('Réservé au bureau.', 403);
        if ($me['role'] !== 'admin') { $fx = one('SELECT no, total, client_id FROM invoices WHERE id=?', [$I('id')]); notify(admins(), 'check', 'Paiement reçu sur place · ' . (string)val('SELECT nom FROM clients WHERE id=?', [$fx['client_id']]), $fx['no'] . ' · ' . number_format((float)$fx['total'], 2, ',', ' ') . ' $ · ' . $P('mode', 20) . ' · ' . $me['prenom'], 'factures'); }
        $mode = in_array($P('mode', 20), ['Interac', 'Carte', 'Comptant', 'Chèque'], true) ? $P('mode', 20) : 'Interac';
        q("UPDATE invoices SET statut='payée', paid_at=?, mode=? WHERE id=?", [today(), $mode, $I('id')]);
        audit((int)$me['id'], 'facture payée ' . $I('id'), $mode);
        out(['ok' => true, 'invoice' => invoice_out(one('SELECT * FROM invoices WHERE id=?', [$I('id')]))]);

    case 'quote_statut':
        $me = auth('admin');
        $st = $P('statut', 12); if (!in_array($st, ['acceptée', 'refusée', 'envoyée'], true)) fail('Statut invalide.');
        q('UPDATE quotes SET statut=? WHERE id=?', [$st, $I('id')]);
        out(['ok' => true]);

    case 'user_save':
        $me = auth('admin');
        $pin = $P('pin', 8); if ($pin !== '' && !preg_match('/^\d{4}$/', $pin)) fail('Le NIP doit avoir 4 chiffres.');
        $role = $P('role', 6) === 'admin' ? 'admin' : 'tech';
        $f = [$P('prenom', 40), $P('nom', 40), $role, $P('camion', 30) ?: null, $P('tel', 30), isset($IN['actif']) ? ((int)$IN['actif'] ? 1 : 0) : 1];
        if (!$f[0] || !$f[1]) fail('Prénom et nom requis.');
        if ($I('id')) {
            if ($I('id') === (int)$me['id'] && (!$f[5] || $role !== 'admin')) fail('Vous ne pouvez pas retirer votre propre accès.');
            q('UPDATE users SET prenom=?, nom=?, role=?, camion=?, tel=?, actif=? WHERE id=?', array_merge($f, [$I('id')]));
            if ($pin !== '') q('UPDATE users SET pin_hash=?, fails=0, lock_until=0 WHERE id=?', [password_hash($pin, PASSWORD_DEFAULT), $I('id')]);
            if (!$f[5]) q('DELETE FROM tokens WHERE user_id=?', [$I('id')]);
            $uid = $I('id');
        } else {
            if ($pin === '') fail('Choisissez un NIP de 4 chiffres.');
            q('INSERT INTO users(prenom,nom,role,camion,tel,actif,pin_hash,created) VALUES(?,?,?,?,?,?,?,?)', array_merge($f, [password_hash($pin, PASSWORD_DEFAULT), now_ms()]));
            $uid = (int)db()->lastInsertId();
            if ($role === 'tech') foreach (all("SELECT id, minimum FROM catalog WHERE sorte='piece'") as $p) q('INSERT INTO stock(tech_id,part_id,qty) VALUES(?,?,?) ON CONFLICT DO NOTHING', [$uid, $p['id'], 0]);
        }
        audit((int)$me['id'], 'compte ' . $uid);
        out(['ok' => true, 'id' => $uid]);

    case 'catalog_save':
        $me = auth('admin');
        $f = [$P('nom', 80), max(0, (float)($IN['prix'] ?? 0)), $P('sorte', 10) === 'piece' ? 'piece' : 'travail', $P('unite', 10) ?: null, max(0, $I('minimum')), isset($IN['actif']) ? ((int)$IN['actif'] ? 1 : 0) : 1];
        if (!$f[0]) fail('Nom requis.');
        if ($I('id')) q('UPDATE catalog SET nom=?, prix=?, sorte=?, unite=?, minimum=?, actif=? WHERE id=?', array_merge($f, [$I('id')]));
        else q('INSERT INTO catalog(nom,prix,sorte,unite,minimum,actif) VALUES(?,?,?,?,?,?)', $f);
        audit((int)$me['id'], 'prix ' . $f[0]);
        out(['ok' => true]);

    case 'notifs_lu':
        $me = auth();
        q('UPDATE notifs SET lu=1 WHERE user_id=?', [$me['id']]);
        out(['ok' => true]);

    case 'demo_reset':
        $me = auth('admin');
        if (setting('demo') !== '1') fail('Réservé à la démonstration.', 403);
        foreach (['typing', 'tokens', 'messages', 'notifs', 'reports', 'quotes', 'invoices', 'requests', 'reminders', 'clock', 'stock', 'jobs', 'units', 'labels', 'clients', 'catalog', 'audit', 'ratelimit', 'users', 'comms'] as $t) db()->exec("DELETE FROM $t");
        db()->exec("DELETE FROM settings WHERE k NOT LIKE 'co\_%' ESCAPE '\\' AND k NOT IN ('vapid_private','backup_day','schema','rev')");
        db()->exec("UPDATE settings SET v=CAST(v AS INTEGER)+1 WHERE k='rev'");
        seed();
        out(['ok' => true]);

    /* ================= réglages, envois, sauvegardes, import ================= */
    case 'reglages':
        auth('admin');
        require_once __DIR__ . '/comms.php';
        $co = []; foreach (CO_DEFAULTS as $k => $v) $co[$k] = setting($k) ?? $v;
        out(['ok' => true, 'reglages' => $co, 'sms_pret' => sms_ready(), 'sms_de' => sms_ready() ? preg_replace('/\d(?=\d{4})/', '•', (string)ABE_TWILIO_FROM) : null, 'courriel_de' => mail_from(),
            'demo' => setting('demo') === '1', 'sauvegardes' => backups_list(), 'base' => defined('ABE_DB_DSN') ? 'mysql' : 'sqlite',
            'envois' => all('SELECT canal, dest, sujet, corps, statut, ref, err, t FROM comms ORDER BY id DESC LIMIT 40'),
            'chiffres' => ['clients' => (int)val('SELECT COUNT(*) FROM clients'), 'appareils' => (int)val('SELECT COUNT(*) FROM units'), 'rapports' => (int)val('SELECT COUNT(*) FROM reports'), 'factures' => (int)val('SELECT COUNT(*) FROM invoices')]]);

    case 'reglages_save':
        $me = auth('admin');
        foreach (CO_DEFAULTS as $k => $v) if (array_key_exists($k, $IN)) setting($k, clean($IN[$k], str_starts_with($k, 'co_msg') ? 480 : 200));
        bump(); audit((int)$me['id'], 'réglages de l’entreprise');
        out(['ok' => true, 'entreprise' => entreprise()]);

    case 'comms_test':
        $me = auth('admin');
        require_once __DIR__ . '/comms.php';
        $r = $P('canal', 10) === 'courriel'
            ? mail_send($P('dest', 120), 'Test des courriels · ' . setting('co_nom'), "Ce courriel de test confirme que le bureau ABE peut envoyer des courriels.\n\n" . setting('co_nom'), 'test', true)
            : sms_send($P('dest', 30), 'Test des textos du bureau ' . setting('co_nom') . ' : tout fonctionne.', 'test', true);
        out(['ok' => true, 'resultat' => $r]);

    case 'doc_envoyer':
        $me = auth();
        require_once __DIR__ . '/comms.php';
        $kind = $P('kind', 12) === 'soumission' ? 'quotes' : 'invoices';
        $x = one("SELECT * FROM $kind WHERE id=?", [$I('id')]); if (!$x) fail('Document introuvable.', 404);
        if ($me['role'] !== 'admin' && (int)($x['tech_id'] ?? 0) !== (int)$me['id']) fail('Ce document n’est pas le vôtre.', 403);
        $c = one('SELECT * FROM clients WHERE id=?', [$x['client_id']]) ?: [];
        $lien = site_url('/qrcode/f/?t=' . doc_token($kind, $x));
        $msg = msg_fill(setting('co_msg_doc') ?: CO_DEFAULTS['co_msg_doc'], ['client' => $c['nom'] ?? '', 'document' => $kind === 'quotes' ? 'soumission' : 'facture', 'no' => $x['no'], 'entreprise' => setting('co_nom'), 'montant' => number_format((float)$x['total'], 2, ',', ' ') . ' $', 'lien' => $lien]);
        $canal = $P('canal', 10) === 'courriel' ? 'courriel' : 'texto';
        $dest = $P('dest', 120) ?: ($canal === 'courriel' ? ($c['courriel'] ?? '') : ($c['tel'] ?? ''));
        if (!$dest) fail($canal === 'courriel' ? 'Ce client n’a pas de courriel. Ajoutez-le dans sa fiche.' : 'Ce client n’a pas de numéro de téléphone.');
        $r = $canal === 'courriel' ? mail_send($dest, ($kind === 'quotes' ? 'Votre soumission ' : 'Votre facture ') . $x['no'] . ' · ' . setting('co_nom'), $msg . "\n\n" . setting('co_nom') . ' · ' . setting('co_tel'), $x['no']) : sms_send($dest, $msg, $x['no']);
        audit((int)$me['id'], 'document envoyé ' . $x['no'], $canal . ' · ' . $r['statut']);
        out(['ok' => true, 'resultat' => $r, 'lien' => $lien]);

    case 'sauvegarde_maintenant':
        $me = auth('admin');
        $f = backup_now('-' . date('His')); if (!$f) fail('Sauvegarde impossible sur ce serveur.');
        audit((int)$me['id'], 'sauvegarde manuelle');
        out(['ok' => true, 'sauvegardes' => backups_list()]);

    case 'export':
        $me = auth('admin');
        if (!class_exists('ZipArchive')) fail('Le module ZIP manque sur le serveur.');
        $tmp = tempnam(sys_get_temp_dir(), 'abe'); $z = new ZipArchive(); $z->open($tmp, ZipArchive::OVERWRITE);
        $csv = function (string $name, array $rows) use ($z) {
            $h = fopen('php://temp', 'r+'); fwrite($h, "\xEF\xBB\xBF");
            if ($rows) { fputcsv($h, array_keys($rows[0]), ';'); foreach ($rows as $r) fputcsv($h, array_map(fn($v) => is_scalar($v) || $v === null ? $v : jd($v), $r), ';'); }
            rewind($h); $z->addFromString($name, stream_get_contents($h)); fclose($h);
        };
        $csv('clients.csv', all('SELECT id, nom, tel, courriel, rue, quartier, acces, notes, consent_sms FROM clients ORDER BY id'));
        $csv('appareils.csv', all('SELECT u.id AS etiquette, c.nom AS client, u.type, u.marque, u.modele, u.serie, u.btu, u.refr, u.installed AS installe_le, u.freq AS entretien_mois FROM units u LEFT JOIN clients c ON c.id=u.client_id ORDER BY u.id'));
        $csv('interventions.csv', all("SELECT r.no, r.date, r.type, r.unit_id AS etiquette, c.nom AS client, us.prenom || ' ' || us.nom AS technicien, r.start, r.fin, r.dur, r.note, r.interne, r.reco, r.note5 FROM reports r LEFT JOIN clients c ON c.id=r.client_id LEFT JOIN users us ON us.id=r.tech_id ORDER BY r.id"));
        $csv('factures.csv', all('SELECT i.no, i.date, i.echeance, c.nom AS client, i.sub AS sous_total, i.tps, i.tvq, i.total, i.statut, i.paid_at AS payee_le, i.mode, i.lines AS lignes FROM invoices i LEFT JOIN clients c ON c.id=i.client_id ORDER BY i.id'));
        $csv('soumissions.csv', all('SELECT q.no, q.date, c.nom AS client, q.unit_id AS etiquette, q.sub AS sous_total, q.tps, q.tvq, q.total, q.statut, q.signed_by AS signee_par, q.lines AS lignes FROM quotes q LEFT JOIN clients c ON c.id=q.client_id ORDER BY q.id'));
        $csv('rendez-vous.csv', all("SELECT j.date, j.heure, j.type, c.nom AS client, j.unit_id AS etiquette, us.prenom AS technicien, j.statut, j.note FROM jobs j LEFT JOIN clients c ON c.id=j.client_id LEFT JOIN users us ON us.id=j.tech_id ORDER BY j.date, j.heure"));
        if (!defined('ABE_DB_DSN')) { $b = backup_now('-export'); if ($b) { $z->addFile($b, 'base-complete.sqlite'); } }
        $z->addFromString('LISEZMOI.txt', "Données de " . setting('co_nom') . " exportées le " . date('Y-m-d H:i') . ".\nLes fichiers CSV s'ouvrent dans Excel (séparateur point-virgule).\nbase-complete.sqlite contient toute la base (photos non incluses).\n");
        $z->close(); audit((int)$me['id'], 'export des données');
        header('Content-Type: application/zip'); header('Content-Disposition: attachment; filename="abe-donnees-' . date('Y-m-d') . '.zip"'); header('Content-Length: ' . filesize($tmp));
        readfile($tmp); @unlink($tmp); exit;

    case 'import':
        $me = auth('admin');
        $rows = is_array($IN['rows'] ?? null) ? array_slice($IN['rows'], 0, 3000) : [];
        if (!$rows) fail('Aucune ligne à importer.');
        $res = ['clients' => 0, 'appareils' => 0, 'historique' => 0, 'ignorees' => 0, 'erreurs' => []];
        $nextLabel = function () { $m = (int)val("SELECT MAX(CAST(substr(id,5) AS INTEGER)) FROM labels"); return sprintf('ABE-%04d', max($m, 999) + 1); };
        $date = function ($v) { $v = trim((string)$v); if ($v === '') return null; if (preg_match('/^\d{4}-\d{2}-\d{2}/', $v)) return substr($v, 0, 10); if (preg_match('#^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$#', $v, $m)) return sprintf('%04d-%02d-%02d', $m[3], $m[2], $m[1]); if (is_numeric($v) && $v > 20000 && $v < 80000) return date('Y-m-d', (int)(((float)$v - 25569) * 86400)); $t = strtotime($v); return $t ? date('Y-m-d', $t) : null; };
        db()->beginTransaction();
        foreach ($rows as $i => $r) {
            $g = fn($k, $max = 120) => clean($r[$k] ?? '', $max);
            $nom = $g('nom', 80); if ($nom === '') { $res['ignorees']++; continue; }
            $tel = $g('tel', 30);
            $cid = (int)val('SELECT id FROM clients WHERE lower(nom)=lower(?) AND COALESCE(tel,\'\')=?', [$nom, $tel]);
            if (!$cid) { q('INSERT INTO clients(nom,tel,courriel,rue,quartier,acces,notes,consent_sms,created) VALUES(?,?,?,?,?,?,?,?,?)', [$nom, $tel, $g('courriel'), $g('rue'), $g('quartier', 60), $g('acces', 300), $g('notes', 1000), isset($r['consent_sms']) && in_array(mb_strtolower(trim((string)$r['consent_sms'])), ['0', 'non', 'no', 'false'], true) ? 0 : 1, now_ms()]); $cid = (int)db()->lastInsertId(); $res['clients']++; }
            if ($g('type') === '' && $g('marque') === '' && $g('etiquette') === '') continue;
            $lab = strtoupper($g('etiquette', 12)); if ($lab !== '' && preg_match('/^\d{1,4}$/', $lab)) $lab = sprintf('ABE-%04d', (int)$lab);
            if ($lab === '' || !preg_match('/^ABE-\d{4}$/', $lab)) $lab = $nextLabel();
            if (one('SELECT id FROM units WHERE id=?', [$lab])) { $res['erreurs'][] = 'Ligne ' . ($i + 2) . ' : l’étiquette ' . $lab . ' est déjà utilisée.'; continue; }
            q('INSERT INTO labels(id,created) VALUES(?,?) ON CONFLICT(id) DO NOTHING', [$lab, now_ms()]);
            $inst = $date($r['installe_le'] ?? '') ?: ($date($r['dernier_entretien'] ?? '') ?: today());
            $fm = (int)($r['entretien_mois'] ?? 12); $freq = in_array($fm, [6, 12, 24], true) ? $fm : 12;
            q('INSERT INTO units(id,client_id,type,marque,modele,serie,btu,refr,installed,freq,garanties,created) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)', [$lab, $cid, $g('type', 60) ?: 'Thermopompe murale', $g('marque', 40), $g('modele', 60), $g('serie', 60), (int)preg_replace('/\D/', '', (string)($r['btu'] ?? '')), $g('refr', 20), $inst, $freq, jd([['nom' => 'Compresseur', 'ans' => 10], ['nom' => 'Pièces', 'ans' => 10], ['nom' => 'Main-d’œuvre', 'ans' => 2]]), now_ms()]);
            $res['appareils']++;
            if (($le = $date($r['dernier_entretien'] ?? '')) && $le !== $inst) {
                q("INSERT INTO reports(no,unit_id,client_id,tech_id,date,start,fin,dur,type,checks,mes,parts,note,interne,reco,avant,apres,created) VALUES(?,?,?,NULL,?,'','',0,'Entretien','[]','{}','{}',?,'', 'Aucune','[]','[]',?)", ['IMP-' . substr($lab, 4) . '-' . str_replace('-', '', $le), $lab, $cid, $le, 'Entretien antérieur (historique importé).', now_ms()]);
                $res['historique']++;
            }
        }
        db()->commit();
        audit((int)$me['id'], 'import', jd(array_diff_key($res, ['erreurs' => 1])));
        out(['ok' => true, 'resultat' => $res]);

    case 'etiquettes_creer':
        $me = auth('admin');
        $n = max(1, min(200, $I('n') ?: 12)); $m = (int)val("SELECT MAX(CAST(substr(id,5) AS INTEGER)) FROM labels"); $start = max($m, 999) + 1; $ids = [];
        for ($k = 0; $k < $n; $k++) { $id = sprintf('ABE-%04d', $start + $k); q('INSERT INTO labels(id,created) VALUES(?,?) ON CONFLICT(id) DO NOTHING', [$id, now_ms()]); $ids[] = $id; }
        audit((int)$me['id'], 'étiquettes créées', $ids[0] . ' à ' . end($ids));
        out(['ok' => true, 'ids' => $ids]);

    case 'passer_en_reel':
        $me = auth('admin');
        if (setting('demo') !== '1') fail('Le système est déjà en mode réel.');
        if ($P('confirm', 20) !== 'EFFACER') fail('Tapez EFFACER pour confirmer.');
        $pin = $P('pin', 8); if (!preg_match('/^\d{4}$/', $pin) || $pin === '0000') fail('Choisissez un nouveau NIP de 4 chiffres (pas 0000).');
        $pr = $P('prenom', 40); $nm = $P('nom', 40); if (!$pr) fail('Indiquez votre prénom.');
        backup_now('-avant-reel');
        db()->beginTransaction();
        foreach (['typing', 'messages', 'notifs', 'reports', 'quotes', 'invoices', 'requests', 'reminders', 'clock', 'stock', 'jobs', 'units', 'labels', 'clients', 'comms', 'ratelimit'] as $t) db()->exec("DELETE FROM $t");
        q('DELETE FROM push_subs WHERE user_id<>?', [$me['id']]); q('DELETE FROM tokens WHERE user_id<>?', [$me['id']]); q('DELETE FROM users WHERE id<>?', [$me['id']]);
        q('UPDATE users SET prenom=?, nom=?, pin_hash=?, fails=0, lock_until=0 WHERE id=?', [$pr, $nm, password_hash($pin, PASSWORD_DEFAULT), $me['id']]);
        setting('demo', '0'); setting('prix_a_verifier', '1'); q("DELETE FROM settings WHERE k LIKE 'cid\\_%' ESCAPE '\\'");
        db()->commit();
        audit((int)$me['id'], 'passage en mode réel');
        out(['ok' => true]);

    case 'prix_verifies':
        auth('admin'); setting('prix_a_verifier', '0'); bump(); out(['ok' => true]);

    default:
        fail('Action inconnue.', 404);
    }
} catch (Throwable $e) {
    if (db()->inTransaction()) db()->rollBack();
    error_log('ABE API: ' . $e->getMessage() . ' @' . $e->getLine());
    fail('Erreur du serveur. Réessayez dans un instant.', 500);
}

/* ---------- mises en forme ---------- */
function report_out(array $r, bool $office = false): array {
    $parts = [];
    foreach (jdec($r['parts']) as $pid => $qty) { $n = val('SELECT nom FROM catalog WHERE id=?', [(int)$pid]); if ($n) $parts[$n] = (float)$qty; }
    $c = $r['client_id'] ? one('SELECT nom, quartier FROM clients WHERE id=?', [$r['client_id']]) : null;
    $u = $r['unit_id'] ? one('SELECT type, marque, modele, serie FROM units WHERE id=?', [$r['unit_id']]) : null;
    return ['id' => (int)$r['id'], 'no' => $r['no'], 'date' => $r['date'], 'start' => $r['start'], 'end' => $r['fin'], 'dur' => (int)$r['dur'], 'tech' => $r['tech_id'] ? user_name((int)$r['tech_id']) : 'ABE', 'tech_id' => (int)$r['tech_id'],
        'unit' => $r['unit_id'], 'site' => $c['nom'] ?? '', 'quartier' => $c['quartier'] ?? '', 'client_id' => (int)$r['client_id'], 'u' => $u, 'type' => $r['type'], 'checks' => jdec($r['checks']), 'mes' => jdec($r['mes'], new stdClass()), 'parts' => $parts ?: new stdClass(),
        'note' => $r['note'], 'interne' => $r['interne'], 'reco' => $r['reco'], 'sig' => photo_url($r['sig']), 'note5' => $r['note5'] ? (int)$r['note5'] : 0, 'avant' => photos_urls(jdec($r['avant'])), 'apres' => photos_urls(jdec($r['apres'])),
        'facture_id' => $r['facture_id'] ? (int)$r['facture_id'] : null, 'synced' => true, 'created' => (int)$r['created']];
}
function quote_out(array $x, bool $office = false): array {
    $c = $x['client_id'] ? one('SELECT nom, quartier FROM clients WHERE id=?', [$x['client_id']]) : null;
    return ['id' => (int)$x['id'], 'no' => $x['no'], 'date' => $x['date'], 'unit' => $x['unit_id'], 'site' => $c['nom'] ?? '', 'quartier' => $c['quartier'] ?? '', 'client_id' => (int)$x['client_id'], 'tech' => $x['tech_id'] ? user_name((int)$x['tech_id']) : '',
        'lines' => jdec($x['lines']), 'note' => $x['note'], 'sub' => (float)$x['sub'], 'tps' => (float)$x['tps'], 'tvq' => (float)$x['tvq'], 'total' => (float)$x['total'], 'sig' => photo_url($x['sig']), 'signed' => (bool)$x['sig'], 'statut' => $x['statut'], 'signed_by' => $x['signed_by'] ?? null, 'signed_at' => isset($x['signed_at']) ? (int)$x['signed_at'] : null, 'lien' => '/qrcode/f/?t=' . doc_token('quotes', $x),
        'courriel' => $x['client_id'] ? val('SELECT courriel FROM clients WHERE id=?', [$x['client_id']]) : null, 'tel' => $x['client_id'] ? val('SELECT tel FROM clients WHERE id=?', [$x['client_id']]) : null];
}
function invoice_out(array $x): array {
    $c = $x['client_id'] ? one('SELECT nom, quartier, rue, tel, courriel FROM clients WHERE id=?', [$x['client_id']]) : null;
    return ['id' => (int)$x['id'], 'no' => $x['no'], 'date' => $x['date'], 'echeance' => $x['echeance'], 'client' => $c, 'client_id' => (int)$x['client_id'], 'report_id' => $x['report_id'] ? (int)$x['report_id'] : null,
        'lines' => jdec($x['lines']), 'sub' => (float)$x['sub'], 'tps' => (float)$x['tps'], 'tvq' => (float)$x['tvq'], 'total' => (float)$x['total'], 'statut' => $x['statut'], 'paid_at' => $x['paid_at'], 'mode' => $x['mode'], 'note' => $x['note'] ?? null, 'tech_id' => isset($x['tech_id']) ? (int)$x['tech_id'] : null, 'lien' => '/qrcode/f/?t=' . doc_token('invoices', $x)];
}
