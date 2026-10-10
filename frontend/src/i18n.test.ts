import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getLocale, setLanguage, t } from "./i18n";
import english from "./translations.en.json";
beforeEach(() => {
  vi.stubGlobal("document", { documentElement: { lang: "pt-PT" } });
  vi.stubGlobal("localStorage", { setItem: vi.fn() });
  setLanguage("pt");
});
afterEach(() => {
  setLanguage("pt");
  vi.unstubAllGlobals();
});
test("locale, preferência e parâmetros mudam sem alterar valores interpolados", () => {
  setLanguage("en");
  expect(document.documentElement.lang).toBe("en");
  expect(localStorage.setItem).toHaveBeenCalledWith("ads.language", "en");
  expect(getLocale()).toBe("en-GB");
  expect(t("Pesquisar")).toBe("Search");
  expect(t("Selecionado: {0}", "Limpar")).toBe("Selected: Limpar");
  expect(t("__proto__")).toBe("__proto__");
  expect(t("constructor")).toBe("constructor");
  expect(t(12)).toBe(12);
  setLanguage("pt");
  expect(t("Pesquisar")).toBe("Pesquisar");
  expect(getLocale()).toBe("pt-PT");
});
test("armazenamento indisponível não impede mudar a língua nem traduzir erros guardados", () => {
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw Error("unavailable");
    },
  });
  expect(() => setLanguage("en")).not.toThrow();
  const message = t("O CSV está vazio ou não tem cabeçalho.");
  expect(message).toBe("The CSV is empty or has no header.");
  setLanguage("pt");
  expect(t(message)).toBe("O CSV está vazio ou não tem cabeçalho.");
});
test("catálogo inglês conserva todos os parâmetros dos textos", () => {
  const parameters = (s: string) => (s.match(/\{\d+\}/g) ?? []).sort();
  for (const [source, target] of Object.entries(english)) {
    expect(target.trim(), source).not.toBe("");
    expect(parameters(target), source).toEqual(parameters(source));
  }
});
