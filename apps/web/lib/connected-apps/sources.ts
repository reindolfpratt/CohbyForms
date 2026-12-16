import { TFunction } from "i18next";
import { TResponse, TResponseDataValue } from "@formbricks/types/responses";
import { TSurveyElement, TSurveyElementTypeEnum } from "@formbricks/types/surveys/elements";
import { TSurvey } from "@formbricks/types/surveys/types";
import { getTextContent } from "@formbricks/types/surveys/validation";
import { recallToHeadline } from "@/lib/utils/recall";
import { getElementsFromBlocks } from "@/modules/survey/lib/client-utils";

/**
 * Everything of a response that can be sent to a connected app. Used by the mapping dialog (to list the sources)
 * and by the delivery (to read their values).
 *
 * Source ids:
 *   element:<elementId>          the answer to a question
 *   element:<elementId>:<part>   one input of a contact info or address question
 *   variable:<variableId>
 *   hidden:<hiddenFieldId>
 *   meta:<key>
 *   fixed                        the same value for every response
 */
export const FIXED_VALUE_SOURCE_ID = "fixed";

const CONTACT_INFO_PARTS = ["firstName", "lastName", "email", "phone", "company"] as const;
const ADDRESS_PARTS = ["addressLine1", "addressLine2", "city", "state", "zip", "country"] as const;

const META_KEYS = ["createdAt", "responseId", "surveyName", "language", "url", "source", "country"] as const;
type TMetaKey = (typeof META_KEYS)[number];

// Every t() call needs a literal key, so that the translation scanner finds it
const getPartLabel = (part: string, t: TFunction): string => {
  const labels: Record<string, string> = {
    firstName: t("environments.integrations.connected_apps.part_first_name"),
    lastName: t("environments.integrations.connected_apps.part_last_name"),
    email: t("common.email"),
    phone: t("environments.integrations.connected_apps.part_phone"),
    company: t("environments.integrations.connected_apps.part_company"),
    addressLine1: t("environments.integrations.connected_apps.part_address_line_1"),
    addressLine2: t("environments.integrations.connected_apps.part_address_line_2"),
    city: t("environments.integrations.connected_apps.part_city"),
    state: t("environments.integrations.connected_apps.part_state"),
    zip: t("environments.integrations.connected_apps.part_zip"),
    country: t("environments.integrations.connected_apps.part_country"),
  };
  return labels[part];
};

const getMetaLabel = (key: TMetaKey, t: TFunction): string => {
  const labels: Record<TMetaKey, string> = {
    createdAt: t("environments.integrations.connected_apps.meta_submitted_at"),
    responseId: t("environments.integrations.connected_apps.meta_response_id"),
    surveyName: t("environments.integrations.connected_apps.meta_survey_name"),
    language: t("common.language"),
    url: t("environments.integrations.connected_apps.meta_page_url"),
    source: t("environments.integrations.connected_apps.meta_source"),
    country: t("environments.integrations.connected_apps.meta_country"),
  };
  return labels[key];
};

export interface TSource {
  id: string;
  label: string;
  group: "questions" | "variables" | "hiddenFields" | "metadata";
}

const getParts = (element: TSurveyElement): readonly string[] => {
  if (element.type === TSurveyElementTypeEnum.ContactInfo) {
    return CONTACT_INFO_PARTS.filter((part) => element[part].show);
  }
  if (element.type === TSurveyElementTypeEnum.Address) {
    return ADDRESS_PARTS.filter((part) => element[part].show);
  }
  return [];
};

export const getSources = (survey: TSurvey, t: TFunction): TSource[] => {
  const questions = getElementsFromBlocks(survey.blocks).flatMap((element): TSource[] => {
    const headline = getTextContent(recallToHeadline(element.headline, survey, false, "default")["default"]);
    const label = headline.trim() || element.id;
    const parts = getParts(element).map((part) => ({
      id: `element:${element.id}:${part}`,
      label: `${label}: ${getPartLabel(part, t)}`,
      group: "questions" as const,
    }));
    return [{ id: `element:${element.id}`, label, group: "questions" }, ...parts];
  });

  return [
    ...questions,
    ...survey.variables.map(({ id, name }) => ({
      id: `variable:${id}`,
      label: name,
      group: "variables" as const,
    })),
    ...(survey.hiddenFields.fieldIds ?? []).map((id) => ({
      id: `hidden:${id}`,
      label: id,
      group: "hiddenFields" as const,
    })),
    ...META_KEYS.map((key) => ({
      id: `meta:${key}`,
      label: getMetaLabel(key, t),
      group: "metadata" as const,
    })),
  ];
};

const getElementValue = (
  element: TSurveyElement | undefined,
  value: TResponseDataValue,
  part?: string
): TResponseDataValue => {
  if (!element || value === undefined) return undefined;

  if (part) {
    const allParts: readonly string[] =
      element.type === TSurveyElementTypeEnum.ContactInfo ? CONTACT_INFO_PARTS : ADDRESS_PARTS;
    return Array.isArray(value) ? value[allParts.indexOf(part)] : undefined;
  }

  if (element.type === TSurveyElementTypeEnum.PictureSelection && Array.isArray(value)) {
    return element.choices.filter(({ id }) => value.includes(id)).map(({ imageUrl }) => imageUrl);
  }
  return value;
};

const getMetaValue = (key: TMetaKey, survey: TSurvey, response: TResponse): TResponseDataValue => {
  switch (key) {
    case "createdAt":
      return new Date(response.createdAt).toISOString();
    case "responseId":
      return response.id;
    case "surveyName":
      return survey.name;
    case "language":
      return response.language ?? undefined;
    case "url":
      return response.meta.url;
    case "source":
      return response.meta.source;
    case "country":
      return response.meta.country;
    default:
      return undefined;
  }
};

export const getSourceValue = (
  { sourceId, fixedValue }: { sourceId: string; fixedValue?: string },
  survey: TSurvey,
  response: TResponse
): TResponseDataValue => {
  if (sourceId === FIXED_VALUE_SOURCE_ID) return fixedValue;

  const [kind, id, part] = sourceId.split(":");
  switch (kind) {
    case "element": {
      const element = getElementsFromBlocks(survey.blocks).find((item) => item.id === id);
      return getElementValue(element, response.data[id], part);
    }
    case "variable":
      return response.variables[id];
    case "hidden":
      return response.data[id];
    case "meta":
      return getMetaValue(id as TMetaKey, survey, response);
    default:
      return undefined;
  }
};
