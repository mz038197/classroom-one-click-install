import { EventEmitter } from "node:events";
import {
  firstClassroomModelId,
  type ChatLanguageModelProvider,
} from "./byokSetup";
import { clearClassroomConnection } from "./clearClassroomConnection";
import {
  CLASSROOM_CHAT_LM_SECRET_KEY,
  isUnsupportedByokHost,
  toChatLmSecretInputRef,
} from "./hostLmSecret";
import { isPlainClassroomApiKey } from "./hostLmSecret";
import {
  ensureHostChatLmSecret,
  hostStateDbPath,
  isHostStateDbBusyError,
} from "./hostStateDb";
import {
  EXTENSION_OAUTH_CLIENT_ID,
  EXTENSION_OAUTH_REDIRECT_URI,
  buildAuthorizeUrl,
  createPendingAuthorization,
  parseAuthorizationCallback,
  type PendingAuthorization,
} from "./routerAuthorization";
import type { RouterPortalClient } from "./routerPortalClient";
import {
  classLabelOf,
  readStudentIdToken,
  type StudentIdentity,
} from "./studentIdToken";
import {
  classroomApiKeyReadyDetail,
  clearClassroomConnectionBusyMessage,
} from "./studentCopy";
import { writeByokFile } from "./writeByokFile";

export type RouterLaneStatus =
  | "idle"
  | "awaiting_sign_in"
  | "busy"
  | "ready"
  | "error";

export type RouterLaneView = {
  status: RouterLaneStatus;
  detail: string;
  classLabel?: string;
  expiresAt?: string;
  /** 「連線」：未連線（含失敗）時可按。 */
  canConnect: boolean;
  /** 「取消」：只在等待瀏覽器登入時。 */
  canCancel: boolean;
  /** 「貼上瀏覽器網址」欄位：只在等待瀏覽器登入時。 */
  showPasteUrl: boolean;
  canClear: boolean;
  /** Copy Classroom API Key control; only when ready with a stored key. */
  canCopyApiKey: boolean;
};

/** What the extension keeps about the connection, read from the Student ID Token. */
export type StoredClassroomConnection = StudentIdentity;

export type RouterLaneActionResult = {
  needsReload: boolean;
  /** Host Full Restart CTA without treating the action as success. */
  offerRestart?: boolean;
  /** First VCRouter model of the Session Model Allowlist — the Classroom Default Model. */
  classroomModelId?: string;
};

type OpenExternal = (url: string) => Thenable<boolean>;

const CURSOR_BLOCK_DETAIL =
  "Cursor 不支援自動 BYOK。請改用 VS Code 完成課堂連線，或至 Portal 手動設定模型與 API Key。";

const IDLE_DETAIL =
  "按「連線」後，在瀏覽器輸入邀請碼並登入，完成後會回到 VS Code 設定 BYOK。";

const AWAITING_DETAIL =
  "已開啟瀏覽器，請在登入頁完成登入。若瀏覽器沒有回到 VS Code，請把瀏覽器網址貼到下方。";

/**
 * The Router registers only the `vscode://` redirect URI (ADR 0019), so other
 * builds such as VS Code Insiders always finish with the pasted URL.
 */
const AWAITING_PASTE_ONLY_DETAIL =
  "已開啟瀏覽器，請在登入頁完成登入。這個版本的 VS Code 不會自動回到編輯器，登入完成後請把瀏覽器網址貼到下方。";

const WRONG_URL_DETAIL =
  "這不是登入完成後的網址。請在瀏覽器登入完成後，複製網址列中含 code= 的完整網址再貼上。";

const STATE_MISMATCH_DETAIL =
  "這個網址不屬於這次連線。請在這次開啟的瀏覽器頁面完成登入，再貼上該頁的網址。";

const NO_PENDING_DETAIL =
  "目前沒有等待中的連線（可能已取消或逾時）。請再按「連線」。";

/** The browser sign-in wait ends after 10 minutes (ADR 0019). */
const SIGN_IN_WAIT_MS = 10 * 60 * 1000;

