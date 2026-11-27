import type { APIRoute, GetStaticPaths } from 'astro';
import { loadContent } from '../lib/content';
import { buildSearchIndex } from '../lib/search-index';
export const getStaticPaths: GetStaticPaths = async () => { const { hash, json } = buildSearchIndex(await loadContent()); return [{ params: { hash }, props: { json } }]; };
export const GET: APIRoute = ({ props }) => new Response(props.json as string, { headers: { 'content-type': 'application/json' } });
