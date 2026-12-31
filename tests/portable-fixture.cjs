// Entry point of the disposable test launcher only. Never included in the release.
if (!process.argv.includes('--przystan-test-profile') || process.env.PRZYSTAN_DESKTOP_TEST !== '1')
  throw Error('Test profile required');
const fs = require('node:fs');
const { Readable } = require('node:stream');
const crypto = require('node:crypto');
const file = process.env.PRZYSTAN_TEST_ASSET;
const name = require('node:path').basename(file);
const tag = 'v' + name.split('-')[1];
const url = 'https://github.com/WikPan/Przysta-/releases/download/' + tag + '/' + name;
globalThis.fetch = async (input, options) => {
  if (input === 'https://api.github.com/repos/WikPan/Przysta-/releases/latest') {
    const hash = crypto.createHash('sha256');
    for await (const bytes of fs.createReadStream(file)) hash.update(bytes);
    return Response.json({
      tag_name: tag,
      draft: false,
      prerelease: false,
      assets: [
        {
          name,
          state: 'uploaded',
          digest: 'sha256:' + hash.digest('hex'),
          size: fs.statSync(file).size,
          browser_download_url: url,
        },
      ],
    });
  }
  // Do not reuse the debugger socket of the exiting Electron process on Windows.
  if (input === url) {
    const next = process.env.PRZYSTAN_TEST_RESTART_PORT;
    if (!/^\d+$/.test(next)) throw Error('Missing restart test port');
    const index = process.argv.findIndex((arg) => arg.startsWith('--remote-debugging-port='));
    process.argv[index] = '--remote-debugging-port=' + next;
  }
  if (input === url) return new Response(Readable.toWeb(fs.createReadStream(file)));
  throw Error('Unexpected request');
};
require('./main.cjs');
