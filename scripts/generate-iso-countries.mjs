import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';

const url = 'https://cdn.jsdelivr.net/npm/i18n-iso-countries@7.14.0/langs/en.json';
const outPath = path.resolve('apps/web/lib/geo/iso-countries.ts');

https
  .get(url, (res) => {
    let data = '';
    res.on('data', (chunk) => {
      data += chunk;
    });
    res.on('end', () => {
      const json = JSON.parse(data);
      const entries = Object.entries(json.countries).map(([code, value]) => {
        const names = Array.isArray(value) ? value : [value];
        const name = names[names.length - 1] || names[0];
        const aliases = names.filter((n) => n !== name);
        return {
          code,
          name,
          aliases: aliases.length ? aliases : undefined,
        };
      });
      entries.sort((a, b) => a.name.localeCompare(b.name));
      const out = `/** Bundled ISO 3166-1 country/territory names (English). Generated from i18n-iso-countries. */\nexport type IsoCountryEntry = {\n  code: string;\n  name: string;\n  officialName?: string;\n  alpha3?: string;\n  aliases?: string[];\n};\n\nexport const ISO_COUNTRIES: IsoCountryEntry[] = ${JSON.stringify(
        entries,
        null,
        2,
      )};\n`;
      fs.writeFileSync(outPath, out);
      console.log(`wrote ${entries.length} countries -> ${outPath}`);
    });
  })
  .on('error', (error) => {
    console.error(error);
    process.exit(1);
  });
