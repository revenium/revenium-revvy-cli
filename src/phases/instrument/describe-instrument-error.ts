import type { InstrumentationResult } from "./instrumenter.js";

export function describeInstrumentError({ filePath, error }: InstrumentationResult["errors"][number]): string {
  return `Could not change ${filePath}: ${error}`;
}
