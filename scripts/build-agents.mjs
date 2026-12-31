// Writes dist/AGENTS.md: how to use AVRODACI, for an AI agent that only has the files and never sees the docs site.
// The words come from src/guides.json, which the docs show too.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');

export const readGuides = () => ({
  guides: JSON.parse(read('src/guides.json')),
  components: readdirSync(new URL('src/components/', root)).filter(file => file.endsWith('.css')).map(file => file.slice(0, -4)).sort(),
  escape: read('docs/src/chapters/components/tooltip-escape.js').trim(),
});

export function agentsFile({ guides, components, escape }) {
  const missing = components.filter(name => !['use', 'avoid', 'why'].every(key => guides.components[name]?.[key]?.trim()));
  const extra = Object.keys(guides.components).filter(name => !components.includes(name));
  if (missing.length || extra.length) {
    throw new Error(`Build berhenti: src/guides.json nggak cocok sama src/components/. Belum punya use, avoid, dan why: ${missing.join(', ') || 'nggak ada'}. Nggak punya file CSS: ${extra.join(', ') || 'nggak ada'}.`);
  }

  const title = text => text[0].toUpperCase() + text.slice(1);
  const names = { principles: 'Principles', accessibility: 'Accessibility', 'ux-writing': 'UX writing' };
  const rules = Object.entries(guides.guidelines).map(([section, list]) =>
    `### ${names[section] ?? title(section)}\n\n${Object.values(list).map(({ rule, why }) => `- **${rule}.** ${why}`).join('\n')}`);
  const parts = components.map(name => {
    const { use, avoid, why } = guides.components[name];
    const script = name === 'tooltip' ? `\n\nEscape butuh script ini:\n\n\`\`\`js\n${escape}\n\`\`\`` : '';
    return `### ${title(name)}\n\n- **Pakai kalau:** ${use}\n- **Jangan kalau:** ${avoid}\n- **Kenapa:** ${why}${script}`;
  });

  return `<!-- Dibuat otomatis. Jangan diedit di sini: ubah src/guides.json, lalu npm run build. -->
# AVRODACI, aturan buat AI agent

Baca semua sebelum nulis HTML. Markup, variant, dan state tiap component ada di komentar paling atas file CSS-nya di \`src/components/\`.

## Pasang

1. CSS: \`fonts/fonts.css\`, \`dist/tokens.css\`, \`src/motion.css\`, lalu component yang dipakai.
2. \`body\`: \`background: var(--av-canvas)\`, \`color: var(--av-text)\`, \`font-family: var(--av-font-body)\`.
3. Konten masuk pakai class \`av-enter\`, lalu panggil \`enter()\` dari \`src/motion.js\`.

Semua style component ada di dalam \`@layer\`, jadi CSS-mu yang di luar \`@layer\` selalu menang. Jangan pakai reset kayak \`* { padding: 0 }\`, dan jangan atur \`button\`, \`a\`, atau \`input\` secara umum: component-nya ikut ketimpa.

## Aturan

${rules.join('\n\n')}

## Component

${parts.join('\n\n')}

## Token

Cuma token yang boleh dipakai buat warna, spacing, font, radius, shadow, dan durasi. Kegunaan tiap token, alasannya, dan background yang boleh (\`on\`) ada di \`dist/tokens.json\`, bagian \`rules\`.

## Belum ada aturannya

Pilih sendiri, tetap pakai token, dan bilang di akhir bahwa itu pilihanmu.

${guides.gaps.map(gap => `- ${gap}`).join('\n')}
`.replace(/&nbsp;/g, ' ');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try {
    const text = agentsFile(readGuides());
    mkdirSync(new URL('dist/', root), { recursive: true });
    writeFileSync(new URL('dist/AGENTS.md', root), text);
    console.log('dist/AGENTS.md sudah diperbarui');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
