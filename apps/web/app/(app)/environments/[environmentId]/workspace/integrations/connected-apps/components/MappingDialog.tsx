"use client";

import { PlusIcon } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  TConnectedAppContainer,
  TConnectedAppField,
  TConnectedAppMapping,
  TConnectedAppObject,
  TConnectedAppType,
} from "@formbricks/types/integration/connected-app";
import { TSurvey } from "@formbricks/types/surveys/types";
import { FIXED_VALUE_SOURCE_ID, getSources } from "@/lib/connected-apps/sources";
import { getFormattedErrorMessage } from "@/lib/utils/helper";
import { Button } from "@/modules/ui/components/button";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/modules/ui/components/dialog";
import { Input } from "@/modules/ui/components/input";
import { InputCombobox } from "@/modules/ui/components/input-combo-box";
import { Label } from "@/modules/ui/components/label";
import { LoadingSpinner } from "@/modules/ui/components/loading-spinner";
import {
  deleteMappingAction,
  getFieldsAction,
  getObjectsAction,
  resolveContainerAction,
  saveMappingAction,
} from "../actions";
import { connectedApps } from "../lib/apps";
import {
  TMappingRow,
  createRow,
  findRowsProblem,
  getFilledRows,
  getNewFieldLabel,
  getSavedRows,
  suggestRows,
} from "../lib/mapping-rows";
import { MappingRow } from "./MappingRow";

interface MappingDialogProps {
  app: TConnectedAppType;
  environmentId: string;
  surveys: TSurvey[];
  /** null to create a new mapping */
  mapping: TConnectedAppMapping | null;
  onClose: () => void;
}

