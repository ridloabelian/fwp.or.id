import type { APIRoute } from 'astro';
import {
  submitMembershipApplication,
  type ApplicationSubmissionInput,
} from '../../../lib/memberRegistry';

export const prerender = false;

function jsonResponse(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

export const POST: APIRoute = async ({ request }) => {
  let payload: ApplicationSubmissionInput;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return jsonResponse({ ok: false, error: 'Format payload JSON tidak valid.' }, 400);
    }
    payload = raw as ApplicationSubmissionInput;
  } catch {
    return jsonResponse({ ok: false, error: 'Body permintaan harus berupa JSON yang valid.' }, 400);
  }

  try {
    const result = await submitMembershipApplication(payload);
    if (!result.ok) {
      return jsonResponse(
        {
          ok: false,
          code: result.code,
          error: result.error ?? 'Pengajuan tidak dapat diproses.',
          fieldErrors: result.fieldErrors,
          waConfirmUrl: result.waConfirmUrl,
        },
        result.status,
      );
    }

    return jsonResponse(
      {
        ok: true,
        referenceCode: result.referenceCode,
        applicationId: result.applicationId,
        organizationId: result.organizationId,
        storageBackend: result.storageBackend,
        duplicateHint: result.duplicateHint ?? null,
        waConfirmUrl: result.waConfirmUrl,
      },
      201,
    );
  } catch {
    return jsonResponse(
      {
        ok: false,
        error: 'Terjadi kesalahan internal saat memproses pendaftaran lembaga.',
      },
      500,
    );
  }
};
