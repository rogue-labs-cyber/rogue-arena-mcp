import timers from "node:timers/promises";
import { z } from "zod";
import type { AuthProvider } from "./auth.js";
import { describeHubFailure, HubRequestError } from "./hub-errors.js";
import { readToolAnswer, type ToolAnswer } from "./tool-answer.js";

export interface ToolSchema {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  category: string;
  subcategory?: string;
  guidance: {
    bestFor: string[];
    filters?: string[];
    returns: string;
    notes?: string[];
  };
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
  mcpVisibility: "always" | "discoverable";
}

/**
 * The hub's refusal when all of this person's call slots are taken (a few tool calls at once, over all their agents).
 * The hub refuses before the tool starts, so sending the call again is safe even for a write. No other failure says
 * that, so no other failure is sent again.
 */
const CallsAtLimitSchema = z.object({ code: z.literal("MCP_CLIENT_CALLS_AT_LIMIT") });

/** How long a refused call keeps trying. Below the 60 s after which an MCP client gives up on a call by default. */
const RETRY_WINDOW_MS = 45_000;

async function isCallsAtLimit(res: Response): Promise<boolean> {
  if (res.status !== 429) return false;
  // Reads a copy: refusal() reads the answer itself when the call is not sent again.
  const body: unknown = await res.clone().json().catch(() => undefined);
  return CallsAtLimitSchema.safeParse(body).success;
}

/**
 * The wait before the next try: what the hub asked for (at least a second), longer after each refusal, and spread out
 * so that calls refused together do not come back together.
 */
function retryDelayMs(retryAfter: string | null, refusals: number): number {
  const asked = Number(retryAfter);
  const seconds = Number.isInteger(asked) && asked >= 1 ? asked : 1;
  return seconds * 1_000 * Math.min(2 ** (refusals - 1), 4) * (1 + Math.random());
}

export interface ToolCallOptions {
  /** Cancels the call: it is not sent (again), and a request in flight is aborted. */
  readonly signal?: AbortSignal;
}

interface ToolCall extends ToolCallOptions {
  /** The hub route of the tool's family. */
  readonly route: string;
  readonly actionType: string;
  readonly payload: Record<string, unknown>;
  /** The family's name in this server's log. */
  readonly family: string;
}

interface FetchWithRetryOptions {
  url: string;
  method: string;
  body?: string;
  auth: AuthProvider;
  label: string;
  signal?: AbortSignal;
}

async function fetchWithRetry(opts: FetchWithRetryOptions): Promise<Response> {
  const send = async (): Promise<Response> =>
    fetch(opts.url, {
      method: opts.method,
      headers: await opts.auth.getHeaders(),
      ...(opts.body ? { body: opts.body } : {}),
      ...(opts.signal ? { signal: opts.signal } : {}),
    });

  const res = await send();
  if (res.status !== 401) return res;

  console.error(`[rogue-arena-mcp] ${opts.label}: got 401, forcing token refresh and retrying`);
  opts.auth.invalidateAccessToken();
  return send();
}

/** Reads a non-2xx response into the error an MCP caller sees. */
async function refusal(res: Response, auth: AuthProvider, requestBody?: string): Promise<HubRequestError> {
  const message = describeHubFailure(res.status, await res.text(), {
    loginCommand: auth.loginCommand,
    ...(requestBody === undefined ? {} : { requestBytes: Buffer.byteLength(requestBody) }),
  });
  return new HubRequestError(res.status, message);
}

export class HubClient {
  private hubUrl: string;
  private auth: AuthProvider;

  constructor(hubUrl: string, auth: AuthProvider) {
    this.hubUrl = hubUrl.replace(/\/$/, "");
    this.auth = auth;
  }

  async discoverTools(): Promise<ToolSchema[]> {
    return this.discover("/hub/mcp/vibe-tools/schema", "vibe/schema");
  }