export const MappingDialog = ({ app, environmentId, surveys, mapping, onClose }: MappingDialogProps) => {
  const { t } = useTranslation();
  const router = useRouter();
  const { name, logo, hasContainers = false, canCreateFields = false } = connectedApps[app];

  const [surveyId, setSurveyId] = useState(mapping?.surveyId ?? "");
  const [containerInput, setContainerInput] = useState("");
  const [container, setContainer] = useState<TConnectedAppContainer | undefined>(mapping?.container);
  const [objects, setObjects] = useState<TConnectedAppObject[] | null>(null);
  const [objectId, setObjectId] = useState(mapping?.object.id ?? "");
  const [fields, setFields] = useState<TConnectedAppField[] | null>(null);
  const [rows, setRows] = useState<TMappingRow[]>([]);
  const [loading, setLoading] = useState<"container" | "objects" | "fields" | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  // Answers that arrive after the user already picked something else are ignored
  const latestRequest = useRef(0);

  const survey = surveys.find(({ id }) => id === surveyId);
  const sources = useMemo(() => (survey ? getSources(survey, t) : []), [survey, t]);

  const loadObjects = async (containerId?: string) => {
    setLoading("objects");
    const result = await getObjectsAction({ environmentId, app, containerId });
    setLoading(null);
    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
      return;
    }
    setObjects(result.data);
  };

  const loadFields = async (
    newObjectId: string,
    containerId: string | undefined,
    getRows: (loadedFields: TConnectedAppField[]) => TMappingRow[]
  ) => {
    const request = ++latestRequest.current;
    setFields(null);
    setLoading("fields");
    const result = await getFieldsAction({ environmentId, app, objectId: newObjectId, containerId });
    if (request !== latestRequest.current) return;
    setLoading(null);
    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
      return;
    }
    setFields(result.data);
    setRows(getRows(result.data));
  };

  useEffect(() => {
    const loadInitialData = async () => {
      if (!hasContainers || mapping?.container) await loadObjects(mapping?.container?.id);
      if (mapping) {
        await loadFields(mapping.object.id, mapping.container?.id, (loadedFields) =>
          getSavedRows(mapping, loadedFields)
        );
      }
    };
    void loadInitialData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the dialog is mounted anew for every mapping
  }, []);

  const handleSurveyChange = (newSurveyId: string) => {
    setSurveyId(newSurveyId);
    const newSurvey = surveys.find(({ id }) => id === newSurveyId);
    if (newSurvey && fields) {
      setRows(suggestRows(getSources(newSurvey, t), fields, canCreateFields));
    }
  };

  const handleContainerSubmit = async () => {
    setLoading("container");
    const result = await resolveContainerAction({ environmentId, app, input: containerInput });
    setLoading(null);
    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
      return;
    }
    latestRequest.current++;
    setContainer(result.data);
    setObjects(null);
    setObjectId("");
    setFields(null);
    await loadObjects(result.data.id);
  };

  const handleObjectChange = async (newObjectId: string) => {
    setObjectId(newObjectId);
    await loadFields(newObjectId, container?.id, (loadedFields) =>
      suggestRows(sources, loadedFields, canCreateFields)
    );
  };

  const updateRow = (id: string, update: Partial<TMappingRow>) => {
    setRows((prev) => prev.map((row) => (row.id === id ? { ...row, ...update } : row)));
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    if (!survey || !objectId || !fields) return;

    const problem = findRowsProblem(rows, fields);
    if (problem) {
      const messages = {
        incomplete: t("environments.integrations.connected_apps.error_incomplete"),
        duplicateField: t("environments.integrations.connected_apps.error_duplicate_field"),
        missingRequiredField: t("environments.integrations.connected_apps.error_missing_required_field"),
      };
      toast.error(messages[problem]);
      return;
    }

    setIsSaving(true);
    const result = await saveMappingAction({
      environmentId,
      app,
      mapping: {
        mappingId: mapping?.id,
        surveyId: survey.id,
        containerId: container?.id,
        containerLabel: container?.label,
        objectId,
        fields: getFilledRows(rows).map((row) => {
          const newFieldLabel = getNewFieldLabel(row.fieldId);
          const isFixed = row.sourceId === FIXED_VALUE_SOURCE_ID;
          const source = sources.find(({ id }) => id === row.sourceId);
          return {
            sourceId: row.sourceId,
            sourceLabel: (source?.label ?? row.sourceId).slice(0, 1000),
            ...(isFixed && { fixedValue: row.fixedValue }),
            ...(newFieldLabel ? { newFieldLabel } : { fieldId: row.fieldId }),
          };
        }),
      },
    });
    setIsSaving(false);

    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
      return;
    }
    toast.success(
      mapping
        ? t("environments.integrations.integration_updated_successfully")
        : t("environments.integrations.integration_added_successfully")
    );
    router.refresh();
    onClose();
  };

  const handleDelete = async () => {
    if (!mapping) return;
    setIsDeleting(true);
    const result = await deleteMappingAction({ environmentId, app, mappingId: mapping.id });
    setIsDeleting(false);
    if (!result?.data) {
      toast.error(getFormattedErrorMessage(result));
      return;
    }
    toast.success(t("environments.integrations.integration_removed_successfully"));
    router.refresh();
    onClose();
  };

  const objectGroups = [
    { value: "common", label: t("environments.integrations.connected_apps.common_objects") },
    { value: "custom", label: t("environments.integrations.connected_apps.custom_objects") },
    { value: "other", label: t("environments.integrations.connected_apps.other_objects") },
  ]
    .map((group) => ({
      ...group,
      options: (objects ?? [])
        .filter((object) => object.group === group.value)
        .sort((a, b) => a.label.localeCompare(b.label))
        .map((object) => ({
          value: object.id,
          label: object.label === object.id ? object.label : `${object.label} (${object.id})`,
        })),
    }))
    .filter(({ options }) => options.length > 0);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent width="wide" disableCloseOnOutsideClick>
        <DialogHeader>
          <div className="flex items-center gap-3">
            <Image src={logo} alt="" className="size-8 object-contain" />
            <div>
              <DialogTitle>
                {t("environments.integrations.connected_apps.dialog_title", { app: name })}
              </DialogTitle>
              <DialogDescription>
                {t("environments.integrations.connected_apps.dialog_description", { app: name })}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSave} className="contents">
          <DialogBody>
            <div className="space-y-5 p-1">
              <div className="space-y-1">
                <Label htmlFor="survey">{t("common.select_survey")}</Label>
                <InputCombobox
                  id="survey"
                  options={surveys.map(({ id, name: label }) => ({ value: id, label }))}
                  value={surveyId}
                  onChangeValue={(value) => handleSurveyChange(String(value))}
                  comboboxClasses="max-w-full"
                />
                {surveys.length === 0 && (
                  <p className="text-xs text-slate-500">
                    {t("environments.integrations.create_survey_warning")}
                  </p>
                )}
              </div>

              {hasContainers && (
                <div className="space-y-1">
                  <Label htmlFor="container">
                    {t("environments.integrations.google_sheets.spreadsheet_url")}
                  </Label>
                  <div className="flex gap-2">
                    <Input
                      id="container"
                      value={containerInput}
                      onChange={(e) => setContainerInput(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/..."
                    />
                    <Button
                      type="button"
                      variant="secondary"
                      loading={loading === "container"}
                      disabled={!containerInput.trim()}
                      onClick={handleContainerSubmit}>
                      {t("environments.integrations.connected_apps.open_spreadsheet")}
                    </Button>
                  </div>
                  {container && (
                    <p className="text-xs text-slate-500">
                      {t("environments.integrations.connected_apps.selected_spreadsheet", {
                        name: container.label,
                      })}
                    </p>
                  )}
                </div>
              )}

              {loading === "objects" && <LoadingSpinner className="h-10 w-10" />}
              {objects && (
                <div className="space-y-1">
                  <Label htmlFor="object">
                    {hasContainers
                      ? t("environments.integrations.connected_apps.select_tab")
                      : t("environments.integrations.connected_apps.select_object", { app: name })}
                  </Label>
                  <InputCombobox
                    id="object"
                    groupedOptions={objectGroups}
                    value={objectId}
                    onChangeValue={(value) => handleObjectChange(String(value))}
                    comboboxClasses="max-w-full"
                  />
                </div>
              )}

              {loading === "fields" && <LoadingSpinner className="h-10 w-10" />}
              {survey && fields && (
                <div className="space-y-3">
                  <div>
                    <Label>{t("environments.integrations.connected_apps.map_fields")}</Label>
                    <p className="text-xs text-slate-500">
                      {t("environments.integrations.connected_apps.map_fields_description")}
                    </p>
                  </div>
                  {rows.map((row) => (
                    <MappingRow
                      key={row.id}
                      row={row}
                      rows={rows}
                      sources={sources}
                      fields={fields}
                      canCreateFields={canCreateFields}
                      onChange={(update) => updateRow(row.id, update)}
                      onRemove={() => setRows((prev) => prev.filter(({ id }) => id !== row.id))}
                    />
                  ))}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => setRows((prev) => [...prev, createRow()])}>
                    <PlusIcon />
                    {t("environments.integrations.connected_apps.add_field")}
                  </Button>
                </div>
              )}
            </div>
          </DialogBody>

          <DialogFooter>
            {mapping ? (
              <Button
                type="button"
                variant="destructive"
                loading={isDeleting}
                disabled={isSaving}
                onClick={handleDelete}>
                {t("common.delete")}
              </Button>
            ) : (
              <Button type="button" variant="secondary" onClick={onClose}>
                {t("common.cancel")}
              </Button>
            )}
            <Button type="submit" loading={isSaving} disabled={!survey || !fields || isDeleting}>
              {mapping ? t("common.update") : t("common.save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
