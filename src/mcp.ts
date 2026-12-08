#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { z } from 'zod';
import { PUBLIC_SKILLS } from './core/catalog.js';
import { readProjectConfig, selectActivity } from './core/config.js';
import { discoverWorkspace } from './core/discovery.js';
import { CoreError, workspaceRoot } from './core/workspace.js';

const noInput = z.object({}).strict();
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

function errorResult(error: unknown): CallToolResult {
  const body = error instanceof CoreError
    ? { code: error.code, message: error.message }
    : { code: 'inspection-failed', message: 'Local workspace inspection failed.' };
  return { isError: true, content: [{ type: 'text', text: JSON.stringify(body) }] };
}

async function toolResult(run: () => Promise<Record<string, unknown>>): Promise<CallToolResult> {
  try {
    const result = await run();
    return { content: [{ type: 'text', text: JSON.stringify(result) }], structuredContent: result };
  } catch (error) {
    return errorResult(error);
  }
}

/** Create a stdio-capable read-only server fixed to a single user-selected workspace. */
async function createServer(project: string): Promise<McpServer> {
  const root = await workspaceRoot(project);
  const server = new McpServer({ name: 'coderitual', version: '0.1.0' });

  server.registerTool('list_public_skills', {
    description: 'List CodeRitual public skill names.', inputSchema: noInput, annotations,
  }, () => toolResult(async () => ({ skills: [...PUBLIC_SKILLS] })));

  server.registerTool('discover_project', {
    description: 'Return a bounded local inventory of technologies, workflows, and configured tool evidence.',
    inputSchema: noInput, annotations,
  }, () => toolResult(async () => ({ report: await discoverWorkspace(root) })));

  server.registerTool('get_skill_modes', {
    description: 'Return effective project skill preferences and the retry limit without exposing command or Git preferences.',
    inputSchema: noInput, annotations,
  }, () => toolResult(async () => {
    const { present, config } = await readProjectConfig(root);
    return {
      present,
      skills: Object.fromEntries(PUBLIC_SKILLS.map((name) => [name, config.skills[name] ?? 'auto'])),
      maxCorrectionAttempts: config.max_correction_attempts,
    };
  }));

  server.registerTool('select_activity', {
    description: 'Evaluate a skill preference against caller-provided context. The result is advisory.',
    inputSchema: z.object({
      skill: z.enum(PUBLIC_SKILLS),
      mandatory: z.boolean(),
      applicable: z.boolean(),
      requested: z.boolean(),
      authorized: z.boolean(),
    }).strict(),
    annotations,
  }, ({ skill, ...context }) => toolResult(async () => {
    const { config } = await readProjectConfig(root);
    const mode = config.skills[skill] ?? 'auto';
    return { skill, mode, decision: selectActivity(mode, context) };
  }));
  return server;
}

async function main(): Promise<void> {
  let project: string;
  try {
    const { values } = parseArgs({ options: { project: { type: 'string' } } });
    project = values.project ?? process.cwd();
  } catch {
    throw new CoreError('invalid-arguments', 'Use coderitual-mcp --project PATH.');
  }
  const server = await createServer(project);
  await server.connect(new StdioServerTransport());
}

main().catch((error: unknown) => {
  // Normal output is reserved exclusively for stdio protocol messages.
  const first = errorResult(error).content[0];
  if (first?.type === 'text') console.error(first.text);
  process.exitCode = 1;
});
