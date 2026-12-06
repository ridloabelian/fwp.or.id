import type { APIRoute } from 'astro';
import {
  exportApplicationsCsv,
  exportOrganizationsCsv,
  getAuditLogs,
  getStorageBackendStatus,
  listApplications,
  listOrganizations,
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

export const GET: APIRoute = async ({ locals, url }) => {
  const user = locals.user;
  if (!user || user.disabled) {
    return jsonPrivate({ ok: false, error: 'Autentikasi pengurus diperlukan.' }, 401);
  }

  const status = url.searchParams.get('status')?.trim() ?? undefined;
  const region = url.searchParams.get('region')?.trim() ?? undefined;
  const q = url.searchParams.get('q')?.trim() ?? undefined;
  const tab = url.searchParams.get('tab')?.trim().toLowerCase() ?? 'applications';
  const format = url.searchParams.get('format')?.trim().toLowerCase() ?? 'json';

  try {
    if (format === 'csv') {
      if (tab === 'organizations') {
        const { organizations } = await listOrganizations({ region, q });
        const csv = exportOrganizationsCsv(organizations);
        return new Response(csv, {
          status: 200,
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="fwp-organisasi-anggota.csv"',
            'Cache-Control': 'private, no-store',
          },
        });
      }

      const { applications } = await listApplications({ status, region, q });
      const csv = exportApplicationsCsv(applications);
      return new Response(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="fwp-pengajuan-anggota.csv"',
          'Cache-Control': 'private, no-store',
        },
      });
    }

    const storageBackend = await getStorageBackendStatus();

    if (tab === 'audit') {
      const limitParam = Number.parseInt(url.searchParams.get('limit') ?? '150', 10);
      const { logs } = await getAuditLogs(Number.isNaN(limitParam) ? 150 : limitParam);
      return jsonPrivate({
        ok: true,
        tab: 'audit',
        storageBackend,
        logs,
      });
    }

    if (tab === 'organizations') {
      const { organizations } = await listOrganizations({ region, q });
      return jsonPrivate({
        ok: true,
        tab: 'organizations',
        storageBackend,
        organizations,
      });
    }

    const [appsRes, orgsRes, logsRes] = await Promise.all([
      listApplications({ status, region, q }),
      listOrganizations({ region, q }),
      getAuditLogs(100),
    ]);

    return jsonPrivate({
      ok: true,
      tab,
      storageBackend,
      applications: appsRes.applications,
      organizations: orgsRes.organizations,
      logs: logsRes.logs,
    });
  } catch (err) {
    return jsonPrivate(
      {
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memuat data registry keanggotaan.',
      },
      500,
    );
  }
};
