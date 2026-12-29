import { supabase } from './supabase';

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIosDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia?.('(display-mode: standalone)').matches || Boolean(nav.standalone);
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

function arrayBufferToBase64Url(buffer: ArrayBuffer | null): string {
  if (!buffer) return '';
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function getCurrentPushSubscription(): Promise<PushSubscription | null> {
  if (!isPushSupported()) return null;
  try {
    const reg = await navigator.serviceWorker.getRegistration('./sw.js');
    if (!reg) {
      const ready = await navigator.serviceWorker.getRegistration();
      return ready ? await ready.pushManager.getSubscription() : null;
    }
    return await reg.pushManager.getSubscription();
  } catch {
    return null;
  }
}

export async function enablePushNotifications(coupleId: string): Promise<void> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  if (!isPushSupported()) {
    if (isIosDevice() && !isStandaloneMode()) {
      throw new Error('iPhone’da bildirim için önce siteyi Ana Ekrana Eklemeniz gerekiyor.');
    }
    throw new Error('Bu tarayıcı push bildirimlerini desteklemiyor.');
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    throw new Error('Bildirim izni verilmedi.');
  }

  const reg = await navigator.serviceWorker.register('./sw.js');
  await navigator.serviceWorker.ready;

  const { data: keyData, error: keyErr } = await supabase.functions.invoke('send-push', {
    body: { action: 'public-key' },
  });
  if (keyErr || !keyData?.publicKey) {
    throw new Error('Bildirim anahtarı alınamadı. Lütfen biraz sonra tekrar deneyin.');
  }

  let subscription = await reg.pushManager.getSubscription();
  if (!subscription) {
    const appServerKey = urlBase64ToUint8Array(keyData.publicKey as string);
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: appServerKey.buffer as ArrayBuffer,
    });
  }

  const { data: authData } = await supabase.auth.getUser();
  const userId = authData.user?.id;
  if (!userId) throw new Error('Oturum bulunamadı.');

  const p256dh = arrayBufferToBase64Url(subscription.getKey('p256dh'));
  const auth = arrayBufferToBase64Url(subscription.getKey('auth'));
  if (!p256dh || !auth) throw new Error('Bildirim anahtarları oluşturulamadı.');

  const { error: upsertErr } = await supabase.from('push_subscriptions').upsert(
    {
      couple_id: coupleId,
      user_id: userId,
      endpoint: subscription.endpoint,
      p256dh,
      auth,
      user_agent: (navigator.userAgent || '').slice(0, 180),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,endpoint' },
  );
  if (upsertErr) throw upsertErr;
}

export async function disablePushNotifications(): Promise<void> {
  const sub = await getCurrentPushSubscription();
  if (sub) {
    const endpoint = sub.endpoint;
    await sub.unsubscribe().catch(() => {});
    if (supabase) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', endpoint);
    }
  }
}

export async function sendPartnerPush(
  coupleId: string,
  payload: { title: string; body: string; tag?: string },
): Promise<void> {
  if (!supabase) return;
  try {
    await supabase.functions.invoke('send-push', {
      body: {
        action: 'send-partner',
        couple_id: coupleId,
        title: payload.title,
        body: payload.body,
        tag: payload.tag || 'tahasude-nudge',
        url: './',
      },
    });
  } catch {
    // Silent: partner may not have enabled notifications yet
  }
}

export async function sendTestPush(coupleId: string): Promise<{ sent: number; total: number }> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { action: 'send-test', couple_id: coupleId },
  });
  if (error) throw new Error('Test bildirimi gönderilemedi.');
  return { sent: Number(data?.sent || 0), total: Number(data?.total || 0) };
}

export async function sendPetTestPush(coupleId: string): Promise<{ sent: number; total: number }> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { action: 'send-pet-test', couple_id: coupleId },
  });
  if (error) throw new Error('Tiramisu test bildirimi gönderilemedi.');
  return { sent: Number(data?.sent || 0), total: Number(data?.total || 0) };
}

