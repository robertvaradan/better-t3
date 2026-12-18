import { ProviderInstanceId, type ServerProviderModel } from "@t3tools/contracts";
import { describe, expect, it } from "vite-plus/test";

import { sidebarModelBadge } from "./sidebarModelBadge";

const instanceId = ProviderInstanceId.make("claude");
const sonnet = {
  slug: "claude-sonnet-5-5",
  name: "Sonnet 5.5",
  isCustom: false,
  capabilities: {
    optionDescriptors: [
      {
        id: "effort",
        label: "Effort",
        type: "select",
        options: [
          { id: "low", label: "Low" },
          { id: "medium", label: "Medium", isDefault: true },
          { id: "xhigh", label: "Extra high" },
        ],
      },
    ],
  },
} as unknown as ServerProviderModel;

describe("sidebarModelBadge", () => {
  it("abbreviates the model family and the chosen effort", () => {
    const selection = {
      instanceId,
      model: "claude-sonnet-5-5",
      options: [{ id: "effort", value: "xhigh" }],
    };
    expect(sidebarModelBadge(selection, [sonnet], "Sonnet 5.5")).toBe("S·XH");
  });

  it("shows the model's default effort when none is chosen", () => {
    expect(
      sidebarModelBadge({ instanceId, model: "claude-sonnet-5-5" }, [sonnet], "Sonnet 5.5"),
    ).toBe("S·M");
  });

  it("uses the first letter of other models and shows no effort it cannot find", () => {
    expect(sidebarModelBadge({ instanceId, model: "gpt-5.5" }, [], "GPT-5.5")).toBe("G");
  });
});
