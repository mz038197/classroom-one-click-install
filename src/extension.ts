import * as vscode from "vscode";
import { CATALOG_FILENAME, CourseLaneService } from "./courseLaneService";
import { detectWingetAvailable } from "./detectWinget";
import {
  confirmEnvironmentInstall,
  detectInstallPlatform,
  executeEnvironmentInstallPlan,
} from "./environmentInstallExecutor";
import { EnvironmentLaneService } from "./environmentLane";
import { resolveEditorUserDir } from "./editorUserPath";
import {
  PENDING_HOST_BYOK_STATE_KEY,
  finalizePendingHostByok,
  type PendingHostByok,
} from "./pendingHostByok";
import {
  buildRelaunchAfterQuitPlan,
  scheduleRelaunchAfterQuit,
} from "./relaunchHost";
import { createDefaultProbeRunner } from "./probeRunner";
import {
  createRouterPortalClient,
  defaultRouterBaseUrl,
} from "./routerPortalClient";
import {
  RouterLaneService,
  type RouterLaneActionResult,
} from "./routerLaneService";
import {
  RECHECK_ENVIRONMENT_COMMAND,
  RUN_INSTALL_ACTION_COMMAND,
} from "./sidebarCommands";
import { SidebarWebviewProvider } from "./sidebarWebviewProvider";
import {
  CHAT_DEFAULT_MODEL_SETTING,
  applyClassroomDefaultModel,
  restoreClassroomDefaultModel,
  type ClassroomDefaultModelPorts,
  type ClassroomDefaultModelRecord,
} from "./classroomDefaultModel";
import { copyClassroomApiKey } from "./copyClassroomApiKey";
import { copyLessonSnippet } from "./copyLessonSnippet";
import {
  clearClassroomConnectionBusyMessage,
  copyClassroomApiKeyFailureMessage,
  copyClassroomApiKeySuccessMessage,
  copyLessonSnippetFailureMessage,
  copyLessonSnippetSuccessMessage,
} from "./studentCopy";

const API_KEY_SECRET = "classroomApiKey";

const BYOK_RESTART_MESSAGE =
  "BYOK 已寫入。請重新啟動 VS Code（勿只按重載視窗），重開後新對話會自動使用 VCRouter 模型。";
const CLASSROOM_DEFAULT_MODEL_STATE_KEY = "classroomDefaultModel";
const CLEAR_RESTART_MESSAGE =
  "已清除課堂連線。請重新啟動 VS Code，變更才會穩定生效。";
const CLEAR_BUSY_RESTART_MESSAGE = clearClassroomConnectionBusyMessage();
const RESTART_ACTION = "重新啟動";
const LATER_ACTION = "稍後";

