import type { APIRoute } from "astro";
import { markdownResponse, servicesMarkdown } from "../../lib/geo";

export const GET: APIRoute = ({ site }) => markdownResponse(servicesMarkdown(site!));
