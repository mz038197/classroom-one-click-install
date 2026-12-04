import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseAuthorizationCallback } from "../routerAuthorization";

const CALLBACK = "vscode://vans-coding.vans-classroom-install/oauth/callback";

describe("parseAuthorizationCallback", () => {
  it("reads code and state from the URI handler URL", () => {
    assert.deepEqual(
      parseAuthorizationCallback(`${CALLBACK}?code=abc&state=s1&iss=x`),
      { kind: "code", code: "abc", state: "s1" },
    );
  });

  it("reads a pasted browser URL with surrounding spaces", () => {
    assert.deepEqual(
      parseAuthorizationCallback(
        "  https://ai.vanscoding.com/oauth/done?code=abc&state=s1 \n",
      ),
      { kind: "code", code: "abc", state: "s1" },
    );
  });

  it("reads an OAuth error with its state", () => {
    assert.deepEqual(
      parseAuthorizationCallback(`${CALLBACK}?error=access_denied&state=s1`),
      { kind: "error", error: "access_denied", state: "s1" },
    );
  });

  it("reads an OAuth error without state", () => {
    assert.deepEqual(
      parseAuthorizationCallback(`${CALLBACK}?error=access_denied`),
      { kind: "error", error: "access_denied" },
    );
  });

  it("returns undefined for text that is not a callback URL", () => {
    for (const raw of [
      "",
      "   ",
      "not a url",
      "abc123",
      `${CALLBACK}`,
      `${CALLBACK}?code=abc`,
      `${CALLBACK}?state=s1`,
      `${CALLBACK}?code=&state=s1`,
    ]) {
      assert.equal(parseAuthorizationCallback(raw), undefined, raw);
    }
  });
});
