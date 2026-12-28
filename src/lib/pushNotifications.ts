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
