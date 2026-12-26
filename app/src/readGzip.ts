export async function unpack(file: string) {
  const response = await fetch(file);
  if (!response.ok) throw new Error(response.statusText);
  const data = await response.arrayBuffer();
  // Local servers can decompress a file before delivering it.
  const header = new Uint8Array(data, 0, Math.min(2, data.byteLength));
  if (header[0] !== 0x1f || header[1] !== 0x8b) return new Response(data);
  const stream = new Blob([data])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Response(stream);
}

export async function readGzip<T>(file: string): Promise<T> {
  return (await unpack(file)).json();
}
