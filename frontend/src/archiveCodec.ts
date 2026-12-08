export const MAX_ARCHIVE_BYTES = 256_000_000;
export const MAX_COMPRESSED_ARCHIVE_BYTES = 160_000_000;

export async function readArchive(file: File): Promise<unknown> {
  const compressed = file.name.toLowerCase().endsWith(".gz");
  if (
    file.size > (compressed ? MAX_COMPRESSED_ARCHIVE_BYTES : MAX_ARCHIVE_BYTES)
  )
    throw new Error("O arquivo excede o limite de importação.");
  if (!compressed) return JSON.parse(await file.text());
  if (typeof DecompressionStream === "undefined") {
    throw new Error(
      "Este navegador não suporta arquivos comprimidos. Use um ficheiro JSON.",
    );
  }
  const reader = file
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > MAX_ARCHIVE_BYTES) {
        await reader.cancel();
        throw new Error("O arquivo descomprimido excede 256 MB.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

export async function archiveDownload(
  data: unknown,
): Promise<{ blob: Blob; name: string }> {
  const json = JSON.stringify(data);
  const plain = new Blob([json], { type: "application/json" });
  if (typeof CompressionStream === "undefined")
    return { blob: plain, name: "ads-colecao.json" };
  const compressed = await new Response(
    plain.stream().pipeThrough(new CompressionStream("gzip")),
  ).blob();
  return { blob: compressed, name: "ads-colecao.json.gz" };
}
