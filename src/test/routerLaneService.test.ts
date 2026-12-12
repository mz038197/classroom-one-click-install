import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import { CLASSROOM_CHAT_LM_SECRET_KEY } from "../hostLmSecret";
import { RouterLaneService } from "../routerLaneService";
import type { RouterPortalClient } from "../routerPortalClient";

const REDIRECT_URI = "vscode://vans-coding.vans-classroom-install/oauth/callback";

function stubClient(
  overrides: Partial<RouterPortalClient> = {},
): RouterPortalClient {
  return {
    fetchCourseCatalogYaml: async () => "actions: []\n",
    fetchChatLanguageModelsTemplate: async () => [],
    exchangeAuthorizationCode: async () => {
      throw new Error("unused");
    },
    ...overrides,
  };
}

function baseOptions(overrides: Record<string, unknown> = {}) {
  const secrets = new Map<string, string>();
  const opened: string[] = [];
  return {
    secrets,
    opened,
    options: {
      baseUrl: "https://ai.vanscoding.com",
      openExternal: async (url: string) => {
        opened.push(url);
        return true;
      },
      resolveUserDir: () => "/tmp/Code/User",
      uriScheme: "vscode",
      extensionId: "vans-coding.vans-classroom-install",
      secretStore: {
        get: async (k: string) => secrets.get(k),
        store: async (k: string, v: string) => {
          secrets.set(k, v);
        },
        delete: async (k: string) => {
          secrets.delete(k);
        },
      },
      ...overrides,
    },
  };
}

function byokOptions(overrides: Record<string, unknown> = {}) {
  return baseOptions({
    writeByok: async () => "/tmp/Code/User/chatLanguageModels.json",
    writeHostSecret: async () => ({
      hostStorageKey: "secret://chat.lm.secret.-7a55c1a5",
    }),
    ...overrides,
  });
}

