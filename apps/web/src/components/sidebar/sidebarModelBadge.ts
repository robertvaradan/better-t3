import type { ModelSelection, ServerProviderModel } from "@t3tools/contracts";
import {
  REASONING_EFFORT_OPTION_IDS,
  readSelectedEffortValue,
} from "@t3tools/client-runtime/state/thread-execution";

const MODEL_FAMILY_CODES = [
  ["opus", "O"],
  ["sonnet", "S"],
  ["haiku", "H"],
  ["fable", "F"],
] as const;

const EFFORT_CODES: Record<string, string> = {
  none: "0",
  minimal: "Mn",
  low: "L",
  medium: "M",
  high: "H",
  xhigh: "XH",
  max: "Mx",
};

/**
 * A short label for a thread's model and reasoning effort, such as `S·H` for Sonnet on high. A
 * thread on its model's default effort shows that default.
 */
export function sidebarModelBadge(
  selection: ModelSelection,
  models: ReadonlyArray<ServerProviderModel>,
  modelLabel: string,
): string | null {
  const slug = selection.model.toLowerCase();
  const family = MODEL_FAMILY_CODES.find(([name]) => slug.includes(name));
  const modelCode = family?.[1] ?? /[a-z0-9]/i.exec(modelLabel)?.[0]?.toUpperCase();
  if (!modelCode) return null;
  const descriptors =
    models.find((model) => model.slug === selection.model)?.capabilities?.optionDescriptors ?? [];
  const reasoning = descriptors.find(
    (descriptor) =>
      descriptor.type === "select" &&
      (descriptor.role === "reasoning" || REASONING_EFFORT_OPTION_IDS.includes(descriptor.id)),
  );
  const effort =
    readSelectedEffortValue(selection, descriptors) ??
    (reasoning?.type === "select"
      ? (reasoning.currentValue ?? reasoning.options.find((option) => option.isDefault)?.id)
      : undefined);
  if (!effort) return modelCode;
  const effortCode =
    EFFORT_CODES[effort.toLowerCase()] ??
    `${effort.charAt(0).toUpperCase()}${effort.charAt(1).toLowerCase()}`;
  return `${modelCode}·${effortCode}`;
}
