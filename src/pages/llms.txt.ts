import type { APIRoute } from "astro";
import { markdownResponse, overview } from "../lib/geo";

export const GET: APIRoute = ({ site }) => markdownResponse(overview(site!), "text/plain");
