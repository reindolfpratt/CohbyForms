"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { TOrganizationAIProviderId } from "@formbricks/types/organizations";
import { getFormattedErrorMessage } from "@/lib/utils/helper";
import { updateOrganizationAISettingsAction } from "@/modules/ai/settings-actions";
import { Button } from "@/modules/ui/components/button";
import { Input } from "@/modules/ui/components/input";
import { Label } from "@/modules/ui/components/label";
import { Switch } from "@/modules/ui/components/switch";
import { SettingsCard } from "../../../components/SettingsCard";

interface AISettingsFormProps {
  organizationId: string;
  initialIsAIEnabled: boolean;
  initialSavedKeys: TOrganizationAIProviderId[];
}

const PROVIDERS: { id: TOrganizationAIProviderId; label: string; placeholder: string }[] = [
  { id: "openai", label: "OpenAI API Key", placeholder: "sk-..." },
  { id: "anthropic", label: "Anthropic (Claude) API Key", placeholder: "sk-ant-..." },
  { id: "google", label: "Google AI (Gemini) API Key", placeholder: "AIza..." },
];

const EMPTY_KEYS: Record<TOrganizationAIProviderId, string> = { openai: "", anthropic: "", google: "" };

export const AISettingsForm = ({
  organizationId,
  initialIsAIEnabled,
  initialSavedKeys,
}: AISettingsFormProps) => {
  const { t } = useTranslation();
  const [isAIEnabled, setIsAIEnabled] = useState(initialIsAIEnabled);
  const [savedKeys, setSavedKeys] = useState(initialSavedKeys);
  const [keysToRemove, setKeysToRemove] = useState<TOrganizationAIProviderId[]>([]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm({ defaultValues: EMPTY_KEYS });

  const toggleRemoval = (id: TOrganizationAIProviderId) => {
    setKeysToRemove((ids) => (ids.includes(id) ? ids.filter((other) => other !== id) : [...ids, id]));
  };

  const onSubmit = async (values: typeof EMPTY_KEYS) => {
    // An empty field leaves the saved key alone
    const keyChange = (id: TOrganizationAIProviderId) =>
      keysToRemove.includes(id) ? null : values[id].trim() || undefined;

    try {
      const result = await updateOrganizationAISettingsAction({
        organizationId,
        isAIEnabled,
        keys: {
          openai: keyChange("openai"),
          anthropic: keyChange("anthropic"),
          google: keyChange("google"),
        },
      });
      if (!result?.data) {
        toast.error(getFormattedErrorMessage(result));
        return;
      }
      setSavedKeys(result.data.savedKeys);
      setKeysToRemove([]);
      reset(EMPTY_KEYS);
      toast.success("AI settings updated successfully.");
    } catch {
      toast.error(t("common.something_went_wrong"));
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="max-w-4xl space-y-4">
      <SettingsCard
        title="Enable AI Features"
        description="Toggle AI capabilities for this organization. This enables features like building surveys from prompts.">
        <div className="flex items-center space-x-2">
          <Switch id="ai-enabled" checked={isAIEnabled} onCheckedChange={setIsAIEnabled} />
          <Label htmlFor="ai-enabled">{isAIEnabled ? "Enabled" : "Disabled"}</Label>
        </div>
      </SettingsCard>

      <SettingsCard
        title="AI API Keys"
        description="Enter your API keys for the AI providers you want to use. These keys are encrypted at rest.">
        <div className="space-y-4">
          {PROVIDERS.map(({ id, label, placeholder }) => {
            const isSaved = savedKeys.includes(id);
            const isMarkedForRemoval = keysToRemove.includes(id);

            return (
              <div key={id} className="space-y-2">
                <Label htmlFor={`${id}-key`}>{label}</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id={`${id}-key`}
                    type="password"
                    autoComplete="off"
                    placeholder={isSaved ? t("environments.settings.ai.key_saved") : placeholder}
                    disabled={isMarkedForRemoval}
                    {...register(id)}
                  />
                  {isSaved && (
                    <Button type="button" variant="secondary" size="sm" onClick={() => toggleRemoval(id)}>
                      {isMarkedForRemoval ? t("common.cancel") : t("common.remove")}
                    </Button>
                  )}
                </div>
                {isMarkedForRemoval && (
                  <p className="text-sm text-slate-500">
                    {t("environments.settings.ai.key_will_be_removed")}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </SettingsCard>

      <Button type="submit" size="sm" loading={isSubmitting}>
        Save AI Settings
      </Button>
    </form>
  );
};
