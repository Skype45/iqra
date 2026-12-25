<?php
if(PHP_SAPI!=='cli') exit;
require __DIR__.'/vendor/autoload.php';
Dotenv\Dotenv::createImmutable(__DIR__)->load();
$dbname=$_ENV['IQRA_DB']??'iqra_daily';
if(!preg_match('/^[a-z0-9_]+$/i',$dbname)) exit(1);
if(!isset($_ENV['IQRA_DB_USER'])){
 $admin=new PDO('mysql:host=127.0.0.1',getenv('IQRA_ADMIN')?:'root',getenv('IQRA_ADMIN_PASSWORD')?:'');
 $admin->exec("CREATE DATABASE `$dbname` CHARACTER SET utf8mb4");
 $pw=bin2hex(random_bytes(24));
 $admin->exec("CREATE USER 'iqra_daily_app'@'127.0.0.1' IDENTIFIED BY '$pw'");
 $admin->exec("GRANT SELECT, INSERT, UPDATE, DELETE, CREATE ON `$dbname`.* TO 'iqra_daily_app'@'127.0.0.1'");
 file_put_contents(__DIR__.'/.env',"\nIQRA_DB_USER=iqra_daily_app\nIQRA_DB_PASSWORD=$pw\n",FILE_APPEND);
 $_ENV['IQRA_DB_USER']='iqra_daily_app';$_ENV['IQRA_DB_PASSWORD']=$pw;
}
$db=new PDO("mysql:host=127.0.0.1;dbname=$dbname",$_ENV['IQRA_DB_USER'],$_ENV['IQRA_DB_PASSWORD']);
foreach([
 'circles (code CHAR(24) PRIMARY KEY,title VARCHAR(100),kind VARCHAR(20),goal INT,created BIGINT)',
 'participants (code CHAR(24),member BIGINT,baseline MEDIUMTEXT,contribution MEDIUMTEXT,PRIMARY KEY(code,member))',
 'reminders (id CHAR(64) PRIMARY KEY,endpoint TEXT,zone VARCHAR(80),clock CHAR(5),last_sent CHAR(10))'
] as $schema)$db->exec("CREATE TABLE IF NOT EXISTS $schema");
passthru(escapeshellarg(PHP_BINARY).' '.escapeshellarg(__DIR__.'/database/upgrade.php'),$status);
if ($status) exit($status);
echo "Schema ready\n";
passthru('node push.cjs init');
