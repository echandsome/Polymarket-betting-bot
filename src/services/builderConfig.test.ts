import test from "node:test";
import assert from "node:assert/strict";
import { ClobClient } from "@polymarket/clob-client";
import { BuilderType } from "@polymarket/builder-signing-sdk";
import { Wallet } from "ethers";
import { loadBuilderConfig } from "./builderConfig";

type ClobClientBuilderView = {
  builderConfig?: unknown;
  canBuilderAuth(): boolean;
};

const TEST_SIGNER = new Wallet(
  "0x0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
);

test("returns undefined when no builder env vars are set or only whitespace", () => {
  assert.equal(loadBuilderConfig({}), undefined);
  assert.equal(
    loadBuilderConfig({
      POLY_BUILDER_API_KEY: "   ",
      POLY_BUILDER_SECRET: "",
      POLY_BUILDER_PASSPHRASE: "\t",
      POLY_BUILDER_REMOTE_SIGNER_URL: "  ",
    }),
    undefined
  );
});

test("builds local HMAC BuilderConfig when all three credentials are provided", () => {
  const cfg = loadBuilderConfig({
    POLY_BUILDER_API_KEY: " key-123 ",
    POLY_BUILDER_SECRET: " secret-456 ",
    POLY_BUILDER_PASSPHRASE: " pass-789 ",
  });
  assert.ok(cfg);
  assert.equal(cfg.isValid(), true);
  assert.equal(cfg.getBuilderType(), BuilderType.LOCAL);
  assert.deepEqual(cfg.localBuilderCreds, {
    key: "key-123",
    secret: "secret-456",
    passphrase: "pass-789",
  });
});

test("throws when local Builder credentials are incomplete", () => {
  assert.throws(
    () =>
      loadBuilderConfig({
        POLY_BUILDER_API_KEY: "key-123",
      }),
    /POLY_BUILDER_SECRET, POLY_BUILDER_PASSPHRASE/
  );
});

test("builds remote BuilderConfig when HTTPS remote signer URL is provided", () => {
  const cfg = loadBuilderConfig({
    POLY_BUILDER_REMOTE_SIGNER_URL: "https://signer.example.com/sign",
    POLY_BUILDER_REMOTE_SIGNER_TOKEN: "tok-abc",
  });
  assert.ok(cfg);
  assert.equal(cfg.isValid(), true);
  assert.equal(cfg.getBuilderType(), BuilderType.REMOTE);
  assert.deepEqual(cfg.remoteBuilderConfig, {
    url: "https://signer.example.com/sign",
    token: "tok-abc",
  });
});

test("prefers remote signer when both remote URL and local credentials are provided", () => {
  const cfg = loadBuilderConfig({
    POLY_BUILDER_REMOTE_SIGNER_URL: "https://signer.example.com/sign",
    POLY_BUILDER_API_KEY: "key-123",
    POLY_BUILDER_SECRET: "secret-456",
    POLY_BUILDER_PASSPHRASE: "pass-789",
  });
  assert.ok(cfg);
  assert.equal(cfg.getBuilderType(), BuilderType.REMOTE);
});

test("rejects non-HTTPS, invalid, or credentialed remote signer URLs", () => {
  assert.throws(
    () =>
      loadBuilderConfig({
        POLY_BUILDER_REMOTE_SIGNER_URL: "http://signer.example.com/sign",
      }),
    /https:\/\//
  );
  assert.throws(
    () =>
      loadBuilderConfig({
        POLY_BUILDER_REMOTE_SIGNER_URL: "not-a-url",
      }),
    /valid https:\/\//
  );
  assert.throws(
    () =>
      loadBuilderConfig({
        POLY_BUILDER_REMOTE_SIGNER_URL: "https://user:pass@signer.example.com/sign",
      }),
    /embedded credentials/
  );
});

test("ClobClient enables canBuilderAuth only when BuilderConfig is provided", () => {
  const withoutBuilder = new ClobClient(
    "https://clob.polymarket.com",
    137,
    TEST_SIGNER,
    undefined,
    1,
    TEST_SIGNER.address,
    undefined,
    undefined,
    loadBuilderConfig({})
  ) as unknown as ClobClientBuilderView;
  assert.equal(withoutBuilder.builderConfig, undefined);
  assert.equal(withoutBuilder.canBuilderAuth(), false);

  const builderConfig = loadBuilderConfig({
    POLY_BUILDER_REMOTE_SIGNER_URL: "https://signer.example.com/sign",
  });
  const withBuilder = new ClobClient(
    "https://clob.polymarket.com",
    137,
    TEST_SIGNER,
    undefined,
    1,
    TEST_SIGNER.address,
    undefined,
    undefined,
    builderConfig
  ) as unknown as ClobClientBuilderView;
  assert.equal(withBuilder.builderConfig, builderConfig);
  assert.equal(withBuilder.canBuilderAuth(), true);
});
