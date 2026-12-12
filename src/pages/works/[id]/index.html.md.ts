import type { APIRoute, GetStaticPaths } from "astro";
import { works } from "../../../data/works";
import type { Work } from "../../../data/works";
import { markdownResponse, workMarkdown } from "../../../lib/geo";

export const getStaticPaths: GetStaticPaths = () =>
  works.map((work) => ({ params: { id: work.id }, props: { work } }));

export const GET: APIRoute = ({ site, props }) =>
  markdownResponse(workMarkdown(site!, props.work as Work));
