import type { APIRoute } from "astro";
import { homeMarkdown, markdownResponse } from "../lib/geo";

export const GET: APIRoute = ({ site }) => markdownResponse(homeMarkdown(site!));
