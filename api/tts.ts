import { handleTts } from "../server/handlers.ts";
import type { ApiRequest, ApiResponse } from "../server/handlers.ts";

export default async function handler(req: ApiRequest, res: ApiResponse) {
  await handleTts(req, res);
}