const TIMEOUT_DETAIL = "等待登入逾時，已停止連線。要再試一次請按「連線」。";

function defaultStartTimer(onTimeout: () => void, ms: number): () => void {
  const handle = setTimeout(onTimeout, ms);
  handle.unref?.();
  return () => clearTimeout(handle);
}

const CANCELLED_DETAIL = "連線已取消。要再試一次請按「連線」。";

export class RouterLaneService {
  private readonly emitter = new EventEmitter();
  private pending: PendingAuthorization | undefined;
  private stopWaitTimer: (() => void) | undefined;
  private status: RouterLaneStatus = "idle";
  private detail = IDLE_DETAIL;
  /** Student ID Token fields of the current connection, for display. */
  private identity: StudentIdentity | undefined;
  private readonly unsupportedHost: boolean;

  constructor(
    private readonly client: RouterPortalClient,
    private readonly options: {
      baseUrl: string;
      openExternal: OpenExternal;
      resolveUserDir: () => string;
      uriScheme: string;
      extensionId: string;
      secretStore: {
        get: (key: string) => Thenable<string | undefined>;
        store: (key: string, value: string) => Thenable<void>;
        delete: (key: string) => Thenable<void>;
      };
      apiKeySecretKey?: string;
      writeByok?: (args: {
        userDir: string;
        template: ChatLanguageModelProvider[];
        apiKey: string;
      }) => Promise<
        string | { path: string; classroomModelsChanged?: boolean }
      >;
      /** Ensure Host chat.lm.secret.* row exists (promote-with-retry / encrypt fallback). */
      writeHostSecret?: (args: {
        stateDbPath: string;
        plaintext: string;
        extensionId: string;
      }) => Promise<{ hostStorageKey: string }>;
      clearByok?: typeof clearClassroomConnection;
      /** Start the browser sign-in wait timer; returns a stop function. */
      startTimer?: (onTimeout: () => void, ms: number) => () => void;
      /**
       * Persist the Class Label and the Student ID Token fields across Host
       * Full Restart (cleared with the connection). Never the token itself.
       */
      connectionStore?: {
        get: () => Thenable<StoredClassroomConnection | undefined>;
        set: (info: StoredClassroomConnection) => Thenable<void>;
        clear: () => Thenable<void>;
      };
    },
  ) {
    this.unsupportedHost = isUnsupportedByokHost(options.uriScheme);
    if (this.unsupportedHost) {
      this.status = "error";
      this.detail = CURSOR_BLOCK_DETAIL;
    }
  }

  onDidChange(listener: () => void): { dispose: () => void } {
    this.emitter.on("change", listener);
    return { dispose: () => this.emitter.off("change", listener) };
  }

