/**
 * Classroom Default Model: while connected, the user-level `chat.defaultModel`
 * points at the first VCRouter model so every new Chat conversation uses it.
 * The record remembers the student's own value so Clear can put it back.
 * VansPod follows the same rules for its own connection.
 */

export const CHAT_DEFAULT_MODEL_SETTING = "chat.defaultModel";

export type ClassroomDefaultModelRecord = {
  /** Student's value before we wrote; undefined means the setting was absent. */
  previous?: string;
  /** Value we wrote. */
  written: string;
};

export type ClassroomDefaultModelPorts = {
  getSetting: () => string | undefined;
  setSetting: (value: string | undefined) => PromiseLike<void>;
  getRecord: () => ClassroomDefaultModelRecord | undefined;
  setRecord: (record: ClassroomDefaultModelRecord | undefined) => PromiseLike<void>;
};

export async function applyClassroomDefaultModel(
  ports: ClassroomDefaultModelPorts,
  modelId: string,
): Promise<void> {
  const record = ports.getRecord();
  // Already wrote this model (startup / reload sync): never re-override a student's own pick.
  if (record?.written === modelId) {
    return;
  }
  const current = ports.getSetting();
  // Still ours → keep the original value; otherwise the student's current value is the one to restore.
  const previous = record && current === record.written ? record.previous : current;
  // Record first, so a crash between the two writes still knows what to restore.
  await ports.setRecord({ previous, written: modelId });
  if (current !== modelId) {
    await ports.setSetting(modelId);
  }
}

export async function restoreClassroomDefaultModel(
  ports: ClassroomDefaultModelPorts,
): Promise<void> {
  const record = ports.getRecord();
  if (!record) {
    return;
  }
  if (ports.getSetting() === record.written) {
    await ports.setSetting(record.previous);
  }
  await ports.setRecord(undefined);
}
