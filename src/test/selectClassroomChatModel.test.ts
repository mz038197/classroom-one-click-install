import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { selectClassroomChatModel } from "../selectClassroomChatModel";

describe("selectClassroomChatModel", () => {
  it("opens Chat with a VCRouter model selector", async () => {
    const calls: Array<{ command: string; args: unknown }> = [];
    const result = await selectClassroomChatModel({
      modelId: "vcr-auto",
      executeCommand: async (command, args) => {
        calls.push({ command, args });
      },
      sleep: async () => undefined,
    });
    assert.equal(result, "selected");
    assert.deepEqual(calls, [
      {
        command: "workbench.action.chat.open",
        args: { modelSelector: { vendor: "customendpoint", id: "vcr-auto" } },
      },
    ]);
  });

  it("retries while the model is not loaded yet", async () => {
    let attempts = 0;
    const result = await selectClassroomChatModel({
      modelId: "vcr-auto",
      executeCommand: async () => {
        attempts++;
        if (attempts < 3) {
          throw new Error("Language model not loaded: customendpoint/VCRouter/vcr-auto.");
        }
      },
      sleep: async () => undefined,
    });
    assert.equal(result, "selected");
    assert.equal(attempts, 3);
  });

  it("gives up after maxAttempts", async () => {
    let attempts = 0;
    const result = await selectClassroomChatModel({
      modelId: "vcr-auto",
      executeCommand: async () => {
        attempts++;
        throw new Error("No language models found matching selector");
      },
      sleep: async () => undefined,
      maxAttempts: 4,
    });
    assert.equal(result, "failed");
    assert.equal(attempts, 4);
  });

  it("skips without a model id", async () => {
    const result = await selectClassroomChatModel({
      modelId: undefined,
      executeCommand: async () => {
        throw new Error("should not run");
      },
      sleep: async () => undefined,
    });
    assert.equal(result, "skipped");
  });
});
