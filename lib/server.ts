
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { z } from "zod";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export function env(name: string) {
  const value = process.env[name]?.trim();

  if (!value) {
    console.error(`[CONFIG ERROR] Missing variable: ${name}`);

    throw new HttpError(
      503,
      `Server configuration missing: ${name}`,
    );
  }

  return value;
}

export function adminDb() {
  return createClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("SUPABASE_SERVICE_ROLE_KEY"),
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    },
  );
}

export async function authDb() {
  const jar = await cookies();

  return createServerClient(
    env("NEXT_PUBLIC_SUPABASE_URL"),
    env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
    {
      cookies: {
        getAll: () => jar.getAll(),

        setAll: (values) => {
          values.forEach(({ name, value, options }) => {
            jar.set(name, value, options);
          });
        },
      },
    },
  );
}

export async function context() {
  const auth = await authDb();

  const {
    data: { user },
    error: authError,
  } = await auth.auth.getUser();

  if (authError || !user) {
    console.error("[AUTH ERROR]", authError?.message);

    throw new HttpError(
      401,
      "Please sign in to continue.",
    );
  }

  const db = adminDb();

  const { data: member, error } = await db
    .from("workspace_members")
    .select("workspace_id")
    .eq("user_id", user.id)
    .limit(1)
    .single();

  if (error || !member) {
    console.error("[WORKSPACE ERROR]", {
      code: error?.code,
      message: error?.message,
    });

    throw new HttpError(
      503,
      "Workspace is not ready. Apply the database migration and sign in again.",
    );
  }

  return {
    user,
    db,
    workspaceId: member.workspace_id as string,
  };
}

export function check(
  error: {
    message: string;
    code?: string;
    details?: string;
    hint?: string;
  } | null,
) {
  if (error) {
    console.error("[DATABASE ERROR]", {
      message: error.message,
      code: error.code,
    });

    throw new HttpError(
      500,
      "Unable to save or load data. Please try again.",
    );
  }
}

export function guardOrigin(req: Request) {
  const origin = req.headers.get("origin");
  const requestOrigin = new URL(req.url).origin;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL;

  const appOrigin = appUrl
    ? new URL(appUrl).origin
    : undefined;

  if (
    origin &&
    origin !== requestOrigin &&
    origin !== appOrigin
  ) {
    console.error("[ORIGIN ERROR]", {
      origin,
      requestOrigin,
      appOrigin,
    });

    throw new HttpError(
      403,
      "Request origin is not allowed.",
    );
  }
}

export async function json(req: Request) {
  const raw = await req.text();

  if (raw.length > 24000) {
    throw new HttpError(
      413,
      "Request is too large.",
    );
  }

  try {
    return JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
}

function redact(value: string) {
  return value
    .replace(
      /([?&](?:key|api_key|token)=)[^&\s]+/gi,
      "$1[REDACTED]",
    )
    .replace(
      /Bearer\s+[^\s]+/gi,
      "Bearer [REDACTED]",
    )
    .replace(
      /AIza[A-Za-z0-9_-]{35}/g,
      "[REDACTED]",
    )
    .replace(
      /sk-[A-Za-z0-9_-]+/g,
      "[REDACTED]",
    );
}

export function api(
  handler: (req: Request) => Promise<Response>,
) {
  return async (req: Request) => {
    const requestId = crypto.randomUUID();

    try {
      if (req.method !== "GET") {
        guardOrigin(req);
      }

      return await handler(req);
    } catch (e: unknown) {
      const error =
        e instanceof Error
          ? e
          : new Error("Non-Error exception");

      console.error("[API ERROR]", {
        requestId,
        method: req.method,
        route: new URL(req.url).pathname,
        name: error.name,
        message: redact(error.message),
        stack:
          process.env.NODE_ENV === "development"
            ? redact(error.stack || "")
            : undefined,
      });

      if (e instanceof z.ZodError) {
        return Response.json(
          {
            error:
              e.issues[0]?.message || "Invalid input.",
          },
          { status: 400 },
        );
      }

      if (e instanceof HttpError) {
        return Response.json(
          {
            error: e.message,
            requestId,
          },
          { status: e.status },
        );
      }

      return Response.json(
        {
          error:
            "The service could not complete this request. Please try again.",
          requestId,
        },
        { status: 500 },
      );
    }
  };
}

export async function rateLimit(
  key: string,
  limit = 20,
) {
  const { data, error } = await adminDb().rpc(
    "take_rate_limit",
    {
      p_key: key,
      p_limit: limit,
    },
  );

  check(error);

  if (!data) {
    throw new HttpError(
      429,
      "Too many requests. Please try again in a minute.",
    );
  }
}

export async function event(
  kind: string,
  payload: Record<string, unknown>,
  key = crypto.randomUUID(),
) {
  const { error } = await adminDb()
    .from("automation_outbox")
    .upsert(
      {
        event_key: key,
        kind,
        payload,
      },
      {
        onConflict: "event_key",
        ignoreDuplicates: true,
      },
    );

  check(error);
}
