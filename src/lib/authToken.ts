export async function getAuthHeaders(
  extraHeaders: Record<string, string> = {},
): Promise<Record<string, string>> {
  return { ...extraHeaders };
}
