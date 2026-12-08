import { describe, expect, it } from "vitest";
import { archiveDownload, readArchive } from "./archiveCodec";

describe("portable collection archives", () => {
  it("round trips compressed archives and accepts legacy JSON", async () => {
    const data = {
      format: "ads-collection-v1",
      name: "Investigação",
      items: [],
    };
    const output = await archiveDownload(data);
    expect(output.name).toBe("ads-colecao.json.gz");
    const compressed = new File([output.blob], output.name);
    expect(await readArchive(compressed)).toEqual(data);
    const legacy = new File([JSON.stringify(data)], "antigo.json");
    expect(await readArchive(legacy)).toEqual(data);
  });

  it("rejects a compressed payload that expands beyond the limit", async () => {
    const output = await archiveDownload({ padding: "a".repeat(128_000_100) });
    const compressed = new File([output.blob], output.name);
    await expect(readArchive(compressed)).rejects.toThrow(
      "descomprimido excede 128 MB",
    );
  });
});
