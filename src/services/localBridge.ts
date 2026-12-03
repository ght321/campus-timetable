const API_BASE =
  import.meta.env.VITE_TIMETABLE_API_BASE || "http://127.0.0.1:3001";

let requestToken = "";

export async function bridgeApi<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const method = String(init.method || "GET").toUpperCase();
  if (method !== "GET" && !requestToken) {
    try {
      const health = await fetch(API_BASE + "/api/health", {
        cache: "no-store",
      });
      const payload = (await health.json()) as { requestToken?: unknown };
      if (typeof payload.requestToken === "string") {
        requestToken = payload.requestToken;
      }
    } catch {
      // The main request below produces the user-facing connectivity error.
    }
  }
  let response: Response;
  try {
    response = await fetch(API_BASE + path, {
      cache: "no-store",
      ...init,
      headers: {
        ...(init.headers || {}),
        ...(method !== "GET" && requestToken
          ? { "X-Campus-Token": requestToken }
          : {}),
      },
    });
  } catch {
    throw new Error(
      "无法连接本机同步服务。请确认另一个 PowerShell 窗口仍在运行 npm run sync。",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error(
      `同步服务返回了无法解析的数据（HTTP ${response.status}）。`,
    );
  }

  const record =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : {};
  if (path === "/api/health" && typeof record.requestToken === "string") {
    requestToken = record.requestToken;
  }
  if (!response.ok) {
    throw new Error(
      String(record.message || `同步服务请求失败（HTTP ${response.status}）`),
    );
  }
  return payload as T;
}

export function resetBridgeTokenForTests(): void {
  requestToken = "";
}
