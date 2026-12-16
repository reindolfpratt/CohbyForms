"use client";

import { ArrowRightIcon, TrashIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import { TConnectedAppField } from "@formbricks/types/integration/connected-app";
import { FIXED_VALUE_SOURCE_ID, TSource } from "@/lib/connected-apps/sources";
import { Button } from "@/modules/ui/components/button";
import { Input } from "@/modules/ui/components/input";
import { InputCombobox } from "@/modules/ui/components/input-combo-box";
import { TMappingRow, getNewFieldId, getNewFieldLabel } from "../lib/mapping-rows";

interface MappingRowProps {
  row: TMappingRow;
  rows: TMappingRow[];
  sources: TSource[];
  fields: TConnectedAppField[];
  canCreateFields: boolean;
  onChange: (update: Partial<TMappingRow>) => void;
  onRemove: () => void;
}

export const MappingRow = ({
  row,
  rows,
  sources,
  fields,
  canCreateFields,
  onChange,
  onRemove,
}: MappingRowProps) => {
  const { t } = useTranslation();

  const field = fields.find(({ id }) => id === row.fieldId);
  const source = sources.find(({ id }) => id === row.sourceId);
  const usedFieldIds = new Set(rows.filter(({ id }) => id !== row.id).map(({ fieldId }) => fieldId));

  const sourceGroups = [
    { value: "questions", label: t("common.questions") },
    { value: "variables", label: t("common.variables") },
    { value: "hiddenFields", label: t("common.hidden_fields") },
    { value: "metadata", label: t("common.metadata") },
  ]
    .map((group) => ({
      ...group,
      options: sources
        .filter((item) => item.group === group.value)
        .map(({ id, label }) => ({ value: id, label })),
    }))
    .filter(({ options }) => options.length > 0);

  const fixedValueGroup = {
    value: "fixed",
    label: t("environments.integrations.connected_apps.same_for_every_response"),
    options: [
      { value: FIXED_VALUE_SOURCE_ID, label: t("environments.integrations.connected_apps.fixed_value") },
    ],
  };

  const fieldOptions = fields
    .filter(({ id }) => !usedFieldIds.has(id))
    .map(({ id, label, required }) => ({
      value: id,
      label: `${label === id ? label : `${label} (${id})`}${required ? " *" : ""}`,
    }));

  // Either the column this row already creates or the one it could create for the selected question
  const newFieldLabel = getNewFieldLabel(row.fieldId) ?? source?.label.trim();
  const newFieldExists = fields.some(({ id }) => id === newFieldLabel);
  if (canCreateFields && newFieldLabel && !newFieldExists) {
    fieldOptions.unshift({
      value: getNewFieldId(newFieldLabel),
      label: t("environments.integrations.connected_apps.new_column", { name: newFieldLabel }),
    });
  }

  return (
    <div className="flex items-start gap-2">
      <div className="min-w-0 flex-1 space-y-2">
        <InputCombobox
          id={`source-${row.id}`}
          groupedOptions={[...sourceGroups, fixedValueGroup]}
          value={row.sourceId}
          onChangeValue={(value) => onChange({ sourceId: String(value) })}
          comboboxClasses="max-w-full"
        />
        {row.sourceId === FIXED_VALUE_SOURCE_ID &&
          (field?.options?.length ? (
            <InputCombobox
              id={`fixed-${row.id}`}
              options={field.options}
              value={row.fixedValue}
              onChangeValue={(value) => onChange({ fixedValue: String(value) })}
              comboboxClasses="max-w-full"
            />
          ) : (
            <Input
              id={`fixed-${row.id}`}
              value={row.fixedValue}
              onChange={(e) => onChange({ fixedValue: e.target.value })}
              placeholder={t("environments.integrations.connected_apps.fixed_value_placeholder")}
            />
          ))}
      </div>
      <ArrowRightIcon className="mt-3 size-4 shrink-0 text-slate-400" />
      <div className="min-w-0 flex-1">
        <InputCombobox
          id={`field-${row.id}`}
          options={fieldOptions}
          value={row.fieldId}
          onChangeValue={(value) => onChange({ fieldId: String(value) })}
          comboboxClasses="max-w-full"
        />
      </div>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        className="size-10 shrink-0"
        aria-label={t("common.remove")}
        // Records can't be created without their required fields
        disabled={Boolean(field?.required) && !usedFieldIds.has(row.fieldId)}
        onClick={onRemove}>
        <TrashIcon />
      </Button>
    </div>
  );
};
