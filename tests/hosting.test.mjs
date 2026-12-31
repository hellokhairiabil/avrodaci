import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

// Cloudflare adds what docs/public/_headers says to a "404 Not Found" answer too. With a long cache
// there, a browser that opens the site in the middle of a deploy keeps the 404 and shows a blank page.
test('no rule tells a browser to keep an answer without asking again', () => {
  const rules = existsSync('docs/public/_headers') ? readFileSync('docs/public/_headers', 'utf8') : '';
  expect(rules).not.toMatch(/immutable|max-age=[1-9]/);
});
