import { VCROUTER_PROVIDER_MATCH } from "./hostLmSecret";

/** VS Code command that opens Chat; `modelSelector` sets the current model like a user pick. */
export const CHAT_OPEN_COMMAND = "workbench.action.chat.open";

/**
 * Switch the Chat panel to a classroom VCRouter model.
 * VS Code does not switch on its own when BYOK models appear mid-session, and a
 * restored conversation can override the remembered model after restart.
 * The command throws until the model is loaded, so retry for a while.
 */
export async function selectClassroomChatModel(options: {
  modelId: string | undefined;
  executeCommand: (command: string, args: unknown) => PromiseLike<unknown>;
  sleep?: (ms: number) => Promise<void>;
  maxAttempts?: number;
  intervalMs?: number;
}): Promise<"selected" | "skipped" | "failed"> {
  if (!options.modelId) {
    return "skipped";
  }
  const sleep =
    options.sleep ?? ((ms) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const maxAttempts = options.maxAttempts ?? 30;
  const intervalMs = options.intervalMs ?? 500;
  const args = {
    modelSelector: { vendor: VCROUTER_PROVIDER_MATCH.vendor, id: options.modelId },
  };
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await options.executeCommand(CHAT_OPEN_COMMAND, args);
      return "selected";
    } catch {
      if (attempt < maxAttempts - 1) {
        await sleep(intervalMs);
      }
    }
  }
  return "failed";
}
