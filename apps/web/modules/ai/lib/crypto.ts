import {
  TOrganizationAIConfig,
  TOrganizationAIProviderId,
  ZOrganizationAIConfig,
} from "@formbricks/types/organizations";
import { ENCRYPTION_KEY } from "@/lib/constants";
import { symmetricDecrypt, symmetricEncrypt } from "@/lib/crypto";

/** The stored value is `{}` until the first key is saved */
export const parseAIConfig = (config: unknown): TOrganizationAIConfig => {
  const result = ZOrganizationAIConfig.safeParse(config);
  return result.success ? result.data : { providers: [] };
};

/** undefined: leave the saved key alone, null: remove it, text: save this key */
export type TAIKeyChanges = Partial<Record<TOrganizationAIProviderId, string | null>>;

/** Applies the changes to the stored settings. New keys are encrypted, saved ones stay as they are. */
export const applyAIKeyChanges = (config: unknown, changes: TAIKeyChanges): TOrganizationAIConfig => {
  const keys = new Map(parseAIConfig(config).providers.map(({ id, apiKey }) => [id, apiKey]));

  for (const [id, apiKey] of Object.entries(changes) as [TOrganizationAIProviderId, string | null][]) {
    if (apiKey === null) keys.delete(id);
    else if (apiKey) keys.set(id, symmetricEncrypt(apiKey, ENCRYPTION_KEY));
  }

  return { providers: [...keys].map(([id, apiKey]) => ({ id, apiKey })) };
};

/** Decrypts the keys. Server only: the result must never reach the browser. */
export const decryptAIConfig = (config: unknown): TOrganizationAIConfig => ({
  providers: parseAIConfig(config).providers.map(({ id, apiKey }) => ({
    id,
    apiKey: symmetricDecrypt(apiKey, ENCRYPTION_KEY),
  })),
});
