import type { APIRoute } from 'astro';
import { getPublicMemberDirectory } from '../../../lib/memberRegistry';

export const prerender = false;

export const GET: APIRoute = async ({ url }) => {
  const region = url.searchParams.get('region')?.trim() ?? undefined;
  const q = url.searchParams.get('q')?.trim() ?? undefined;

  try {
    const result = await getPublicMemberDirectory({ region, q });
    return new Response(
      JSON.stringify({
        ok: true,
        total: result.total,
        members: result.members,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=60',
        },
      },
    );
  } catch {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'Gagal memuat direktori nazhir.',
      }),
      {
        status: 500,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'private, no-store',
        },
      },
    );
  }
};
