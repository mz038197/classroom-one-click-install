import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { classLabelOf, readStudentIdToken } from "../studentIdToken";

function token(payload: string): string {
  return `eyJhbGciOiJSUzI1NiJ9.${payload}.c2ln`;
}

function claims(o: unknown): string {
  return token(Buffer.from(JSON.stringify(o)).toString("base64url"));
}

describe("readStudentIdToken", () => {
  it("reads the display fields from the claims", () => {
    assert.deepEqual(
      readStudentIdToken(
        claims({
          name: " 小明 ",
          class_name: "馬公高中專題課",
          session_name: "特別保留",
          class_session_id: 9,
          login_method: "nickname",
          exp: 4070908800,
        }),
      ),
      {
        displayName: "小明",
        className: "馬公高中專題課",
        sessionName: "特別保留",
        classSessionId: 9,
        loginMethod: "nickname",
        expiresAt: "2099-01-01T00:00:00.000Z",
      },
    );
  });

  it("drops claims with the wrong type or an unknown login method", () => {
    assert.deepEqual(
      readStudentIdToken(
        claims({
          name: "",
          class_name: 7,
          class_session_id: "9",
          login_method: "github",
          exp: "soon",
        }),
      ),
      {},
    );
  });

  it("returns undefined for a missing or malformed token", () => {
    for (const raw of [
      undefined,
      "",
      "only-one-part",
      token("!!!not-base64-json!!!"),
      claims("a string, not an object"),
      claims(null),
    ]) {
      assert.equal(readStudentIdToken(raw), undefined, String(raw));
    }
  });
});

describe("classLabelOf", () => {
  it("joins the class name and the Class Session name", () => {
    assert.equal(
      classLabelOf({ className: "Demo", sessionName: "Week 1" }),
      "Demo · Week 1",
    );
    assert.equal(classLabelOf({ className: "Demo" }), "Demo");
  });

  it("is undefined when there is no name", () => {
    assert.equal(classLabelOf({}), undefined);
    assert.equal(classLabelOf(undefined), undefined);
  });
});
