import { describe, expect, it } from "vitest";
import {
  descriptionExcerpt,
  descriptionRanges,
  matchesDescription,
  parseDescriptionQuery,
} from "./descriptionFilter";
import type { Dataset } from "./metadata";

const dataset = (description: string | null): Dataset => ({
  id: "one",
  title: "Climate",
  description,
  doi: null,
  version: null,
  license: null,
  access: null,
  conflicts: [],
  possible_matches: [],
  sources: [],
});

describe("local description refinement", () => {
  it("matches accents, case and prefixes at word beginnings", () => {
    expect(
      descriptionRanges(
        "Alterações climáticas em Portugal",
        "alter clim",
        "all",
      ).length,
    ).toBe(2);
    expect(
      descriptionRanges("Desalterações climáticas", "alter", "all"),
    ).toEqual([]);
  });

  it("supports quoted phrases and all or any mode", () => {
    const item = "Observações de satélite sobre o clima";
    expect(parseDescriptionQuery('clima "de satélite"')).toEqual([
      "clima",
      "de satelite",
    ]);
    expect(descriptionRanges(item, 'clima "de satélite"', "all").length).toBe(
      2,
    );
    expect(descriptionRanges(item, 'clima "dados de satélite"', "all")).toEqual(
      [],
    );
    expect(
      descriptionRanges(item, 'clima "dados de satélite"', "any").length,
    ).toBe(1);
  });

  it("treats hyphens and underscores as separators and ignores invisible characters", () => {
    expect(
      descriptionRanges(
        "dados_geo\u200bgráficos e clima-risco",
        "geo risco",
        "all",
      ).length,
    ).toBe(2);
  });

  it("does not match absent descriptions and prepares highlighted excerpts", () => {
    expect(matchesDescription(dataset(null), "clima", "any")).toBe(false);
    const text = "Introdução extensa. ".repeat(20) + "Clima em Portugal.";
    const ranges = descriptionRanges(text, "clima", "all");
    const excerpt = descriptionExcerpt(text, ranges, 90);
    expect(excerpt.leading).toBe(true);
    expect(excerpt.parts.find((part) => part.highlighted)?.text).toBe("Clima");
  });

  it("keeps highlight offsets after emoji and considers all entered terms", () => {
    const text = "😀 clima em Portugal";
    const range = descriptionRanges(text, "clima", "all");
    expect(text.slice(range[0].start, range[0].end)).toBe("clima");
    expect(
      parseDescriptionQuery(
        "um dois três quatro cinco seis sete oito nove dez onze",
      ),
    ).toHaveLength(11);
  });
});