  getView(): RouterLaneView {
    const blocked = this.unsupportedHost;
    const awaiting = this.status === "awaiting_sign_in";
    const classLabel = classLabelOf(this.identity);
    const expiresAt = this.identity?.expiresAt;
    return {
      status: this.status,
      detail: this.detail,
      ...(classLabel ? { classLabel } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      canConnect:
        !blocked && (this.status === "idle" || this.status === "error"),
      canCancel: !blocked && awaiting,
      showPasteUrl: !blocked && awaiting,
      canClear: !blocked && this.status === "ready",
      canCopyApiKey: !blocked && this.status === "ready",
    };
  }

  /** 「連線」：open the Router's Authorization Page and wait for the redirect. */
  async connect(): Promise<void> {
    if (this.blockIfUnsupported()) {
      return;
    }
    if (this.status === "busy" || this.status === "ready") {
      return;
    }
    const pending = createPendingAuthorization();
    this.stopTimer();
    this.pending = pending;
    this.status = "awaiting_sign_in";
    this.detail =
      (this.options.uriScheme || "").toLowerCase() === "vscode"
        ? AWAITING_DETAIL
        : AWAITING_PASTE_ONLY_DETAIL;
    const startTimer = this.options.startTimer ?? defaultStartTimer;
    this.stopWaitTimer = startTimer(() => {
      if (this.pending === pending && this.status === "awaiting_sign_in") {
        this.endWait(TIMEOUT_DETAIL);
      }
    }, SIGN_IN_WAIT_MS);
    this.emit();
    await this.options.openExternal(
      buildAuthorizeUrl(this.options.baseUrl, pending),
    );
  }

  /** 「取消」while the browser sign-in is open. */
  cancelConnect(): void {
    if (this.status !== "awaiting_sign_in") {
      return;
    }
    this.endWait(CANCELLED_DETAIL);
  }

  /**
   * The redirect back from the Authorization Page: from the URI handler, or a
   * browser URL the student pasted. Both take this same path.
   */
  async acceptCallbackUrl(raw: string): Promise<RouterLaneActionResult> {
    if (this.blockIfUnsupported()) {
      return { needsReload: false };
    }
    const callback = parseAuthorizationCallback(raw);
    const pending = this.pending;
    if (!callback) {
      if (this.status === "awaiting_sign_in") {
        this.detail = WRONG_URL_DETAIL;
        this.emit();
      }
      return { needsReload: false };
    }
    if (!pending || this.status !== "awaiting_sign_in") {
      if (this.status !== "busy" && this.status !== "ready") {
        this.status = "error";
        this.detail = NO_PENDING_DETAIL;
        this.emit();
      }
      return { needsReload: false };
    }
    // An error callback without state also lands here: anyone can craft such a
    // URL, so it must not end this connection.
    if (callback.state !== pending.state) {
      // Keep waiting: a stray or stale redirect must not end this connection.
      this.detail = STATE_MISMATCH_DETAIL;
      this.emit();
      return { needsReload: false };
    }
    if (callback.kind !== "code") {
      // access_denied or any other OAuth error: the student did not finish.
      this.endWait(CANCELLED_DETAIL);
      return { needsReload: false };
    }
    this.stopTimer();
    this.pending = undefined;
    this.status = "busy";
    this.detail = "連線中…";
    this.emit();
    try {
      const tokens = await this.client.exchangeAuthorizationCode({
        code: callback.code,
        codeVerifier: pending.codeVerifier,
        redirectUri: EXTENSION_OAUTH_REDIRECT_URI,
        clientId: EXTENSION_OAUTH_CLIENT_ID,
      });
      const identity = readStudentIdToken(tokens.id_token) ?? {};
      const sessionModels = await this.fetchSessionModelsOrSkip(
        tokens.access_token,
      );
      return await this.applyConnection(
        tokens.access_token,
        identity,
        sessionModels,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      this.status = "error";
      this.detail = message;
      this.emit();
      return { needsReload: false };
    }
  }

  async clearClassroomConnection(): Promise<RouterLaneActionResult> {
    if (this.blockIfUnsupported()) {
      return { needsReload: false };
    }
    this.status = "busy";
    this.detail = "清除中…";
    this.emit();
    try {
      const userDir = this.options.resolveUserDir();
      const clear = this.options.clearByok ?? clearClassroomConnection;
      await clear({
        userDir,
        stateDbPath: hostStateDbPath(userDir),
        deleteSecret: async (key) => {
          await this.options.secretStore.delete(key);
        },
        apiKeySecretKey: this.options.apiKeySecretKey,
      });
      await this.options.connectionStore?.clear();
      this.pending = undefined;
      this.identity = undefined;
      this.status = "idle";
      this.detail =
        "已清除課堂連線。請按右下角「重新啟動」；若要再連線請再按「連線」。";
      this.emit();
      return { needsReload: true };
    } catch (err) {
      this.status = "error";
      if (isHostStateDbBusyError(err)) {
        this.detail = clearClassroomConnectionBusyMessage();
        this.emit();
        return { needsReload: false, offerRestart: true };
      }
      const message = err instanceof Error ? err.message : String(err);
      this.detail = message;
      this.emit();
      return { needsReload: false };
    }
  }

  async syncSessionModels(): Promise<RouterLaneActionResult> {
    if (this.blockIfUnsupported()) {
      return { needsReload: false };
    }
    const key = await this.options.secretStore.get(this.apiKeySecretKey());
    if (!isPlainClassroomApiKey(key)) {
      return { needsReload: false };
    }
    try {
      const sessionModels = await this.client.fetchChatLanguageModelsTemplate(key);
      const write = this.options.writeByok ?? writeByokFile;
      const result = await write({
        userDir: this.options.resolveUserDir(),
        template: sessionModels,
        apiKey: toChatLmSecretInputRef(CLASSROOM_CHAT_LM_SECRET_KEY),
      });
      const changed =
        typeof result === "object" &&
        result !== null &&
        "classroomModelsChanged" in result &&
        Boolean(result.classroomModelsChanged);
      return {
        needsReload: changed,
        classroomModelId: firstClassroomModelId(sessionModels),
      };
    } catch {
      return { needsReload: false };
    }
  }

  async restoreFromSecrets(): Promise<void> {
    if (this.unsupportedHost) {
      return;
    }
    const key = await this.options.secretStore.get(this.apiKeySecretKey());
    if (isPlainClassroomApiKey(key)) {
      if (this.status === "idle") {
        this.identity = await this.options.connectionStore?.get();
        this.status = "ready";
        this.detail = classroomApiKeyReadyDetail();
        this.emit();
      }
    }
  }

  private async applyConnection(
    apiKey: string,
    identity: StudentIdentity,
    sessionModels: ChatLanguageModelProvider[] | undefined,
  ): Promise<RouterLaneActionResult> {
    const write = this.options.writeByok ?? writeByokFile;
    const userDir = this.options.resolveUserDir();
    if (sessionModels) {
      await write({
        userDir,
        template: sessionModels,
        apiKey: toChatLmSecretInputRef(CLASSROOM_CHAT_LM_SECRET_KEY),
      });
    }

    await this.options.secretStore.store(this.apiKeySecretKey(), apiKey);
    await this.options.secretStore.store(CLASSROOM_CHAT_LM_SECRET_KEY, apiKey);

    const writeHost =
      this.options.writeHostSecret ??
      ((args: {
        stateDbPath: string;
        plaintext: string;
        extensionId: string;
      }) => ensureHostChatLmSecret(args));
    await writeHost({
      stateDbPath: hostStateDbPath(userDir),
      plaintext: apiKey,
      extensionId: this.options.extensionId,
    });

    this.identity = identity;
    await this.options.connectionStore?.set(identity);
    this.status = "ready";
    this.detail = classroomApiKeyReadyDetail();
    this.emit();
    return {
      needsReload: sessionModels !== undefined,
      classroomModelId: firstClassroomModelId(sessionModels),
    };
  }

  /**
   * The Session Model Allowlist for a new key. A failed GET keeps the key and
   * skips the BYOK write (undefined).
   */
  private async fetchSessionModelsOrSkip(
    apiKey: string,
  ): Promise<ChatLanguageModelProvider[] | undefined> {
    try {
      return await this.client.fetchChatLanguageModelsTemplate(apiKey);
    } catch {
      return undefined;
    }
  }

  /** Back to not connected, with a short reason. */
  private endWait(detail: string): void {
    this.stopTimer();
    this.pending = undefined;
    this.status = "idle";
    this.detail = detail;
    this.emit();
  }

  private stopTimer(): void {
    this.stopWaitTimer?.();
    this.stopWaitTimer = undefined;
  }

  private apiKeySecretKey(): string {
    return this.options.apiKeySecretKey ?? "classroomApiKey";
  }

  private blockIfUnsupported(): boolean {
    if (!this.unsupportedHost) {
      return false;
    }
    this.status = "error";
    this.detail = CURSOR_BLOCK_DETAIL;
    this.emit();
    return true;
  }

  private emit(): void {
    this.emitter.emit("change");
  }
}
