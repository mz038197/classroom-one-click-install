import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createRouterPortalClient } from "../routerPortalClient";

describe("createRouterPortalClient authorization code exchange", () => {
  it("POSTs a public-client form to /oauth/token without a secret", async () => {
    const original = globalThis.fetch;
    let url = "";
    let body = "";
    let contentType = "";
    let hasAuthHeader = true;
    globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
      url = String(input);
      body = String(init?.body ?? "");
      const headers = new Headers(init?.headers);
      contentType = headers.get("Content-Type") ?? "";
      hasAuthHeader = headers.has("Authorization");
      return new Response(
        JSON.stringify({
          access_token: "vcr_sk_x",
          token_type: "Bearer",
          expires_in: 3600,
          scope: "openid student key",
          refresh_token: "r",
          id_token: "a.b.c",
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;
    try {
      const client = createRouterPortalClient("https://ai.vanscoding.com/");
      const tokens = await client.exchangeAuthorizationCode({
        code: "code-1",
        codeVerifier: "verifier-1",
        redirectUri: "vscode://vans-coding.vans-classroom-install/oauth/callback",
        clientId: "vans-classroom-extension",
      });
      assert.equal(url, "https://ai.vanscoding.com/oauth/token");
      assert.equal(contentType, "application/x-www-form-urlencoded");
      assert.equal(hasAuthHeader, false);
      assert.deepEqual(Object.fromEntries(new URLSearchParams(body)), {
        grant_type: "authorization_code",
        code: "code-1",
        redirect_uri: "vscode://vans-coding.vans-classroom-install/oauth/callback",
        client_id: "vans-classroom-extension",
        code_verifier: "verifier-1",
      });
      assert.equal(tokens.access_token, "vcr_sk_x");
      assert.equal(tokens.id_token, "a.b.c");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("turns an OAuth error answer into a readable error", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          error: "invalid_grant",
          error_description: "Authorization code is invalid or expired",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } },
      )) as typeof fetch;
    try {
      const client = createRouterPortalClient("https://ai.vanscoding.com");
      await assert.rejects(
        client.exchangeAuthorizationCode({
          code: "used",
          codeVerifier: "v",
          redirectUri: "vscode://vans-coding.vans-classroom-install/oauth/callback",
          clientId: "vans-classroom-extension",
        }),
        /invalid or expired/,
      );
    } finally {
      globalThis.fetch = original;
    }
  });
});

describe("createRouterPortalClient chat-language-models", () => {
  it("sends Bearer Classroom API Key when fetching the Session Model Allowlist", async () => {
    const original = globalThis.fetch;
    let url = "";
    let auth = "";
    globalThis.fetch = (async (input: string | URL, init?: RequestInit) => {
      url = String(input);
      const headers = new Headers(init?.headers);
      auth = headers.get("Authorization") ?? "";
      return new Response(
        JSON.stringify([
          {
            name: "VCRouter",
            vendor: "customendpoint",
            models: [{ id: "ollama_cloud@mini:cloud", name: "mini" }],
          },
        ]),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as typeof fetch;
    try {
      const client = createRouterPortalClient("https://ai.vanscoding.com/");
      const models = await client.fetchChatLanguageModelsTemplate("vcr_sk_x");
      assert.equal(
        url,
        "https://ai.vanscoding.com/extension/chat-language-models",
      );
      assert.equal(auth, "Bearer vcr_sk_x");
      assert.equal(models[0]?.models?.length, 1);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("omits Authorization when fetching the Router Model Template without a Classroom API Key", async () => {
    const original = globalThis.fetch;
    let hasAuthHeader = false;
    globalThis.fetch = (async (_input: string | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      hasAuthHeader = headers.has("Authorization");
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as typeof fetch;
    try {
      const client = createRouterPortalClient("https://ai.vanscoding.com/");
      await client.fetchChatLanguageModelsTemplate();
      assert.equal(hasAuthHeader, false);
    } finally {
      globalThis.fetch = original;
    }
  });
});
