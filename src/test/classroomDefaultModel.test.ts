import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyClassroomDefaultModel,
  restoreClassroomDefaultModel,
  type ClassroomDefaultModelRecord,
} from "../classroomDefaultModel";

function fakePorts(initialSetting?: string) {
  const state: {
    setting: string | undefined;
    record: ClassroomDefaultModelRecord | undefined;
  } = { setting: initialSetting, record: undefined };
  return {
    state,
    ports: {
      getSetting: () => state.setting,
      setSetting: async (value: string | undefined) => {
        state.setting = value;
      },
      getRecord: () => state.record,
      setRecord: async (record: ClassroomDefaultModelRecord | undefined) => {
        state.record = record;
      },
    },
  };
}

describe("classroom default model", () => {
  it("connect sets chat.defaultModel and clear removes it when the student had none", async () => {
    const { state, ports } = fakePorts(undefined);
    await applyClassroomDefaultModel(ports, "vcr-auto");
    assert.equal(state.setting, "vcr-auto");
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, undefined);
    assert.equal(state.record, undefined);
  });

  it("clear puts back the student's own default model", async () => {
    const { state, ports } = fakePorts("gpt-5-mini");
    await applyClassroomDefaultModel(ports, "vcr-auto");
    assert.equal(state.setting, "vcr-auto");
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, "gpt-5-mini");
  });

  it("connecting again keeps the original value to restore", async () => {
    const { state, ports } = fakePorts("gpt-5-mini");
    await applyClassroomDefaultModel(ports, "vcr-auto");
    await applyClassroomDefaultModel(ports, "ollama_cloud@mini:cloud");
    assert.equal(state.setting, "ollama_cloud@mini:cloud");
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, "gpt-5-mini");
  });

  it("clear leaves a value the student changed after connect", async () => {
    const { state, ports } = fakePorts(undefined);
    await applyClassroomDefaultModel(ports, "vcr-auto");
    state.setting = "claude-sonnet-5.5";
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, "claude-sonnet-5.5");
    assert.equal(state.record, undefined);
  });

  it("startup sync with the same model leaves a default the student picked themselves", async () => {
    const { state, ports } = fakePorts(undefined);
    await applyClassroomDefaultModel(ports, "vcr-auto");
    state.setting = "claude-sonnet-5.5";
    await applyClassroomDefaultModel(ports, "vcr-auto");
    assert.equal(state.setting, "claude-sonnet-5.5");
  });

  it("a new first Allowlist model after the student changed it remembers their value", async () => {
    const { state, ports } = fakePorts(undefined);
    await applyClassroomDefaultModel(ports, "vcr-auto");
    state.setting = "claude-sonnet-5.5";
    await applyClassroomDefaultModel(ports, "ollama_cloud@mini:cloud");
    assert.equal(state.setting, "ollama_cloud@mini:cloud");
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, "claude-sonnet-5.5");
  });

  it("clear without a prior connect changes nothing", async () => {
    const { state, ports } = fakePorts("gpt-5-mini");
    await restoreClassroomDefaultModel(ports);
    assert.equal(state.setting, "gpt-5-mini");
  });
});
