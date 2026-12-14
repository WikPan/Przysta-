import path from 'node:path';
import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 3210);
const server = await createApp({
  directory: path.resolve(process.env.DATA_DIR ?? 'data'),
  logger: true,
});
await server.app.listen({ port, host: process.env.HOST ?? '0.0.0.0' });
console.log(
  `\nPrzystań jest gotowa. Otwórz na tym komputerze http://localhost:${port}\nZaproszenia dla graczy znajdziesz w panelu „Zaproś”.\n`,
);
let closing = false;
const shutdown = async () => {
  if (closing) return;
  closing = true;
  await server.close();
  process.exit(0);
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
