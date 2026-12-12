import type { ChatLanguageModelProvider } from "./byokSetup";

/** Router `/oauth/token` answer for `openid student key`. */
export type AuthorizationCodeTokens = {
  /** The Classroom API Key. */
  access_token: string;
  token_type?: string;
  expires_in?: number;
  scope?: string;
  /** Student ID Token (JWT). Read once; never stored. */
  id_token?: string;
  /** Not stored by the extension. */
  refresh_token?: string;
};

export type ExchangeAuthorizationCodeArgs = {
  code: string;
  codeVerifier: string;
  redirectUri: string;
  clientId: string;
};

export type RouterPortalClient = {
  fetchChatLanguageModelsTemplate: (
    apiKey?: string,
  ) => Promise<ChatLanguageModelProvider[]>;
  exchangeAuthorizationCode: (
    args: ExchangeAuthorizationCodeArgs,
  ) => Promise<AuthorizationCodeTokens>;
  fetchCourseCatalogYaml: (apiKey: string) => Promise<string>;
};

export function createRouterPortalClient(baseUrl: string): RouterPortalClient {
  const root = baseUrl.replace(/\/+$/, "");

  return {
    async fetchChatLanguageModelsTemplate(apiKey?: string) {
      const headers: Record<string, string> = {};
      if (apiKey) {
        headers.Authorization = `Bearer ${apiKey}`;
      }
      const res = await fetch(`${root}/extension/chat-language-models`, {
        headers,
      });
      if (!res.ok) {
        throw new Error(`無法取得模型清單（HTTP ${res.status}）`);
      }
      const data: unknown = await res.json();
      if (!Array.isArray(data)) {
        throw new Error("模型清單格式錯誤");
      }
      return data as ChatLanguageModelProvider[];
    },

    async exchangeAuthorizationCode(args) {
      const res = await fetch(`${root}/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: args.code,
          redirect_uri: args.redirectUri,
          client_id: args.clientId,
          code_verifier: args.codeVerifier,
        }).toString(),
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as {
            error?: string;
            error_description?: string;
          };
          if (body.error_description || body.error) {
            detail = String(body.error_description || body.error);
          }
        } catch {
          // keep status
        }
        throw new Error(`無法完成連線（${detail}）`);
      }
      const data = (await res.json()) as Partial<AuthorizationCodeTokens>;
      if (typeof data.access_token !== "string" || !data.access_token) {
        throw new Error("無法完成連線（Router 回應缺少 Classroom API Key）");
      }
      return data as AuthorizationCodeTokens;
    },

    async fetchCourseCatalogYaml(apiKey) {
      const res = await fetch(`${root}/extension/course-catalog`, {
        headers: { Authorization: `Bearer ${apiKey}` },
      });
      if (!res.ok) {
        let detail = `HTTP ${res.status}`;
        try {
          const body = (await res.json()) as { detail?: string };
          if (body.detail) {
            detail = String(body.detail);
          }
        } catch {
          // keep status
        }
        throw new Error(detail);
      }
      const data = (await res.json()) as { course_catalog_yaml?: unknown };
      if (typeof data.course_catalog_yaml !== "string") {
        throw new Error("Course Catalog 格式錯誤");
      }
      return data.course_catalog_yaml;
    },
  };
}

export function defaultRouterBaseUrl(
  getConfig: (key: string) => unknown = () => undefined,
): string {
  const configured = getConfig("vansClassroomInstall.routerBaseUrl");
  if (typeof configured === "string" && configured.trim()) {
    return configured.trim().replace(/\/+$/, "");
  }
  return "https://ai.vanscoding.com";
}

