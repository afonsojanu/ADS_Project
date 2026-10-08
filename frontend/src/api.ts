export interface Health {
  status: string;
  version: string;
}

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const response = await fetch("/api/health", { signal });
  if (!response.ok) throw new Error("Não foi possível contactar o serviço.");
  const value: unknown = await response.json();
  if (
    typeof value !== "object" ||
    value === null ||
    !("status" in value) ||
    !("version" in value) ||
    typeof value.status !== "string" ||
    typeof value.version !== "string"
  ) {
    throw new Error("O serviço devolveu uma resposta inválida.");
  }
  return { status: value.status, version: value.version };
}
