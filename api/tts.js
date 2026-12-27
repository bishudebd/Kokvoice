import { handleTts } from "../server/handlers.js";

export default async function handler(req, res) {
  await handleTts(req, res);
}