function studentIdToken(claims: Record<string, unknown>): string {
  const part = (o: unknown) =>
    Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${part({ alg: "RS256", typ: "JWT" })}.${part(claims)}.c2lnbmF0dXJl`;
}

const demoClaims = {
  iss: "https://ai.vanscoding.com",
  aud: "vans-classroom-extension",
  sub: "42",
  iat: 1700000000,
  exp: 4070908800,
  name: "Ada",
  class_id: 7,
  class_name: "Demo",
  class_session_id: 9,
  session_name: "Week 1",
  login_method: "google",
};

function tokensFor(
  apiKey: string,
  claims: Record<string, unknown> = demoClaims,
) {
  return {
    access_token: apiKey,
    token_type: "Bearer",
    expires_in: 3600,
    scope: "openid student key",
    refresh_token: "refresh-should-not-be-stored",
    id_token: studentIdToken(claims),
  };
}

function memoryStore<T>(initial?: T) {
  let value: T | undefined = initial;
  return {
    read: () => value,
    store: {
      get: async () => value,
      set: async (v: T) => {
        value = v;
      },
      clear: async () => {
        value = undefined;
      },
    },
  };
}

/** Press 連線 and return the state the Authorization Page will send back. */
async function connectAndReadState(
  lane: RouterLaneService,
  opened: string[],
): Promise<string> {
  await lane.connect();
  const url = new URL(opened[opened.length - 1]!);
  return url.searchParams.get("state") ?? "";
}

function callbackUrl(params: Record<string, string>): string {
  return `${REDIRECT_URI}?${new URLSearchParams(params).toString()}`;
}

const modelsTemplate = async () => [
  { name: "VCRouter", vendor: "customendpoint", apiKey: "", models: [] },
];

describe("RouterLaneService", () => {
  it("idle shows only 連線 and no paste field", () => {
    const { options } = baseOptions();
    const lane = new RouterLaneService(stubClient(), options);
    const view = lane.getView();
    assert.equal(view.status, "idle");
    assert.equal(view.canConnect, true);
    assert.equal(view.canCancel, false);
    assert.equal(view.showPasteUrl, false);
    assert.equal(view.canClear, false);
    assert.equal(view.canCopyApiKey, false);
  });

  it("連線 opens the Authorization Page as vans-classroom-extension with PKCE and state", async () => {
    const { options, opened } = baseOptions();
    const lane = new RouterLaneService(stubClient(), options);
    await lane.connect();

    assert.equal(opened.length, 1);
    const url = new URL(opened[0]!);
    assert.equal(url.origin + url.pathname, "https://ai.vanscoding.com/oauth/authorize");
    assert.equal(url.searchParams.get("response_type"), "code");
    assert.equal(url.searchParams.get("client_id"), "vans-classroom-extension");
    assert.equal(url.searchParams.get("redirect_uri"), REDIRECT_URI);
    assert.equal(url.searchParams.get("scope"), "openid student key");
    assert.equal(url.searchParams.get("code_challenge_method"), "S256");
    assert.match(url.searchParams.get("code_challenge") ?? "", /^[A-Za-z0-9_-]{43}$/);
    assert.ok((url.searchParams.get("state") ?? "").length >= 16);

    const view = lane.getView();
    assert.equal(view.status, "awaiting_sign_in");
    assert.equal(view.canConnect, false);
    assert.equal(view.canCancel, true);
    assert.equal(view.showPasteUrl, true);
  });

  it("URI callback exchanges the code, runs BYOK Setup, and shows the Class Label", async () => {
    const exchanges: Array<Record<string, string>> = [];
    let wroteKey = "";
    let hostPlaintext = "";
    const connection = memoryStore<Record<string, unknown>>();
    const client = stubClient({
      fetchChatLanguageModelsTemplate: modelsTemplate,
      exchangeAuthorizationCode: async (args) => {
        exchanges.push(args);
        return tokensFor("vcr_sk_oauth");
      },
    });
    const { secrets, opened, options } = byokOptions({
      writeByok: async ({ apiKey }: { apiKey: string }) => {
        wroteKey = apiKey;
        return "/tmp/Code/User/chatLanguageModels.json";
      },
      writeHostSecret: async ({ plaintext }: { plaintext: string }) => {
        hostPlaintext = plaintext;
        return { hostStorageKey: "secret://chat.lm.secret.-7a55c1a5" };
      },
      connectionStore: connection.store,
    });
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    const result = await lane.acceptCallbackUrl(
      callbackUrl({ code: "code-1", state, iss: "https://ai.vanscoding.com" }),
    );

    assert.equal(exchanges.length, 1);
    const exchange = exchanges[0]!;
    assert.equal(exchange.code, "code-1");
    assert.equal(exchange.redirectUri, REDIRECT_URI);
    assert.equal(exchange.clientId, "vans-classroom-extension");
    const challenge = new URL(opened[0]!).searchParams.get("code_challenge");
    assert.equal(
      createHash("sha256").update(exchange.codeVerifier!).digest("base64url"),
      challenge,
    );

    const view = lane.getView();
    assert.equal(view.status, "ready");
    assert.equal(view.classLabel, "Demo · Week 1");
    assert.equal(view.detail, "Classroom API Key 已設定。");
    assert.equal(view.canCopyApiKey, true);
    assert.equal(view.canClear, true);
    assert.equal(view.showPasteUrl, false);
    assert.equal(connection.read()?.className, "Demo");
    assert.equal(connection.read()?.sessionName, "Week 1");
    assert.equal(wroteKey, `\${input:${CLASSROOM_CHAT_LM_SECRET_KEY}}`);
    assert.equal(secrets.get("classroomApiKey"), "vcr_sk_oauth");
    assert.equal(secrets.get(CLASSROOM_CHAT_LM_SECRET_KEY), "vcr_sk_oauth");
    assert.equal(hostPlaintext, "vcr_sk_oauth");
    assert.equal(result.needsReload, true);
    for (const stored of secrets.values()) {
      assert.doesNotMatch(stored, /refresh-should-not-be-stored|\./);
    }
  });

  it("shows a clear error for a wrong pasted URL and keeps waiting", async () => {
    let exchanged = false;
    const client = stubClient({
      exchangeAuthorizationCode: async () => {
        exchanged = true;
        return tokensFor("vcr_sk_x");
      },
    });
    const { opened, options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    await connectAndReadState(lane, opened);

    for (const wrong of [
      "https://ai.vanscoding.com/oauth/authorize?client_id=vans-classroom-extension",
      "not a url",
    ]) {
      await lane.acceptCallbackUrl(wrong);
      const view = lane.getView();
      assert.equal(exchanged, false);
      assert.equal(view.status, "awaiting_sign_in");
      assert.equal(view.showPasteUrl, true);
      assert.equal(view.canCancel, true);
      assert.match(view.detail, /網址/);
      assert.match(view.detail, /code=/);
    }
  });

  it("rejects a callback whose state does not match and does not exchange the code", async () => {
    let exchanged = false;
    const client = stubClient({
      fetchChatLanguageModelsTemplate: modelsTemplate,
      exchangeAuthorizationCode: async () => {
        exchanged = true;
        return tokensFor("vcr_sk_x");
      },
    });
    const { secrets, opened, options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);

    await lane.acceptCallbackUrl(
      callbackUrl({ code: "code-1", state: "someone-elses-state" }),
    );
    assert.equal(exchanged, false);
    assert.equal(secrets.get("classroomApiKey"), undefined);
    assert.equal(lane.getView().status, "awaiting_sign_in");
    assert.match(lane.getView().detail, /不屬於這次連線/);

    // The real redirect still completes the connection.
    await lane.acceptCallbackUrl(callbackUrl({ code: "code-2", state }));
    assert.equal(exchanged, true);
    assert.equal(lane.getView().status, "ready");
  });

  it("rejects a callback when no connection is waiting", async () => {
    let exchanged = false;
    const client = stubClient({
      exchangeAuthorizationCode: async () => {
        exchanged = true;
        return tokensFor("vcr_sk_x");
      },
    });
    const { options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    await lane.acceptCallbackUrl(callbackUrl({ code: "code-1", state: "s" }));
    assert.equal(exchanged, false);
    assert.equal(lane.getView().status, "error");
    assert.equal(lane.getView().canConnect, true);
    assert.match(lane.getView().detail, /再按「連線」/);
  });

  it("access_denied from the Authorization Page shows 連線已取消 and returns to not connected", async () => {
    const { opened, options } = byokOptions();
    const lane = new RouterLaneService(stubClient(), options);
    const state = await connectAndReadState(lane, opened);
    await lane.acceptCallbackUrl(callbackUrl({ error: "access_denied", state }));
    const view = lane.getView();
    assert.equal(view.status, "idle");
    assert.equal(view.canConnect, true);
    assert.equal(view.showPasteUrl, false);
    assert.equal(view.canCancel, false);
    assert.match(view.detail, /連線已取消/);
  });

  it("取消 returns to not connected and a later redirect does not connect", async () => {
    let exchanged = false;
    const client = stubClient({
      exchangeAuthorizationCode: async () => {
        exchanged = true;
        return tokensFor("vcr_sk_x");
      },
    });
    const { opened, options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);

    lane.cancelConnect();
    assert.equal(lane.getView().status, "idle");
    assert.equal(lane.getView().canConnect, true);
    assert.equal(lane.getView().showPasteUrl, false);
    assert.match(lane.getView().detail, /連線已取消/);

    await lane.acceptCallbackUrl(callbackUrl({ code: "code-1", state }));
    assert.equal(exchanged, false);
    assert.notEqual(lane.getView().status, "ready");
  });

  it("ends the wait after 10 minutes and a later redirect does not connect", async () => {
    const timers: Array<{ ms: number; fire: () => void; cancelled: boolean }> =
      [];
    let exchanged = false;
    const client = stubClient({
      exchangeAuthorizationCode: async () => {
        exchanged = true;
        return tokensFor("vcr_sk_x");
      },
    });
    const { opened, options } = byokOptions({
      startTimer: (fire: () => void, ms: number) => {
        const timer = { ms, fire, cancelled: false };
        timers.push(timer);
        return () => {
          timer.cancelled = true;
        };
      },
    });
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    assert.equal(timers.length, 1);
    assert.equal(timers[0]!.ms, 10 * 60 * 1000);

    timers[0]!.fire();
    assert.equal(lane.getView().status, "idle");
    assert.equal(lane.getView().canConnect, true);
    assert.equal(lane.getView().showPasteUrl, false);
    assert.match(lane.getView().detail, /逾時/);

    await lane.acceptCallbackUrl(callbackUrl({ code: "code-1", state }));
    assert.equal(exchanged, false);
  });

  it("stops the wait timer when the student cancels", async () => {
    const timers: Array<{ cancelled: boolean }> = [];
    const { opened, options } = byokOptions({
      startTimer: () => {
        const timer = { cancelled: false };
        timers.push(timer);
        return () => {
          timer.cancelled = true;
        };
      },
    });
    const lane = new RouterLaneService(stubClient(), options);
    await connectAndReadState(lane, opened);
    lane.cancelConnect();
    assert.equal(timers[0]!.cancelled, true);
  });

  it("a pasted browser URL completes the connection like the URI handler", async () => {
    const client = stubClient({
      fetchChatLanguageModelsTemplate: modelsTemplate,
      exchangeAuthorizationCode: async ({ code }) => {
        assert.equal(code, "pasted-code");
        return tokensFor("vcr_sk_paste");
      },
    });
    const { secrets, opened, options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    const result = await lane.acceptCallbackUrl(
      `  ${callbackUrl({ code: "pasted-code", state })}\n`,
    );
    assert.equal(lane.getView().status, "ready");
    assert.equal(lane.getView().classLabel, "Demo · Week 1");
    assert.equal(secrets.get("classroomApiKey"), "vcr_sk_paste");
    assert.equal(result.needsReload, true);
  });

  it("shows the Router error when the code exchange fails and lets the student connect again", async () => {
    const client = stubClient({
      exchangeAuthorizationCode: async () => {
        throw new Error("無法完成連線（invalid_grant）");
      },
    });
    const { secrets, opened, options } = byokOptions();
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    await lane.acceptCallbackUrl(callbackUrl({ code: "used", state }));
    assert.equal(lane.getView().status, "error");
    assert.equal(lane.getView().canConnect, true);
    assert.equal(lane.getView().showPasteUrl, false);
    assert.match(lane.getView().detail, /invalid_grant/);
    assert.equal(secrets.get("classroomApiKey"), undefined);
  });

  it("stores the Student ID Token fields, not the token, and restores the Class Label after Host Full Restart", async () => {
    const connection = memoryStore<Record<string, unknown>>();
    const client = stubClient({
      fetchChatLanguageModelsTemplate: modelsTemplate,
      exchangeAuthorizationCode: async () =>
        tokensFor("vcr_sk_label", {
          ...demoClaims,
          name: "小明",
          class_name: "馬公高中專題課",
          session_name: "特別保留",
          login_method: "nickname",
        }),
    });
    const { secrets, opened, options } = byokOptions({
      connectionStore: connection.store,
    });
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    await lane.acceptCallbackUrl(callbackUrl({ code: "c", state }));

    const stored = connection.read();
    assert.deepEqual(stored, {
      displayName: "小明",
      className: "馬公高中專題課",
      sessionName: "特別保留",
      classSessionId: 9,
      loginMethod: "nickname",
      expiresAt: "2099-01-01T00:00:00.000Z",
    });
    assert.doesNotMatch(
      JSON.stringify(stored),
      /eyJ|refresh-should-not-be-stored|vcr_sk_/,
    );

    // Host Full Restart: a new service reads the key and the stored fields.
    const restart = byokOptions({ connectionStore: connection.store });
    restart.secrets.set("classroomApiKey", secrets.get("classroomApiKey")!);
    const restored = new RouterLaneService(client, restart.options);
    await restored.restoreFromSecrets();
    assert.equal(restored.getView().status, "ready");
    assert.equal(restored.getView().classLabel, "馬公高中專題課 · 特別保留");
    assert.equal(restored.getView().detail, "Classroom API Key 已設定。");
    assert.equal(restored.getView().canCopyApiKey, true);
  });
  it("restores ready detail without exposing Classroom API Key prefix", async () => {
    const { secrets, options } = baseOptions();
    secrets.set("classroomApiKey", "vcr_sk_7053fdeadbeef");
    const lane = new RouterLaneService(stubClient(), options);
    await lane.restoreFromSecrets();
    assert.equal(lane.getView().status, "ready");
    assert.equal(lane.getView().detail, "Classroom API Key 已設定。");
    assert.equal(lane.getView().canCopyApiKey, true);
    assert.doesNotMatch(lane.getView().detail, /vcr_sk_/);
  });

  it("clears persisted Class Label with Clear Classroom Connection", async () => {
    const connection = memoryStore<Record<string, unknown>>({
      className: "Demo",
      sessionName: "Week 1",
    });
    const { secrets, options } = baseOptions({
      clearByok: async () => {
        secrets.delete("classroomApiKey");
        return { modelsPath: "/tmp/Code/User/chatLanguageModels.json" };
      },
      connectionStore: connection.store,
    });
    secrets.set("classroomApiKey", "vcr_sk_x");
    const lane = new RouterLaneService(stubClient(), options);
    await lane.restoreFromSecrets();
    assert.equal(lane.getView().classLabel, "Demo · Week 1");

    await lane.clearClassroomConnection();
    assert.equal(lane.getView().classLabel, undefined);
    assert.equal(connection.read(), undefined);
  });

  it("clears classroom connection and resets to idle", async () => {
    let cleared = false;
    const { secrets, options } = baseOptions({
      clearByok: async () => {
        cleared = true;
        secrets.delete("classroomApiKey");
        return { modelsPath: "/tmp/Code/User/chatLanguageModels.json" };
      },
    });
    secrets.set("classroomApiKey", "vcr_sk_x");
    const lane = new RouterLaneService(stubClient(), options);
    await lane.restoreFromSecrets();
    assert.equal(lane.getView().status, "ready");
    assert.equal(lane.getView().canClear, true);
    assert.equal(lane.getView().canCopyApiKey, true);

    const result = await lane.clearClassroomConnection();
    assert.equal(cleared, true);
    assert.equal(lane.getView().status, "idle");
    assert.equal(lane.getView().canClear, false);
    assert.equal(lane.getView().canCopyApiKey, false);
    assert.equal(result.needsReload, true);
  });

  it("maps Host DB busy on clear to student copy and offerRestart", async () => {
    const { secrets, options } = baseOptions({
      clearByok: async () => {
        throw new Error("database is locked");
      },
    });
    secrets.set("classroomApiKey", "vcr_sk_x");
    const lane = new RouterLaneService(stubClient(), options);
    await lane.restoreFromSecrets();

    const result = await lane.clearClassroomConnection();
    assert.equal(result.needsReload, false);
    assert.equal(result.offerRestart, true);
    assert.equal(lane.getView().status, "error");
    assert.match(lane.getView().detail, /本機忙碌/);
    assert.doesNotMatch(lane.getView().detail, /database is locked/i);
  });

  it("syncSessionModels writes the Allowlist and asks restart only when models change", async () => {
    const { secrets, options } = byokOptions({
      writeByok: async () => ({
        path: "/tmp/Code/User/chatLanguageModels.json",
        classroomModelsChanged: true,
      }),
    });
    secrets.set("classroomApiKey", "vcr_sk_sync");
    let fetchedWith: string | undefined;
    const client = stubClient({
      fetchChatLanguageModelsTemplate: async (apiKey?: string) => {
        fetchedWith = apiKey;
        return [
          {
            name: "VCRouter",
            vendor: "customendpoint",
            models: [{ id: "mini", name: "mini" }],
          },
        ];
      },
    });
    const lane = new RouterLaneService(client, options);
    await lane.restoreFromSecrets();
    const result = await lane.syncSessionModels();
    assert.equal(fetchedWith, "vcr_sk_sync");
    assert.equal(result.needsReload, true);

    const { secrets: secrets2, options: options2 } = byokOptions({
      writeByok: async () => ({
        path: "/tmp/Code/User/chatLanguageModels.json",
        classroomModelsChanged: false,
      }),
    });
    secrets2.set("classroomApiKey", "vcr_sk_sync");
    const lane2 = new RouterLaneService(client, options2);
    await lane2.restoreFromSecrets();
    const unchanged = await lane2.syncSessionModels();
    assert.equal(unchanged.needsReload, false);
  });

  it("syncSessionModels returns the first VCRouter model so the default can follow the Allowlist", async () => {
    const { secrets, options } = byokOptions({
      writeByok: async () => ({
        path: "/tmp/Code/User/chatLanguageModels.json",
        classroomModelsChanged: true,
      }),
    });
    secrets.set("classroomApiKey", "vcr_sk_sync");
    const client = stubClient({
      fetchChatLanguageModelsTemplate: async () => [
        {
          name: "VCRouter",
          vendor: "customendpoint",
          models: [{ id: "ollama_cloud@mini:cloud" }, { id: "vcr-auto" }],
        },
      ],
    });
    const lane = new RouterLaneService(client, options);
    const result = await lane.syncSessionModels();
    assert.equal(result.classroomModelId, "ollama_cloud@mini:cloud");
  });

  it("syncSessionModels does not overwrite models when the Allowlist GET fails", async () => {
    let writes = 0;
    const { secrets, options } = byokOptions({
      writeByok: async () => {
        writes += 1;
        return {
          path: "/tmp/Code/User/chatLanguageModels.json",
          classroomModelsChanged: true,
        };
      },
    });
    secrets.set("classroomApiKey", "vcr_sk_sync");
    const client = stubClient({
      fetchChatLanguageModelsTemplate: async () => {
        throw new Error("無法取得模型清單（HTTP 500）");
      },
    });
    const lane = new RouterLaneService(client, options);
    await lane.restoreFromSecrets();
    const result = await lane.syncSessionModels();
    assert.equal(writes, 0);
    assert.equal(result.needsReload, false);
    assert.equal(lane.getView().status, "ready");
  });


  it("VS Code Insiders points the student to the paste field while it waits", async () => {
    const { opened, options } = baseOptions({ uriScheme: "vscode-insiders" });
    const lane = new RouterLaneService(stubClient(), options);
    await lane.connect();
    assert.equal(opened.length, 1);
    const view = lane.getView();
    assert.equal(view.status, "awaiting_sign_in");
    assert.equal(view.showPasteUrl, true);
    assert.match(view.detail, /不會自動回到/);
  });

  it("blocks Cursor: no 連線 and no Authorization Page", async () => {
    const { opened, options } = baseOptions({ uriScheme: "cursor" });
    const lane = new RouterLaneService(stubClient(), options);
    assert.equal(lane.getView().canConnect, false);
    assert.match(lane.getView().detail, /Cursor/);
    await lane.connect();
    assert.equal(opened.length, 0);
    await lane.acceptCallbackUrl(callbackUrl({ code: "c", state: "s" }));
    assert.match(lane.getView().detail, /Cursor/);
  });

  it("connect writes the Session Model Allowlist and returns the first VCRouter model", async () => {
    const calls: Array<string | undefined> = [];
    let writtenIds: unknown[] = [];
    const client = stubClient({
      fetchChatLanguageModelsTemplate: async (apiKey?: string) => {
        calls.push(apiKey);
        return [
          {
            name: "OtherRouter",
            vendor: "customendpoint",
            models: [{ id: "not-classroom" }],
          },
          {
            name: "VCRouter",
            vendor: "customendpoint",
            models: [{ id: "vcr-auto" }, { id: "ollama_cloud@mini:cloud" }],
          },
        ];
      },
      exchangeAuthorizationCode: async () => tokensFor("vcr_sk_allow"),
    });
    const { opened, options } = byokOptions({
      writeByok: async ({
        template,
      }: {
        template: Array<{ name?: string; models?: Array<{ id?: string }> }>;
      }) => {
        writtenIds = template
          .filter((p) => p.name === "VCRouter")
          .flatMap((p) => p.models?.map((m) => m.id) ?? []);
        return "/tmp/Code/User/chatLanguageModels.json";
      },
    });
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    const result = await lane.acceptCallbackUrl(
      callbackUrl({ code: "c", state }),
    );
    assert.deepEqual(calls, ["vcr_sk_allow"]);
    assert.deepEqual(writtenIds, ["vcr-auto", "ollama_cloud@mini:cloud"]);
    assert.equal(result.classroomModelId, "vcr-auto");
  });

  it("keeps the Classroom API Key and skips BYOK write when the Allowlist GET fails", async () => {
    let writes = 0;
    const client = stubClient({
      fetchChatLanguageModelsTemplate: async () => {
        throw new Error("無法取得模型清單（HTTP 500）");
      },
      exchangeAuthorizationCode: async () => tokensFor("vcr_sk_kept"),
    });
    const { secrets, opened, options } = byokOptions({
      writeByok: async () => {
        writes += 1;
        return "/tmp/Code/User/chatLanguageModels.json";
      },
    });
    const lane = new RouterLaneService(client, options);
    const state = await connectAndReadState(lane, opened);
    const result = await lane.acceptCallbackUrl(
      callbackUrl({ code: "c", state }),
    );
    assert.equal(writes, 0);
    assert.equal(secrets.get("classroomApiKey"), "vcr_sk_kept");
    assert.equal(lane.getView().status, "ready");
    assert.equal(lane.getView().classLabel, "Demo · Week 1");
    assert.equal(result.needsReload, false);
  });
});
