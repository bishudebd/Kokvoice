import { handleHealth } from "../server/handlers.js";

export default function handler(req, res) {
  handleHealth(req, res);
}
