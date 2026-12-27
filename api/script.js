import { handleScript } from "../server/handlers.js";

export default async function handler(req, res) {
  await handleScript(req, res);
}
