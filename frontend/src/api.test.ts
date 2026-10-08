import { afterEach, describe, expect, it, vi } from "vitest";
import { getHealth } from "./api";

afterEach(() => vi.unstubAllGlobals());

describe("estado do serviço", () => {
  it("apresenta uma falha HTTP como erro", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("{}", { status: 503 })),
    );
    await expect(getHealth()).rejects.toThrow("contactar");
  });
  it("rejeita respostas que não cumprem o contrato", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response('{"status":true}')),
    );
    await expect(getHealth()).rejects.toThrow("inválida");
  });
  it("preserva o estado e versão devolvidos pelo serviço", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(new Response('{"status":"ok","version":"0.1.0"}')),
    );
    await expect(getHealth()).resolves.toEqual({
      status: "ok",
      version: "0.1.0",
    });
  });
});
