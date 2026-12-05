import type { APIRoute } from 'astro';
import {
  recordAnalyticsEvent,
  type AnalyticsEventInput,
} from '../../../lib/partnerships';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export const POST: APIRoute = async ({ request }) => {
  let payload: AnalyticsEventInput;
  try {
    const rawBody = await request.text();
    if (!rawBody.trim()) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Payload analytics kosong.' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Payload analytics tidak valid.' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }
    payload = parsed as AnalyticsEventInput;
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Format JSON analytics tidak valid.' }),
      { status: 400, headers: JSON_HEADERS },
    );
  }

  const result = await recordAnalyticsEvent(payload);
  return new Response(
    JSON.stringify({
      ok: result.ok,
      ...(result.error ? { error: result.error } : {}),
    }),
    {
      status: result.status,
      headers: JSON_HEADERS,
    },
  );
};
