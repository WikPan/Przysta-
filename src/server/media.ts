import { lstat, realpath, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';

export const imageName = /^[a-f0-9]{64}\.png$/;
async function safeImage(directory: string, file: string) {
  if (!imageName.test(file)) throw Error('Invalid image');
  const root = await realpath(path.dirname(directory));
  const dir = await realpath(directory);
  if (
    path.relative(root, dir) !== path.basename(directory) ||
    (await lstat(directory)).isSymbolicLink()
  )
    throw Error('Invalid media directory');
  return path.join(dir, file);
}
export async function saveImage(directory: string, name: string, data: Buffer) {
  const target = await safeImage(directory, name);
  try {
    await writeFile(target, data, { flag: 'wx', mode: 0o600 });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    await readImage(directory, name);
  }
}
export async function readImage(directory: string, name: string) {
  const target = await safeImage(directory, name);
  const info = await lstat(target);
  if (!info.isFile() || info.nlink !== 1 || info.size > 8 * 1024 * 1024)
    throw Error('Invalid media');
  const data = await readFile(target);
  if (
    data.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
    createHash('sha256').update(data).digest('hex') + '.png' !== name
  )
    throw Error('Invalid PNG');
  return data;
}
