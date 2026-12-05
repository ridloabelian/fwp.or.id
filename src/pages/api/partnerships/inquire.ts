import type { APIRoute } from 'astro';
import {
  submitPartnershipInquiry,
  type PartnershipInquiryInput,
} from '../../../lib/partnerships';

export const prerender = false;

const JSON_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export const POST: APIRoute = async ({ request }) => {
  let payload: PartnershipInquiryInput;
  try {
    const rawBody = await request.text();
    if (!rawBody.trim()) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Body permintaan tidak boleh kosong.' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }
    const parsed: unknown = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Format data pengajuan harus berupa objek JSON.' }),
        { status: 400, headers: JSON_HEADERS },
      );
    }
    payload = parsed as PartnershipInquiryInput;
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Payload JSON tidak dapat diproses.' }),
      { status: 400, headers: JSON_HEADERS },
    );
  }

  const result = await submitPartnershipInquiry(payload);
  return new Response(
    JSON.stringify({
      ok: result.ok,
      ...(result.referenceCode ? { referenceCode: result.referenceCode } : {}),
      ...(result.waConfirmUrl ? { waConfirmUrl: result.waConfirmUrl } : {}),
      ...(result.code ? { code: result.code } : {}),
      ...(result.error ? { error: result.error } : {}),
      ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}),
    }),
    {
      status: result.status,
      headers: JSON_HEADERS,
    },
  );
};
