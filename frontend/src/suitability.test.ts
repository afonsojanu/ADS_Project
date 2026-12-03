import { describe, expect, it } from "vitest";
import type { Source } from "./metadata";
import {
  assessSuitability,
  defaultSuitabilityNeeds,
  overallSuitability,
} from "./suitability";

const source: Source = {
  source: "zenodo",
  external_id: "42",
  title: "Observações",
  description: null,
  doi: "10.5281/zenodo.42",
  access: "open",
  license: "CC BY 4.0",
  landing_urls: [],
  distributions: [{ name: "dados.csv", access: "open" }],
};

describe("avaliação de adequação", () => {
  it("usa apenas evidência declarada e não deduz permissão de treino", () => {
    const findings = assessSuitability([source], {
      ...defaultSuitabilityNeeds,
      format: "csv",
      task: "classification",
    });
    expect(
      findings.map(({ criterion, status }) => [criterion, status]),
    ).toEqual([
      ["access", "met"],
      ["license", "met"],
      ["format", "met"],
      ["task", "review"],
    ]);
    expect(overallSuitability(findings)).toBe("review");
  });

  it("assinala dados ausentes e divergências entre fontes para revisão", () => {
    const findings = assessSuitability(
      [
        source,
        { ...source, source: "openaire", access: "restricted", license: null },
      ],
      defaultSuitabilityNeeds,
    );
    expect(findings.map(({ status }) => status)).toEqual(["review", "review"]);
    expect(overallSuitability(findings)).toBe("review");
    expect(
      assessSuitability(
        [{ ...source, access: null, license: null }],
        defaultSuitabilityNeeds,
      ).map(({ status }) => status),
    ).toEqual(["review", "review"]);
  });

  it("rejeita apenas incompatibilidades explícitas", () => {
    const findings = assessSuitability(
      [
        {
          ...source,
          access: "closed",
          distributions: [{ name: "dados.json" }],
        },
      ],
      { ...defaultSuitabilityNeeds, format: "csv" },
    );
    expect(findings.map(({ status }) => status)).toEqual([
      "unmet",
      "met",
      "unmet",
    ]);
    expect(overallSuitability(findings)).toBe("unmet");
  });
});
