import type { NextFunction, Request, Response } from "express";

export function validateOrigin(
  allowedOrigins: ReadonlySet<string>,
  resolveSelfOrigin?: (req: Request) => string | undefined,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.header("origin");
    if (!origin || allowedOrigins.size === 0 || allowedOrigins.has(origin)) {
      next();
      return;
    }
    const selfOrigin = resolveSelfOrigin?.(req);
    if (selfOrigin && origin === selfOrigin) {
      next();
      return;
    }
    res.status(403).json({ error: "Origin is not allowed" });
  };
}

export function parseAllowedOrigins(value: string | undefined): ReadonlySet<string> {
  if (!value) {
    return new Set();
  }
  return new Set(
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter((origin) => origin.length > 0),
  );
}

export function withConfiguredBaseOrigin(
  allowedOrigins: ReadonlySet<string>,
  configuredBaseUrl?: string,
): ReadonlySet<string> {
  if (allowedOrigins.size === 0 || !configuredBaseUrl) {
    return allowedOrigins;
  }
  try {
    const baseOrigin = new URL(configuredBaseUrl).origin;
    if (allowedOrigins.has(baseOrigin)) {
      return allowedOrigins;
    }
    return new Set([...allowedOrigins, baseOrigin]);
  } catch {
    return allowedOrigins;
  }
}
