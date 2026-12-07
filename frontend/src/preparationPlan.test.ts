import { describe, expect, it } from "vitest";
import { metadataPreparationPlan } from "./preparationPlan";
import type { Source } from "./metadata";

describe("metadataPreparationPlan", () => {
  it("keeps a large file at the source and records the local limit", () => {
    const source: Source = {
      source: "zenodo",
      external_id: "123",
      title: "Climate data",
      description: null,
      doi: null,
      access: "open",
      landing_urls: ["https://zenodo.org/records/123"],
    };
    const plan = metadataPreparationPlan(
      source,
      {
        name: "data.csv",
        size_bytes: 50,
        download_url: "https://zenodo.org/private",
      },
      20,
    );
    expect(plan.file.declared_size_bytes).toBe(50);
    expect(plan.local_limit_bytes).toBe(20);
    expect(JSON.stringify(plan)).not.toContain("/private");
    expect(plan.scope).toContain("não foi descarregado");
  });
});
