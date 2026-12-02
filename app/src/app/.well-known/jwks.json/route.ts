import { corsOptionsResponse, jsonWithCors } from "@/lib/cors";
import { getJwks } from "@/lib/jwt";

export const dynamic = "force-dynamic";

export function OPTIONS() {
  return corsOptionsResponse();
}

export async function GET() {
  const jwks = await getJwks();
  return jsonWithCors(jwks, {
    headers: {
      "Cache-Control": "public, max-age=300",
    },
  });
}
