import { createClient } from 'npm:@supabase/supabase-js@2';
import { timingSafeEqualStrings } from '../_shared/token.ts';

interface SweepRow {
  surprise_id: string;
  storage_paths: string[];
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const expectedSecret = Deno.env.get('EXPIRE_SWEEP_SECRET');
  const providedSecret = req.headers.get('x-cron-secret');
  if (
    !expectedSecret ||
    !providedSecret ||
    !timingSafeEqualStrings(providedSecret, expectedSecret)
  ) {
    return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ error: 'SERVER_MISCONFIGURED' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  // 1. Expire published surprises past 30 days and remove their Storage objects.
  const { data: expiredRows, error: expireError } = await adminClient.rpc(
    'expire_old_surprises',
  );
  if (expireError) {
    return new Response(JSON.stringify({ error: 'EXPIRE_SWEEP_FAILED' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const expiredList = (expiredRows ?? []) as SweepRow[];
  const expiredPaths = expiredList.flatMap((row) => row.storage_paths ?? []);
  let deletedStorageObjects = 0;

  if (expiredPaths.length > 0) {
    const { data: removed } = await adminClient.storage
      .from('surprise-media')
      .remove(expiredPaths);
    deletedStorageObjects += removed?.length ?? 0;
  }

  // 2. P2 stale draft / unpublished cleanup (60-day retention disclosed in /terms).
  let staleDeletedCount = 0;
  if (Deno.env.get('ENABLE_STALE_DRAFT_DELETION') === 'true') {
    const { data: staleRows } = await adminClient.rpc('stale_surprises');
    for (const row of (staleRows ?? []) as SweepRow[]) {
      const paths = row.storage_paths ?? [];
      if (paths.length > 0) {
        const { error: removeErr } = await adminClient.storage
          .from('surprise-media')
          .remove(paths);
        if (removeErr) {
          continue;
        }
        deletedStorageObjects += paths.length;
      }

      const { data: deleted } = await adminClient.rpc(
        'delete_stale_surprise_if_unchanged',
        { p_surprise_id: row.surprise_id },
      );
      if (deleted === true) {
        staleDeletedCount += 1;
      }
    }
  }

  return new Response(
    JSON.stringify({
      expiredCount: expiredList.length,
      deletedStorageObjects,
      staleDeletedCount,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    },
  );
});
