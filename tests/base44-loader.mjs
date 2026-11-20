// Base44's backend uses npm: specifiers. Resolve the same installed packages
// for local tests without contacting or writing to the live application.
export function resolve(specifier, context, nextResolve) {
  const local = { "npm:@base44/sdk@0.8.59": "@base44/sdk", "npm:zod@4.6.6": "zod" }[specifier];
  return nextResolve(local || specifier, context);
}
