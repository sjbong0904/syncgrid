import { test } from "node:test";
import assert from "node:assert/strict";
import { TWITCH_CLIENT_ID, buildAuthorizeUrl, parseAuthFragment } from "../../src/lib/twitch-auth.ts";

test("the sign-in link asks for the chat scopes with the implicit grant", () => {
  const url = new URL(buildAuthorizeUrl("https://syncgrid.sinizlab.com/watch", "s1"));
  assert.equal(url.origin + url.pathname, "https://id.twitch.tv/oauth2/authorize");
  assert.equal(url.searchParams.get("response_type"), "token");
  assert.equal(url.searchParams.get("client_id"), TWITCH_CLIENT_ID);
  assert.equal(url.searchParams.get("redirect_uri"), "https://syncgrid.sinizlab.com/watch");
  assert.equal(url.searchParams.get("scope"), "chat:read chat:edit user:read:emotes");
  assert.equal(url.searchParams.get("state"), "s1");
});

test("a token is taken only when the state matches", () => {
  assert.deepEqual(parseAuthFragment("#access_token=abc&scope=chat%3Aread&state=s1&token_type=bearer", "s1"), {
    type: "token",
    token: "abc",
  });
  assert.equal(parseAuthFragment("#access_token=abc&state=other", "s1").type, "error");
  assert.equal(parseAuthFragment("#access_token=abc&state=s1", null).type, "error");
});

test("a cancelled sign-in is reported, unrelated fragments are ignored", () => {
  assert.deepEqual(parseAuthFragment("#error=access_denied&error_description=x&state=s1", "s1"), {
    type: "error",
    message: "Twitch sign-in was cancelled.",
  });
  assert.equal(parseAuthFragment("#section-2", "s1"), null);
  assert.equal(parseAuthFragment("", "s1"), null);
});
