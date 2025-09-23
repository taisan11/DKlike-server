export async function readFile(path: string): Promise<ArrayBuffer> {
  return await Bun.file(path).arrayBuffer();
}

export async function writeFile(
  path: string,
  data: ArrayBuffer,
): Promise<void> {
  await Bun.write(path, data);
}

export async function deleteFile(path: string): Promise<void> {
  await Bun.file(path).delete();
}
