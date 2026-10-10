import { useSyncExternalStore } from "react";
import english from "./translations.en.json";
export type Language = "pt" | "en";
const storageKey = "ads.language";
function initialLanguage(): Language {
  try {
    return localStorage.getItem(storageKey) === "en" ? "en" : "pt";
  } catch {
    return "pt";
  }
}
let language = initialLanguage();
const listeners = new Set<() => void>();
const dictionary = new Map(Object.entries(english));
const original = new Map([...dictionary].map(([pt, en]) => [en, pt]));
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
export function useLanguage() {
  return useSyncExternalStore(subscribe, () => language);
}
export function languageName() {
  return language;
}
export function getLocale() {
  return language === "en" ? "en-GB" : "pt-PT";
}
export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next === "en" ? "en" : "pt-PT";
  try {
    localStorage.setItem(storageKey, next);
  } catch {
    /* The choice remains available for this tab. */
  }
  listeners.forEach((listener) => listener());
}
if (typeof document !== "undefined")
  document.documentElement.lang = language === "en" ? "en" : "pt-PT";
export function t<T>(value: T, ...parameters: unknown[]): T {
  if (typeof value !== "string") return value;
  let result: string = value;
  const rowError = value.match(
    /^A linha (\d+) tem um número de campos diferente do cabeçalho\.$/,
  );
  if (language === "en" && rowError)
    return t(
      "A linha {0} tem um número de campos diferente do cabeçalho.",
      rowError[1],
    ) as T;
  if (language === "en") {
    result = dictionary.get(value) ?? dictionary.get(value.trim()) ?? value;
    if (result !== value && !dictionary.has(value))
      result =
        (value.match(/^\s*/)?.[0] ?? "") +
        result +
        (value.match(/\s*$/)?.[0] ?? "");
  } else {
    result = original.get(value) ?? value;
  }
  if (parameters.length)
    result = result.replace(/\{(\d+)\}/g, (match, index) =>
      Number(index) < parameters.length
        ? String(parameters[Number(index)])
        : match,
    );
  return result as T;
}
export function LanguageSelector() {
  const current = useLanguage();
  return (
    <div
      className="language-selector"
      role="group"
      aria-label={t("Idioma da interface")}
    >
      {(
        [
          ["pt", "🇵🇹", "Português"],
          ["en", "🇬🇧", "English"],
        ] as const
      ).map(([code, flag, label]) => (
        <button
          key={code}
          type="button"
          data-language={code}
          aria-label={label}
          title={label}
          aria-pressed={current === code}
          onClick={() => setLanguage(code)}
        >
          <span aria-hidden="true">{flag}</span>
        </button>
      ))}
    </div>
  );
}
