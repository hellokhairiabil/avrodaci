// Reads custom properties back out of a stylesheet, on purpose without any code from scripts/.
export function cssVars(css, selector) {
  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!selectors.split(',').some(s => s.trim() === selector)) continue;
    return Object.fromEntries([...body.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
  }
  throw new Error(`no block for ${selector}`);
}
