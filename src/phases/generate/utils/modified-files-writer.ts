import { configHelperFileName } from "../config-helper.js";
import { writeGeneratedFile, type GeneratedFileResult } from "../../../utils/generated-file.js";
import type { InstrumentationResult } from "../../instrument/instrumenter.js";
import { getDesignFilename } from "./design-writer.js";
import { getManifestFilename } from "./manifest-writer.js";
import { getMonorepoTodoFilename } from "../../non-interactive/monorepo-todo-writer.js";
import type { GitignoreUpdate } from "../../../utils/gitignore.js";
import type { EnvWriteResult } from "../../../utils/env-helpers.js";

const FILENAME = "revenium-modified-files.json";

export interface ModifiedFilesManifest {
  version: "1.0";
  modifiedFiles: Array<{ file: string; changes: string[] }>;
  generatedFiles: string[];
  /**
   * In a monorepo, the config helper and `.env` aren't written at the repo
   * root because the right location depends on the workspace layout. When
   * this is true, agents should consult `revenium-monorepo-todo.md` for the
   * intended placement instead of expecting `src/revenium-config.ts` /
   * `.env` to exist at the root.
   */
  monorepo?: boolean;
}

export interface ModifiedFilesManifestArgs {
  instrumentResult: InstrumentationResult;
  language: "node" | "python" | "go";
  envCreated: boolean;
  /** The .env write, so an in-place rewrite of an existing .env is recorded too. */
  envWrite?: EnvWriteResult;
  /** Set true when the project layout is a monorepo (helper + .env held back). */
  isMonorepo?: boolean;
  /**
   * Extra files generated outside the core helper/manifest set — e.g. the CI
   * workflow YAML and the per-editor rule + agent-prompt files. Passed in by
   * the pipeline because the manifest is written before/after the CI step
   * depending on flow, and we want the manifest to be a complete record.
   */
  extraGeneratedFiles?: string[];
  gitignoreUpdate?: GitignoreUpdate;
}

function gitignoreChanges(update: GitignoreUpdate | undefined): Array<{ file: string; changes: string[] }> {
  if (!update || update.added.length === 0 || update.created) return [];
  return [{ file: ".gitignore", changes: update.added.map((entry) => `Ignored ${entry}`) }];
}

function envChanges(write: EnvWriteResult | undefined): Array<{ file: string; changes: string[] }> {
  if (!write || write.created || write.changes.length === 0) return [];
  const changes = write.changes.map((c) => `${c.action[0]!.toUpperCase()}${c.action.slice(1)} ${c.key}`);
  if (write.backupFile) changes.push(`Previous version saved to ${write.backupFile}`);
  return [{ file: ".env", changes }];
}

export function buildModifiedFilesManifest(args: ModifiedFilesManifestArgs): ModifiedFilesManifest {
  const { instrumentResult, language, envCreated, envWrite, isMonorepo, extraGeneratedFiles, gitignoreUpdate } = args;

  const generatedFiles: string[] = [
    getDesignFilename(language),
    getManifestFilename(language),
  ];

  if (isMonorepo) {
    // In a monorepo, revvy intentionally skips writing the config helper +
    // `.env` at the root and writes `revenium-monorepo-todo.md` instead.
    // Reflect that here so the manifest doesn't claim files exist that don't.
    generatedFiles.push(getMonorepoTodoFilename());
  } else {
    generatedFiles.push(configHelperFileName(language));
    if (envCreated) generatedFiles.push(".env");
  }

  if (extraGeneratedFiles) {
    for (const f of extraGeneratedFiles) generatedFiles.push(f);
  }
  if (gitignoreUpdate?.created) generatedFiles.push(".gitignore");

  generatedFiles.push(FILENAME);

  return {
    version: "1.0",
    modifiedFiles: [
      ...instrumentResult.changes.map((c) => ({ file: c.filePath, changes: [...c.changes, `Previous version saved to ${c.backupPath}`] })),
      ...gitignoreChanges(gitignoreUpdate),
      ...envChanges(envWrite),
    ],
    generatedFiles,
    ...(isMonorepo ? { monorepo: true as const } : {}),
  };
}

export async function writeModifiedFilesManifest(
  targetDir: string,
  args: ModifiedFilesManifestArgs,
): Promise<GeneratedFileResult | null> {
  if (args.instrumentResult.filesModified === 0) return null;

  const manifest = buildModifiedFilesManifest(args);
  return writeGeneratedFile(targetDir, FILENAME, JSON.stringify(manifest, null, 2) + "\n");
}
