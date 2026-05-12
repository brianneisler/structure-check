import { constants } from 'fs';
import { access, readFile } from 'fs/promises';

export async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

export async function readJsonFile<T = unknown>(filePath: string): Promise<null | T> {
  try {
    if (!(await fileExists(filePath))) {
      return null;
    }
    const content = await readFile(filePath, 'utf8');
    return JSON.parse(content) as T;
  } catch {
    return null;
  }
}
