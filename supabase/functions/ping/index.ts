import "@supabase/functions-js/edge-runtime.d.ts";
import { withSupabase } from "@supabase/server";
import { healthCheckService } from "../../src/application/healthCheckService.mjs";

// ─── PRESENTATION: GET /functions/v1/ping ───────────────────────
export default {
  fetch: withSupabase({ auth: "none" }, async (req) => {
    if (req.method !== "GET") {
      return Response.json({ error: "not found" }, { status: 404 });
    }
    return Response.json(healthCheckService.getStatus());
  }),
};
