import { handleHealth } from "../server/handlers.ts";
import type { ApiRequest, ApiResponse } from "../server/handlers.ts";

export default function handler(req: ApiRequest, res: ApiResponse) {
  handleHealth(req, res);
}
