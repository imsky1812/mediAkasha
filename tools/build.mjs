// Builds the APK with the Android SDK's own tools; no Gradle. Usage: npm run build
import { execFileSync as run } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { readApk } from './apk.mjs';
const home = process.env.USERPROFILE || process.env.HOME, sdk = process.env.ANDROID_HOME || `${process.env.LOCALAPPDATA}/Android/Sdk`, bt = `${sdk}/build-tools/36.0.0`, lib = `${sdk}/platforms/android-36/android.jar`;
const ext = `${home}/.antigravity/extensions`, found = fs.existsSync(ext) && fs.readdirSync(ext).filter((d) => d.startsWith('redhat.java')).flatMap((d) => fs.readdirSync(`${ext}/${d}/jre`).map((j) => `${ext}/${d}/jre/${j}`))[0], jdk = process.env.JAVA_HOME || found, J = (t) => `${jdk}/bin/${t}`;
const version = JSON.parse(fs.readFileSync('package.json')).version, code = version.split('.').reduce((a, b) => a * 100 + +b, 0), out = 'build', sh = (cmd, args) => run(cmd, args, { stdio: ['ignore', 'pipe', 'inherit'] }).toString();
if (!fs.readFileSync('android/java/app/akasha/MainActivity.java', 'utf8').includes(`VERSION = "${version}"`)) throw new Error('VERSION in MainActivity.java must match package.json');
fs.rmSync(out, { recursive: true, force: true }); for (const d of ['assets/www', 'gen', 'classes', 'dex']) fs.mkdirSync(`${out}/${d}`, { recursive: true });
fs.cpSync('www', `${out}/assets/www`, { recursive: true }); fs.copyFileSync('docs/research/meditation-research.md', `${out}/assets/www/research.md`);
sh(`${bt}/aapt2`, ['compile', '--dir', 'android/res', '-o', `${out}/res.zip`]);
sh(`${bt}/aapt2`, ['link', '-o', `${out}/base.apk`, '-I', lib, '--manifest', 'android/AndroidManifest.xml', '--java', `${out}/gen`, '--min-sdk-version', '26', '--target-sdk-version', '36', '--version-code', String(code), '--version-name', version, `${out}/res.zip`]);
const java = ['android/java/app/akasha/MainActivity.java', 'android/java/app/akasha/SoundService.java', 'android/java/app/akasha/Reminder.java', `${out}/gen/app/akasha/R.java`];
sh(J('javac'), ['-source', '17', '-target', '17', '-Xlint:-options', '-encoding', 'utf-8', '-classpath', lib, '-d', `${out}/classes`, ...java]);
const cls = fs.readdirSync(`${out}/classes/app/akasha`).map((f) => `${out}/classes/app/akasha/${f}`);
sh(J('java'), ['-cp', `${bt}/lib/d8.jar`, 'com.android.tools.r8.D8', '--release', '--min-api', '26', '--lib', lib, '--output', `${out}/dex`, ...cls]);
// jar, not aapt2 -A: on Windows aapt2 stores nested assets as www\js\app.js, and Android then cannot find them.
const assets = fs.readdirSync(`${out}/assets`, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join('/'));
fs.writeFileSync(`${out}/files.txt`, assets.map((f) => `-C ${out} "${f}"`).join('\n'));          // a list in a file: the names alone are longer than a Windows command may be
sh(J('jar'), ['ufM', `${out}/base.apk`, '-C', `${out}/dex`, 'classes.dex', `@${out}/files.txt`]);
sh(`${bt}/zipalign`, ['-f', '-p', '4', `${out}/base.apk`, `${out}/aligned.apk`]);
// The signing key lives outside git. Keep it: Android only installs an update signed with the same key.
const ks = 'android/signing/akasha.p12', pw = 'android/signing/password.txt';
if (!fs.existsSync(ks)) { fs.mkdirSync(path.dirname(ks), { recursive: true }); fs.writeFileSync(pw, crypto.randomBytes(18).toString('hex')); sh(J('keytool'), ['-genkeypair', '-keystore', ks, '-storetype', 'PKCS12', '-storepass:file', pw, '-alias', 'akasha', '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10950', '-dname', 'CN=Akasha']); }
fs.mkdirSync('dist', { recursive: true }); const apk = `dist/akasha-${version}.apk`;
sh(J('java'), ['-jar', `${bt}/lib/apksigner.jar`, 'sign', '--v4-signing-enabled', 'false', '--ks', ks, '--ks-pass', `file:${pw}`, '--out', apk, `${out}/aligned.apk`]);
console.log(sh(J('java'), ['-jar', `${bt}/lib/apksigner.jar`, 'verify', '--verbose', apk]).split('\n').slice(0, 5).join('\n')); const inside = readApk(apk), wrong = [...inside.keys()].filter((n) => n.includes('\\')), lost = assets.filter((f) => !inside.has(f) || !inside.get(f)().equals(fs.readFileSync(`${out}/${f}`)));
if (wrong.length || lost.length || !inside.has('classes.dex')) { fs.rmSync(apk); throw new Error(`Android could not read this APK. Bad names: ${wrong.join(', ')}. Missing: ${lost.join(', ')}`); }
console.log(`${assets.length} app files readable by Android`);
console.log(apk, (fs.statSync(apk).size / 1e6).toFixed(2), 'MB');
