import type express from "express";
import type { Express, RequestHandler } from "express";
import type { AppDeps } from "../types/deps.ts";
import type { Handler, HandlerResult, Handlers, RouteDefinition } from "../types/http.ts";
import { bodyReaderFor, readRawBody } from "./body-readers.ts";
import { routes } from "./routes.ts";

function send(res: express.Response, result: HandlerResult): void {
  res
    .status(result.status)
    .set(result.headers ?? {})
    .json(result.body);
}

/**
 * Registers every route of the route table on the app. For each one it reads and validates the
 * body as the route says, calls its handler and sends the result. Errors thrown anywhere in that
 * chain, including rejected promises, reach the error handler (Express 5 forwards them).
 */
export function mountRoutes(app: Express, handlers: Handlers, deps: AppDeps): void {
  for (const [name, route] of Object.entries(routes) as [keyof Handlers, RouteDefinition][]) {
    if (route.debugOnly === true && !deps.debugEndpoints) {
      continue;
    }
    // The handlers map is typed per route; here every route is handled the same way.
    const handler = handlers[name] as Handler<unknown>;
    const readBody = bodyReaderFor(route, deps);
    const respond: RequestHandler = async (req, res) => {
      const body = await readBody(req);
      const result = await handler({ body, header: (header) => req.get(header) });
      send(res, result);
    };
    const middleware: RequestHandler[] = route.kind === "plain" ? [] : [readRawBody];
    app[route.method](route.path, ...middleware, respond);
  }
}
