import type { ModulesData } from "@timmo001/effect-system-bridge";

import type { Plain } from "./offsets";

/** Every module's data, as the connector decodes it. */
export type Modules = Required<{
  [Name in keyof typeof ModulesData.Type]: NonNullable<
    (typeof ModulesData.Type)[Name]
  >;
}>;

export type ModuleData<Name extends keyof Modules> = Plain<Modules[Name]>;
