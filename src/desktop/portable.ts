import { spawn } from 'node:child_process';
import { writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';

export function portableFile() {
  const file = process.env.PORTABLE_EXECUTABLE_FILE;
  if (
    process.platform === 'win32' &&
    file &&
    path.isAbsolute(file) &&
    path.extname(file).toLowerCase() === '.exe' &&
    path.dirname(file) === process.env.PORTABLE_EXECUTABLE_DIR
  )
    return file;
}
export async function prepareSwap(
  target: string,
  update: { file: string; hash: string },
  test: boolean,
) {
  const folder = path.dirname(update.file);
  if (path.dirname(folder) !== path.dirname(target)) throw Error('Folder aktualizacji');
  const helper = path.join(folder, 'PortableSwap.exe');
  await writeFile(helper, await readFile(path.join(__dirname, 'PortableSwap.exe')), { flag: 'wx' });
  const port = process.argv.find((v) => /^--remote-debugging-port=\d+$/.test(v));
  const args = ['--przystan-restarted=' + path.basename(folder)];
  if (test) {
    args.push('--przystan-test-profile');
    if (port) args.push(port);
  }
  const child = spawn(
    helper,
    [String(process.ppid), target, path.basename(update.file), update.hash, args.join(' ')],
    {
      cwd: folder,
      // Keep the helper alive when Windows closes Electron's child process job.
      detached: true,
      windowsHide: true,
      stdio: ['pipe', 'pipe', 'ignore'],
    },
  );
  child.stdin.on('error', () => {});
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(Error('Brak odpowiedzi')), 30000);
      child.once('error', (e) => {
        clearTimeout(timer);
        reject(e);
      });
      child.once('exit', () => {
        clearTimeout(timer);
        reject(Error('Błąd weryfikacji'));
      });
      let response = '';
      child.stdout.on('data', (chunk) => {
        response += chunk.toString();
        if (response.trim() === 'READY') {
          clearTimeout(timer);
          resolve();
        }
      });
    });
  } catch (e) {
    child.stdin.end();
    throw e;
  }
  return (ok: boolean) =>
    new Promise<void>((resolve, reject) => {
      if (child.exitCode !== null || !child.stdin.writable)
        return reject(Error('Aktualizator niedostępny.'));
      child.stdin.once('error', reject);
      if (!ok) {
        child.stdin.end();
        resolve();
        return;
      }
      const timer = setTimeout(() => reject(Error('Brak potwierdzenia podmiany.')), 10000);
      child.once('exit', () => {
        clearTimeout(timer);
        reject(Error('Aktualizator zakończył pracę.'));
      });
      let ack = '';
      child.stdout.on('data', (chunk) => {
        ack += chunk.toString();
        if (ack.trim() === 'WAITING') {
          clearTimeout(timer);
          child.unref();
          resolve();
        }
      });
      child.stdin.end('GO\n');
    });
}
export function acknowledgeStart(target: string) {
  const marker = process.argv.find((v) =>
    /^--przystan-restarted=\.Przystan-\d+\.\d+\.\d+-[a-zA-Z0-9]{6}$/.test(v),
  );
  if (marker)
    void writeFile(path.join(path.dirname(target), marker.split('=')[1], 'started'), 'ok', {
      flag: 'wx',
    }).catch(() => {});
}
