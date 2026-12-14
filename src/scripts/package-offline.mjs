import { readFile, writeFile } from 'node:fs/promises';
const js = await readFile('dist/offline/offline.js', 'utf8');
const css = await readFile('dist/offline/offline.css', 'utf8');
const html = `<!doctype html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Przystań — lokalne karty</title><style>${css.replaceAll('</style', '<\\/style')}</style></head><body><div id="root"></div><!--PRZYSTAN_BOOTSTRAP--><script>${js.replaceAll('</script', '<\\/script')}</script></body></html>`;
await writeFile('dist/client/offline-workshop.html', html);
console.log('Samodzielna pracownia offline gotowa.');
