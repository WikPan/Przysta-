const config = require('js-yaml').load(
  require('node:fs').readFileSync('electron-builder.yml', 'utf8'),
);
config.directories.output = '.test-data/swap-restart';
config.extraMetadata = { version: '0.12.1', main: 'out/desktop/portable-fixture.cjs' };
config.files.push({ from: 'tests', to: 'out/desktop', filter: ['portable-fixture.cjs'] });

config.portable.artifactName = 'TestPortable.exe';
module.exports = config;
config.compression = 'store';
