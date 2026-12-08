import { describe, expect, it } from "vitest";
import type { Source } from "./metadata";
import { preparationEligibility } from "./preparationEligibility";

const source: Source = {
  source: "zenodo",
  external_id: "42",
  title: "Teste",
  description: null,
  doi: null,
  access: "open",
  landing_urls: [],
};
const file = {
  name: "dados.csv",
  download_url: "https://zenodo.org/api/records/42/files/dados.csv/content",
  size_bytes: 100,
};

describe("elegibilidade para preparação", () => {
  it("só oferece importação direta de CSV público dentro do limite", () => {
    expect(preparationEligibility(source, file, 100).status).toBe("ready");
    expect(
      preparationEligibility(source, { ...file, size_bytes: 101 }, 100).status,
    ).toBe("blocked");
    expect(
      preparationEligibility(source, { ...file, download_url: null }, 100)
        .status,
    ).toBe("blocked");
    expect(
      preparationEligibility({ ...source, source: "openaire" }, file, 100)
        .status,
    ).toBe("blocked");
    expect(
      preparationEligibility({ ...source, access: "restricted" }, file, 100)
        .status,
    ).toBe("blocked");
  });
  it("pede verificação quando o tamanho é desconhecido", () => {
    expect(
      preparationEligibility(source, { ...file, size_bytes: null }, 100).status,
    ).toBe("review");
  });
  it("aceita TSV público e continua a rejeitar outros formatos", () => {
    expect(
      preparationEligibility(source, { ...file, name: "dados.tsv" }, 100)
        .status,
    ).toBe("ready");
    expect(
      preparationEligibility(source, { ...file, name: "dados.pdf" }, 100)
        .status,
    ).toBe("blocked");
  });
});
