import assert from "node:assert/strict";
import test from "node:test";
import { generateTemporaryPassword, passwordMeetsPolicy } from "../src/lib/auth/account-security";

test("temporary passwords are random, 14 characters, and satisfy the policy", () => {
  const seen = new Set<string>();
  for (let i = 0; i < 200; i += 1) {
    const password = generateTemporaryPassword();
    assert.equal(password.length, 14);
    assert.ok(passwordMeetsPolicy(password), password);
    assert.match(password, /[!@#$%*?]/);
    assert.doesNotMatch(password, /[0O1lI]/);
    seen.add(password);
  }
  assert.equal(seen.size, 200);
});

test("password policy requires length, upper, lower, and digit", () => {
  assert.equal(passwordMeetsPolicy("short1A"), false);
  assert.equal(passwordMeetsPolicy("alllowercase123"), false);
  assert.equal(passwordMeetsPolicy("ALLUPPERCASE123"), false);
  assert.equal(passwordMeetsPolicy("NoDigitsHereAtAll"), false);
  assert.equal(passwordMeetsPolicy("GoodPassword2026"), true);
});