export interface MemberPushStatus {
  user_id: string;
  display_name: string;
  device_count: number;
  last_seen_at: string;
  push_tiramisu_enabled: boolean;
  push_absence_enabled: boolean;
  push_special_days_enabled: boolean;
}

export interface SpecialDayRecord {
  id: string;
  couple_id: string;
  title: string;
  emoji: string;
  event_month: number;
  event_day: number;
  repeat_yearly: boolean;
  event_year: number | null;
  created_by: string | null;
  created_at: string;
}

export async function getPushDeviceStatus(coupleId: string): Promise<MemberPushStatus[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.functions.invoke('send-push', {
    body: { action: 'device-status', couple_id: coupleId },
  });
  if (error) return [];
  return (data?.members || []) as MemberPushStatus[];
}

export async function touchMemberLastSeen(coupleId: string, userId: string): Promise<void> {
  if (!supabase) return;
  try {
    const key = `olu_last_seen_ping_${userId}`;
    const lastPing = Number(sessionStorage.getItem(key) || '0');
    if (Date.now() - lastPing < 20 * 60 * 1000) return;
    sessionStorage.setItem(key, String(Date.now()));
    await supabase
      .from('couple_members')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('couple_id', coupleId)
      .eq('user_id', userId);
  } catch {
    // Silent: presence update should never interrupt app launch
  }
}

export async function syncExistingPushSubscription(coupleId: string): Promise<boolean> {
  if (!supabase || !isPushSupported()) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    const sub = await getCurrentPushSubscription();
    if (!sub) return false;
    const { data: authData } = await supabase.auth.getUser();
    const userId = authData.user?.id;
    if (!userId) return false;
    const p256dh = arrayBufferToBase64Url(sub.getKey('p256dh'));
    const auth = arrayBufferToBase64Url(sub.getKey('auth'));
    if (!p256dh || !auth) return false;

    const { error } = await supabase.from('push_subscriptions').upsert(
      {
        couple_id: coupleId,
        user_id: userId,
        endpoint: sub.endpoint,
        p256dh,
        auth,
        user_agent: (navigator.userAgent || '').slice(0, 180),
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,endpoint' },
    );
    return !error;
  } catch {
    return false;
  }
}

export async function updateMyPushPrefs(
  coupleId: string,
  userId: string,
  patch: Partial<Pick<MemberPushStatus, 'push_tiramisu_enabled' | 'push_absence_enabled' | 'push_special_days_enabled'>>,
): Promise<void> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  const { error } = await supabase
    .from('couple_members')
    .update(patch)
    .eq('couple_id', coupleId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function listSpecialDays(coupleId: string): Promise<SpecialDayRecord[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('special_days')
    .select('*')
    .eq('couple_id', coupleId)
    .order('event_month', { ascending: true })
    .order('event_day', { ascending: true });
  if (error) return [];
  return (data || []) as SpecialDayRecord[];
}

export async function addSpecialDay(input: {
  couple_id: string;
  title: string;
  emoji: string;
  event_month: number;
  event_day: number;
  repeat_yearly?: boolean;
  event_year?: number | null;
  created_by?: string | null;
}): Promise<SpecialDayRecord> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  const { data, error } = await supabase
    .from('special_days')
    .insert({
      couple_id: input.couple_id,
      title: input.title.trim().slice(0, 60),
      emoji: input.emoji.trim().slice(0, 8) || '🎉',
      event_month: input.event_month,
      event_day: input.event_day,
      repeat_yearly: input.repeat_yearly ?? true,
      event_year: input.event_year ?? null,
      created_by: input.created_by ?? null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data as SpecialDayRecord;
}

export async function deleteSpecialDay(id: string): Promise<void> {
  if (!supabase) throw new Error('Bulut bağlantısı gerekli.');
  const { error } = await supabase.from('special_days').delete().eq('id', id);
  if (error) throw error;
}
