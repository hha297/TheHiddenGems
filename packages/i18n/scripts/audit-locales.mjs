import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcLocales = join(root, 'src', 'locales');
const locales = ['en', 'vi', 'fi', 'sv'];

function flatten(obj, prefix = '') {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v)) Object.assign(out, flatten(v, key));
    else out[key] = v;
  }
  return out;
}

const namespaces = readdirSync(join(srcLocales, 'en'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => f.replace('.json', ''));

const intentionalSame = new Set([
  'common.appName',
  'common.copyrightLine',
  'auth.email',
  'auth.verificationCodePlaceholder',
  'auth.phonePlaceholder',
  'map.styles.standard',
  // Format templates shared across locales (units come from runtime).
  'places.directionsSummary',
  // Brand / contact strings kept identical on purpose.
  'marketing.footerCopyright',
  'marketing.contactEmail',
  'marketing.privacyMediaTitle',
  'social.moderationTarget_media',
  // Short Swedish forms that correctly match English.
  'common.themeSystem',
  'marketing.aboutVisionTitle',
  'social.moderationStatus',
]);

let problems = 0;
for (const ns of namespaces) {
  const en = flatten(JSON.parse(readFileSync(join(srcLocales, 'en', `${ns}.json`), 'utf8')));
  for (const loc of locales.filter((l) => l !== 'en')) {
    const file = join(srcLocales, loc, `${ns}.json`);
    if (!existsSync(file)) {
      console.log(`MISSING FILE ${loc}/${ns}`);
      problems += 1;
      continue;
    }
    const data = flatten(JSON.parse(readFileSync(file, 'utf8')));
    const missing = Object.keys(en).filter((k) => !(k in data));
    const same = Object.keys(en).filter(
      (k) =>
        data[k] === en[k] &&
        typeof en[k] === 'string' &&
        en[k].trim() &&
        !intentionalSame.has(`${ns}.${k}`),
    );
    if (missing.length || same.length) {
      console.log(`\n== ${loc}/${ns} ==`);
      if (missing.length) {
        console.log(`MISSING (${missing.length}): ${missing.join(', ')}`);
        problems += missing.length;
      }
      if (same.length) {
        console.log(`SAME_AS_EN (${same.length}): ${same.join(', ')}`);
        problems += same.length;
      }
    }
  }
}

// dist vs src for places
for (const loc of locales) {
  const src = join(srcLocales, loc, 'places.json');
  const dist = join(root, 'dist', 'locales', loc, 'places.json');
  if (!existsSync(dist)) {
    console.log(`DIST MISSING ${loc}/places.json`);
    problems += 1;
    continue;
  }
  const s = flatten(JSON.parse(readFileSync(src, 'utf8')));
  const d = flatten(JSON.parse(readFileSync(dist, 'utf8')));
  const drift = Object.keys(s).filter((k) => s[k] !== d[k]);
  if (drift.length) {
    console.log(`DIST DRIFT ${loc}/places: ${drift.slice(0, 10).join(', ')}`);
    problems += drift.length;
  }
}

if (problems === 0) console.log('\nALL_LOCALES_OK');
else console.log(`\nPROBLEMS: ${problems}`);
process.exit(problems === 0 ? 0 : 1);
