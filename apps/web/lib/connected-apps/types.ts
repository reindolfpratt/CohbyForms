import {
  TConnectedAppContainer,
  TConnectedAppField,
  TConnectedAppMapping,
  TConnectedAppObject,
} from "@formbricks/types/integration/connected-app";
import { ToolContext } from "@/lib/composio/client";

export type TFieldValue = string | number | boolean | string[];

export interface TFieldAndValue {
  field: TConnectedAppField;
  value: TFieldValue;
}

/**
 * Everything that differs between the apps. To add another app: write an adapter, register it in ./registry.ts and
 * add its type to ZConnectedAppType and the IntegrationType enum.
 */
export interface ConnectedAppAdapter {
  /** Toolkit slug at Composio */
  toolkit: string;
  /** OAuth scopes to request. Composio's defaults are used if omitted. */
  scopes?: string[];
  /** Resolves what the user pasted (e.g. a spreadsheet URL) to a container. Only for apps that have containers. */
  resolveContainer?: (ctx: ToolContext, input: string) => Promise<TConnectedAppContainer>;
  listObjects: (ctx: ToolContext, containerId?: string) => Promise<TConnectedAppObject[]>;
  listFields: (ctx: ToolContext, objectId: string, containerId?: string) => Promise<TConnectedAppField[]>;
  /** Adds fields that don't exist yet. Only for apps in which a new field is as simple as a new column. */
  createFields?: (
    ctx: ToolContext,
    objectId: string,
    labels: string[],
    containerId?: string
  ) => Promise<TConnectedAppField[]>;
  /** Creates one record and returns its id, if the app has such a thing. */
  createRecord: (
    ctx: ToolContext,
    mapping: Pick<TConnectedAppMapping, "object" | "container">,
    values: TFieldAndValue[]
  ) => Promise<string | null>;
}