  /** Throws when the hub does not serve the family's schema; the caller reports the family unavailable. */
  async discoverPluginDevTools(): Promise<ToolSchema[]> {
    return this.discover("/hub/mcp/plugin-dev-tools/schema", "plugin-dev/schema");
  }

  /** Throws when the hub does not serve the family's schema; the caller reports the family unavailable. */
  async discoverActiveDeploymentTools(): Promise<ToolSchema[]> {
    return this.discover("/hub/mcp/active-deployment-tools/schema", "active-deployment/schema");
  }

  private async discover(path: string, label: string): Promise<ToolSchema[]> {
    const res = await fetchWithRetry({
      url: `${this.hubUrl}${path}`, method: "GET",
      auth: this.auth, label,
    });

    if (!res.ok) {
      throw await refusal(res, this.auth);
    }

    const body = (await res.json()) as { tools: ToolSchema[] };
    return body.tools;
  }

  async executePluginDevTool(
    actionType: string,
    input: Record<string, unknown>,
    options?: ToolCallOptions
  ): Promise<ToolAnswer> {
    return this.runToolCall({
      route: "plugin-dev-tools", family: "plugin-dev", actionType, payload: { input }, signal: options?.signal,
    });
  }

  async executeActiveDeploymentTool(
    actionType: string,
    input: Record<string, unknown>,
    options?: ToolCallOptions
  ): Promise<ToolAnswer> {
    return this.runToolCall({
      route: "active-deployment-tools", family: "active-deployment", actionType, payload: { input }, signal: options?.signal,
    });
  }

  /** Throws a HubRequestError carrying the hub's status when the caller may not open the canvas. */
  async validateCanvas(canvasVersionId: string): Promise<void> {
    const body = JSON.stringify({ canvasVersionId });
    const res = await fetchWithRetry({
      url: `${this.hubUrl}/hub/mcp/vibe-tools/validate-canvas`, method: "POST", body,
      auth: this.auth, label: "vibe/validate-canvas",
    });

    if (!res.ok) {
      const error = await refusal(res, this.auth, body);
      console.error(`[rogue-arena-mcp] validate-canvas failed: ${error.message}`);
      throw error;
    }
  }

  /** A canvas-category tool; with no bound canvas (null) the call carries none and runs on the caller's account. */
  async executeTool(
    actionType: string,
    canvasVersionId: string | null,
    input: Record<string, unknown>,
    options?: ToolCallOptions
  ): Promise<ToolAnswer> {
    return this.runToolCall({
      route: "vibe-tools", family: "vibe", actionType,
      payload: canvasVersionId === null ? { input } : { canvasVersionId, input },
      signal: options?.signal,
    });
  }

  /** Every tool call goes through here, so each waits and tries again at the hub's call limit, and stops when cancelled. */
  private async runToolCall({ route, family, actionType, payload, signal }: ToolCall): Promise<ToolAnswer> {
    const url = `${this.hubUrl}/hub/mcp/${route}/${encodeURIComponent(actionType)}`;
    const body = JSON.stringify(payload);
    const giveUpAt = Date.now() + RETRY_WINDOW_MS;

    for (let refusals = 1; ; refusals += 1) {
      signal?.throwIfAborted();
      const res = await fetchWithRetry({
        url, method: "POST", body,
        auth: this.auth, label: `${family}/${actionType}`, signal,
      });
      if (res.ok) return readToolAnswer(await res.json(), actionType);

      const delayMs = retryDelayMs(res.headers.get("Retry-After"), refusals);
      if (!(await isCallsAtLimit(res)) || Date.now() + delayMs > giveUpAt) {
        throw await refusal(res, this.auth, body);
      }
      await timers.setTimeout(delayMs, undefined, { signal }).catch((err: unknown) => {
        // The signal's own reason tells a cancelled call from one that ran out of time.
        signal?.throwIfAborted();
        throw err;
      });
    }
  }
}
