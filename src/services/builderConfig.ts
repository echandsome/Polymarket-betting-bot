import {
  BuilderConfig,
  type BuilderApiKeyCreds,
  type RemoteBuilderConfig,
} from "@polymarket/builder-signing-sdk";

const LOCAL_BUILDER_ENV_VARS = [
  "POLY_BUILDER_API_KEY",
  "POLY_BUILDER_SECRET",
  "POLY_BUILDER_PASSPHRASE",
] as const;

function readTrimmedEnv(env: NodeJS.ProcessEnv, key: string): string | undefined {
  const raw = env[key];
  if (typeof raw !== "string") {
    return undefined;
  }
  const trimmed = raw.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function validateRemoteUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("POLY_BUILDER_REMOTE_SIGNER_URL must be a valid https:// URL");
  }

  if (parsed.protocol !== "https:") {
    throw new Error("POLY_BUILDER_REMOTE_SIGNER_URL must use https://");
  }

  if (parsed.username || parsed.password) {
    throw new Error("POLY_BUILDER_REMOTE_SIGNER_URL must not contain embedded credentials");
  }

  return parsed.toString();
}

/**
 * Loads an optional Polymarket BuilderConfig from standard POLY_BUILDER_* env vars.
 * Returns undefined when no builder signing settings are configured.
 */
export function loadBuilderConfig(env: NodeJS.ProcessEnv = process.env): BuilderConfig | undefined {
  const remoteUrl = readTrimmedEnv(env, "POLY_BUILDER_REMOTE_SIGNER_URL");
  if (remoteUrl) {
    const validatedUrl = validateRemoteUrl(remoteUrl);
    const token = readTrimmedEnv(env, "POLY_BUILDER_REMOTE_SIGNER_TOKEN");
    const remoteBuilderConfig: RemoteBuilderConfig = token
      ? { url: validatedUrl, token }
      : { url: validatedUrl };
    return new BuilderConfig({ remoteBuilderConfig });
  }

  const key = readTrimmedEnv(env, "POLY_BUILDER_API_KEY");
  const secret = readTrimmedEnv(env, "POLY_BUILDER_SECRET");
  const passphrase = readTrimmedEnv(env, "POLY_BUILDER_PASSPHRASE");
  const providedCount = [key, secret, passphrase].filter(Boolean).length;

  if (providedCount === 0) {
    return undefined;
  }

  if (providedCount < LOCAL_BUILDER_ENV_VARS.length || !key || !secret || !passphrase) {
    const missing = LOCAL_BUILDER_ENV_VARS.filter((name) => !readTrimmedEnv(env, name));
    throw new Error(
      `Incomplete local Polymarket Builder credentials; missing ${missing.join(", ")}`
    );
  }

  const localBuilderCreds: BuilderApiKeyCreds = { key, secret, passphrase };
  return new BuilderConfig({ localBuilderCreds });
}
