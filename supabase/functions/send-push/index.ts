import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function ensureVapid(admin: ReturnType<typeof createClient>) {
  const { data: existing, error: readErr } = await admin
    .from('push_config')
    .select('public_key, private_key, subject')
    .eq('id', 'default')
    .maybeSingle();

  if (readErr) throw readErr;
  if (existing) return existing;

  const keys = webpush.generateVAPIDKeys();
  const cfg = {
    id: 'default',
    public_key: keys.publicKey,
    private_key: keys.privateKey,
    subject: 'mailto:taha@tahasude.app',
  };

  const { data: inserted, error: insErr } = await admin
    .from('push_config')
    .insert(cfg)
    .select('public_key, private_key, subject')
    .single();

  if (insErr) {
    // Handle concurrent first-call race
    const { data: retry } = await admin
      .from('push_config')
      .select('public_key, private_key, subject')
      .eq('id', 'default')
      .single();
    if (retry) return retry;
    throw insErr;
  }

  return inserted;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !serviceKey) {
      return jsonResponse({ error: 'Server configuration missing' }, 500);
    }

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: userData, error: userErr } = await admin.auth.getUser(token);
    if (userErr || !userData?.user) {
      return jsonResponse({ error: 'Invalid session' }, 401);
    }
    const callerId = userData.user.id;

    const body = (await req.json().catch(() => ({}))) as {
      action?: string;
      couple_id?: string;
      title?: string;
      body?: string;
      url?: string;
      tag?: string;
    };

    const action = body.action || '';
    const cfg = await ensureVapid(admin);
    webpush.setVapidDetails(cfg.subject, cfg.public_key, cfg.private_key);

    if (action === 'public-key') {
      return jsonResponse({ publicKey: cfg.public_key });
    }

    if (action !== 'send-partner' && action !== 'send-test') {
      return jsonResponse({ error: 'Unknown action' }, 400);
    }

    const coupleId = body.couple_id;
    if (!coupleId) {
      return jsonResponse({ error: 'couple_id required' }, 400);
    }

    const { data: member } = await admin
      .from('couple_members')
      .select('user_id')
      .eq('couple_id', coupleId)
      .eq('user_id', callerId)
      .maybeSingle();

    if (!member) {
      return jsonResponse({ error: 'Forbidden' }, 403);
    }

    let query = admin
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('couple_id', coupleId);

    if (action === 'send-partner') {
      query = query.neq('user_id', callerId);
    } else {
      query = query.eq('user_id', callerId);
    }

    const { data: subs, error: subsErr } = await query;
    if (subsErr) throw subsErr;

    const payload = JSON.stringify({
      title:
        action === 'send-test'
          ? 'Bizim Küçük Evrenimiz 💕'
          : (body.title || 'Bizim Küçük Evrenimiz 💕').slice(0, 80),
      body:
        action === 'send-test'
          ? 'Telefon bildirimlerin sorunsuz çalışıyor ✨'
          : (body.body || 'Yeni bir dokunuş bıraktı!').slice(0, 180),
      url: body.url || './',
      tag: body.tag || (action === 'send-test' ? 'tahasude-test' : 'tahasude-nudge'),
    });

    const staleIds: string[] = [];
    let sent = 0;

    await Promise.all(
      (subs || []).map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload,
            { TTL: 86400 },
          );
          sent += 1;
        } catch (err) {
          const statusCode = (err as { statusCode?: number })?.statusCode;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await admin.from('push_subscriptions').delete().in('id', staleIds);
    }

    return jsonResponse({ sent, total: (subs || []).length });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal error';
    return jsonResponse({ error: message }, 500);
  }
});
