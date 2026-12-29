<?php
// Diagnostic sans donnée sensible : capacités du serveur pour l'application ABE.
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
$priv = dirname($_SERVER['DOCUMENT_ROOT'] ?? __DIR__);
$test = $priv . '/abe-data';
$canDir = is_dir($test) || @mkdir($test, 0750, true);
$canWrite = $canDir && @file_put_contents($test . '/.t', 'ok') !== false;
if ($canWrite) @unlink($test . '/.t');
$ec = false;
if (function_exists('openssl_pkey_new')) { $k = @openssl_pkey_new(['private_key_type' => OPENSSL_KEYTYPE_EC, 'curve_name' => 'prime256v1']); $ec = $k !== false; }
echo json_encode([
  'php' => PHP_VERSION,
  'pdo_sqlite' => extension_loaded('pdo_sqlite'),
  'pdo_mysql' => extension_loaded('pdo_mysql'),
  'openssl_ec' => $ec,
  'curl' => function_exists('curl_init'),
  'gd' => extension_loaded('gd'),
  'dossier_prive_ecriture' => $canWrite,
  'upload_max' => ini_get('upload_max_filesize'),
  'post_max' => ini_get('post_max_size'),
]);
