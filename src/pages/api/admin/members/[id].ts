import type { APIRoute } from 'astro';
import {
  reviewApplication,
  toggleOrganizationConsent,
  type ReviewActionStatus,
} from '../../../../lib/memberRegistry';

export const prerender = false;

function jsonPrivate(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
  });
}

export const PATCH: APIRoute = async ({ locals, params, request }) => {
  const user = locals.user;
  if (!user || user.disabled) {
    return jsonPrivate({ ok: false, error: 'Autentikasi pengurus diperlukan.' }, 401);
  }

  const targetId = params.id?.trim() ?? '';
  if (!targetId) {
    return jsonPrivate({ ok: false, error: 'ID target wajib disertakan.' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const raw = await request.json();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return jsonPrivate({ ok: false, error: 'Payload JSON tidak valid.' }, 400);
    }
    body = raw as Record<string, unknown>;
  } catch {
    return jsonPrivate({ ok: false, error: 'Body permintaan harus berupa JSON valid.' }, 400);
  }

  const actor = {
    email: user.email,
    role: user.role,
    name: user.name,
  };

  try {
    if (body.action === 'toggle_consent') {
      if (typeof body.publicConsent !== 'boolean') {
        return jsonPrivate(
          { ok: false, error: 'Nilai publicConsent harus berupa boolean.' },
          400,
        );
      }
      const notes = typeof body.notes === 'string' ? body.notes : undefined;
      const result = await toggleOrganizationConsent(targetId, actor, body.publicConsent, notes);
      if (!result.ok) {
        return jsonPrivate({ ok: false, error: result.error }, result.status);
      }
      return jsonPrivate({
        ok: true,
        organization: result.organization,
        storageBackend: result.storageBackend,
      });
    }

    const status = typeof body.status === 'string' ? (body.status as ReviewActionStatus) : '';
    const reviewNotes = typeof body.reviewNotes === 'string' ? body.reviewNotes : '';
    const publicConsent =
      typeof body.publicConsent === 'boolean' ? body.publicConsent : undefined;

    if (!status) {
      return jsonPrivate({ ok: false, error: 'Status review wajib dipilih.' }, 400);
    }

    const result = await reviewApplication(targetId, actor, {
      status: status as ReviewActionStatus,
      reviewNotes,
      publicConsent,
    });

    if (!result.ok) {
      return jsonPrivate({ ok: false, error: result.error }, result.status);
    }

    return jsonPrivate({
      ok: true,
      application: result.application,
      memberNumber: result.memberNumber ?? null,
      storageBackend: result.storageBackend,
    });
  } catch (err) {
    return jsonPrivate(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memperbarui status registry.',
      },
      500,
    );
  }
};