export function activate(context: vscode.ExtensionContext): void {
  const environmentLane = new EnvironmentLaneService(createDefaultProbeRunner(), {
    platform: detectInstallPlatform(),
    confirm: confirmEnvironmentInstall,
    execute: executeEnvironmentInstallPlan,
    wingetAvailable: () => detectWingetAvailable(),
  });
  const baseUrl = defaultRouterBaseUrl((key) =>
    vscode.workspace.getConfiguration().get(key),
  );
  const portalClient = createRouterPortalClient(baseUrl);

  const courseLane = new CourseLaneService({
    getApiKey: async () => context.secrets.get(API_KEY_SECRET),
    fetchRemoteYaml: (apiKey) => portalClient.fetchCourseCatalogYaml(apiKey),
  });

  const resolveUserDir = (): string =>
    resolveEditorUserDir({
      platform: process.platform,
      uriScheme: vscode.env.uriScheme,
    });

  const CLASS_LABEL_STATE_KEY = "classroomClassLabel";
  const routerLane = new RouterLaneService(portalClient, {
    baseUrl,
    openExternal: (url) => vscode.env.openExternal(vscode.Uri.parse(url)),
    resolveUserDir,
    uriScheme: vscode.env.uriScheme,
    extensionId: context.extension.id,
    secretStore: {
      get: (key) => context.secrets.get(key),
      store: (key, value) => context.secrets.store(key, value),
      delete: (key) => context.secrets.delete(key),
    },
    apiKeySecretKey: API_KEY_SECRET,
    classLabelStore: {
      get: async () => context.globalState.get<string>(CLASS_LABEL_STATE_KEY),
      set: async (label) => {
        await context.globalState.update(CLASS_LABEL_STATE_KEY, label);
      },
      clear: async () => {
        await context.globalState.update(CLASS_LABEL_STATE_KEY, undefined);
      },
    },
  });

  let catalogWatcher: vscode.FileSystemWatcher | undefined;

  const markPendingHostByok = async (): Promise<void> => {
    const pending: PendingHostByok = {
      extensionId: context.extension.id,
      userDir: resolveUserDir(),
    };
    await context.globalState.update(PENDING_HOST_BYOK_STATE_KEY, pending);
  };

  const defaultModelPorts: ClassroomDefaultModelPorts = {
    getSetting: () =>
      vscode.workspace
        .getConfiguration()
        .inspect<string>(CHAT_DEFAULT_MODEL_SETTING)?.globalValue,
    setSetting: (value) =>
      vscode.workspace
        .getConfiguration()
        .update(
          CHAT_DEFAULT_MODEL_SETTING,
          value,
          vscode.ConfigurationTarget.Global,
        ),
    getRecord: () =>
      context.globalState.get<ClassroomDefaultModelRecord>(
        CLASSROOM_DEFAULT_MODEL_STATE_KEY,
      ),
    setRecord: (record) =>
      context.globalState.update(CLASSROOM_DEFAULT_MODEL_STATE_KEY, record),
  };

  const applyDefaultModel = async (modelId: string | undefined): Promise<void> => {
    if (!modelId) {
      return;
    }
    try {
      await applyClassroomDefaultModel(defaultModelPorts, modelId);
    } catch {
      // Students can still pick VCRouter by hand; never block connect on this.
    }
  };

  const offerFullRestart = async (message: string): Promise<void> => {
    const choice = await vscode.window.showInformationMessage(
      message,
      RESTART_ACTION,
      LATER_ACTION,
    );
    if (choice !== RESTART_ACTION) {
      return;
    }
    const openPath = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    const scheduled = scheduleRelaunchAfterQuit(
      buildRelaunchAfterQuitPlan({
        platform: process.platform,
        execPath: process.execPath,
        openPath,
      }),
    );
    if (!scheduled) {
      await vscode.window.showErrorMessage(
        "無法排程自動重開，已取消退出。請手動關閉並再開 VS Code（勿只按重載視窗）。",
      );
      return;
    }
    await vscode.commands.executeCommand("workbench.action.quit");
  };

  const afterRouterAction = async (
    result: RouterLaneActionResult,
    restartMessage: string,
    markPending: boolean,
  ): Promise<void> => {
    refreshUi();
    await applyDefaultModel(result.classroomModelId);
    if (result.needsReload) {
      if (markPending) {
        await markPendingHostByok();
      }
      await offerFullRestart(restartMessage);
      return;
    }
    if (result.offerRestart) {
      await offerFullRestart(restartMessage);
    }
  };

  const provider = new SidebarWebviewProvider(
    context.extensionUri,
    courseLane,
    environmentLane,
    routerLane,
    {
      recheck: () => recheckEnvironment(),
      installSelectedEnv: () => installSelectedEnvironmentTools(),
      toggleEnv: async (toolId) => {
        environmentLane.toggleTool(toolId);
        refreshUi();
      },
      runAction: async (actionId) => {
        await courseLane.runAction(actionId);
      },
      routerSignIn: async () => {
        await routerLane.openGoogleSignIn();
        refreshUi();
      },
      routerConnect: async () => {
        const result = await routerLane.nicknameRedeemAndSetup();
        reloadCatalog();
        await afterRouterAction(result, BYOK_RESTART_MESSAGE, true);
      },
      routerRedeem: async () => {
        const result = await routerLane.redeemAndSetup();
        reloadCatalog();
        await afterRouterAction(result, BYOK_RESTART_MESSAGE, true);
      },
      routerClear: async () => {
        const confirm = await vscode.window.showWarningMessage(
          "確定清除課堂連線？將移除 VCRouter 與本機 Classroom API Key，其他模型設定不受影響。",
          { modal: true },
          "清除",
        );
        if (confirm !== "清除") {
          return;
        }
        const result = await routerLane.clearClassroomConnection();
        // Only drop pending Host rewrite after a successful clear; failures keep
        // the marker so activate can still finalize BYOK.
        if (result.needsReload) {
          await context.globalState.update(
            PENDING_HOST_BYOK_STATE_KEY,
            undefined,
          );
          try {
            await restoreClassroomDefaultModel(defaultModelPorts);
          } catch {
            // Leftover chat.defaultModel is harmless once VCRouter is gone.
          }
        }
        reloadCatalog();
        await afterRouterAction(
          result,
          result.offerRestart
            ? CLEAR_BUSY_RESTART_MESSAGE
            : CLEAR_RESTART_MESSAGE,
          false,
        );
      },
      routerCopyApiKey: async () => {
        const result = await copyClassroomApiKey({
          getSecret: (key) => context.secrets.get(key),
          writeClipboard: (text) => vscode.env.clipboard.writeText(text),
          apiKeySecretKey: API_KEY_SECRET,
        });
        if (result.ok) {
          void vscode.window.showInformationMessage(
            copyClassroomApiKeySuccessMessage(),
          );
        } else {
          void vscode.window.showErrorMessage(
            copyClassroomApiKeyFailureMessage(),
          );
        }
      },
      routerHandoffPaste: async (raw) => {
        const result = await routerLane.acceptHandoffInput(raw);
        reloadCatalog();
        await afterRouterAction(result, BYOK_RESTART_MESSAGE, true);
      },
      retryRemoteCatalog: async () => {
        reloadRemoteSession();
      },
      copySnippet: async (snippetId) => {
        const result = await copyLessonSnippet({
          snippetId,
          snippets: courseLane.getSnippets(),
          writeClipboard: (text) => vscode.env.clipboard.writeText(text),
        });
        if (result.ok) {
          void vscode.window.showInformationMessage(
            copyLessonSnippetSuccessMessage(result.title),
          );
        } else {
          void vscode.window.showErrorMessage(copyLessonSnippetFailureMessage());
        }
      },
    },
  );

  const refreshUi = (): void => {
    provider.refresh();
  };

  const reloadCatalog = (): void => {
    void courseLane.reload().then(refreshUi);
  };

  const reloadRemoteSession = (): void => {
    void (async () => {
      await courseLane.reload();
      const result = await routerLane.syncSessionModels();
      await applyDefaultModel(result.classroomModelId);
      refreshUi();
      if (result.needsReload) {
        await offerFullRestart(BYOK_RESTART_MESSAGE);
      }
    })();
  };

  const recheckEnvironment = async (): Promise<void> => {
    await environmentLane.recheck();
    refreshUi();
  };

  const installSelectedEnvironmentTools = async (): Promise<void> => {
    const result = await environmentLane.installSelected();
    refreshUi();
    if (result === "ran") {
      void vscode.window.showInformationMessage(
        "安裝流程已結束。請重開整合終端機後再按「重新檢查」。",
      );
    } else if (result === "failed") {
      const detail =
        environmentLane.getLastFailureDetail() ?? "安裝失敗";
      void vscode.window.showErrorMessage(detail);
    }
  };

  const watchCatalog = (): void => {
    catalogWatcher?.dispose();
    catalogWatcher = undefined;
    const folder = vscode.workspace.workspaceFolders?.[0];
    if (!folder) {
      return;
    }
    catalogWatcher = vscode.workspace.createFileSystemWatcher(
      new vscode.RelativePattern(folder, CATALOG_FILENAME),
    );
    catalogWatcher.onDidCreate(reloadCatalog);
    catalogWatcher.onDidChange(reloadCatalog);
    catalogWatcher.onDidDelete(reloadCatalog);
  };

  context.subscriptions.push(
    courseLane,
    {
      dispose: () => {
        catalogWatcher?.dispose();
      },
    },
    vscode.window.registerWebviewViewProvider(
      SidebarWebviewProvider.viewType,
      provider,
      { webviewOptions: { retainContextWhenHidden: true } },
    ),
    environmentLane.onDidChange(refreshUi),
    vscode.window.registerUriHandler({
      handleUri(uri: vscode.Uri): void {
        void (async () => {
          const result = await routerLane.acceptHandoffInput(
            uri.toString(true),
          );
          reloadCatalog();
          await afterRouterAction(result, BYOK_RESTART_MESSAGE, true);
          await vscode.commands.executeCommand(
            "workbench.view.extension.vansClassroomInstall",
          );
        })();
      },
    }),
    vscode.commands.registerCommand(RUN_INSTALL_ACTION_COMMAND, (actionId: string) => {
      void courseLane.runAction(actionId);
    }),
    vscode.commands.registerCommand(RECHECK_ENVIRONMENT_COMMAND, () => {
      void recheckEnvironment();
    }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => {
      watchCatalog();
      reloadCatalog();
      void recheckEnvironment();
    }),
    courseLane.onDidChange(refreshUi),
    routerLane.onDidChange(refreshUi),
  );

  watchCatalog();
  void recheckEnvironment();
  void routerLane.restoreFromSecrets().then(() => {
    reloadRemoteSession();
    refreshUi();
  });

  void (async () => {
    const pending = context.globalState.get<PendingHostByok>(
      PENDING_HOST_BYOK_STATE_KEY,
    );
    const finalized = await finalizePendingHostByok({
      pending,
      getApiKey: () => Promise.resolve(context.secrets.get(API_KEY_SECRET)),
      clearPending: () =>
        Promise.resolve(
          context.globalState.update(PENDING_HOST_BYOK_STATE_KEY, undefined),
        ),
    });
    if (finalized === "wrote") {
      void vscode.window.showInformationMessage(
        "已在啟動時寫入 Host Classroom API Key，VCRouter 模型可以使用了。",
      );
    }
  })();
}

export function deactivate(): void {
  // no-op
}
