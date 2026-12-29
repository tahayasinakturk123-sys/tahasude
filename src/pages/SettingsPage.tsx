import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Check,
  Cloud,
  Copy,
  Download,
  HardDrive,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  Smartphone,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { useUniverse } from '../context/UniverseContext';
import { dataService } from '../lib/storage';
import { disablePinCode, setPinCode } from '../lib/pinLock';
import {
  addSpecialDay,
  deleteSpecialDay,
  disablePushNotifications,
  enablePushNotifications,
  getCurrentPushSubscription,
  getNotificationPermission,
  getPushDeviceStatus,
  isIosDevice,
  isPushSupported,
  isStandaloneMode,
  listSpecialDays,
  sendPetTestPush,
  sendTestPush,
  updateMyPushPrefs,
  type MemberPushStatus,
  type SpecialDayRecord,
} from '../lib/pushNotifications';
import type { BackupPayload } from '../types';

export const SettingsPage: React.FC = () => {
  const {
    mode,
    user,
    couple,
    members,
    theme,
    toggleTheme,
    refreshSession,
    showToast,
    requestConfirm,
    pinEnabled,
    lockNow,
    refreshPinStatus,
    canInstallPwa,
    triggerPwaInstall,
  } = useUniverse();

  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');

  // Web Push state
  const [pushSubscribed, setPushSubscribed] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission(),
  );
  const [pushBusy, setPushBusy] = useState(false);
  const [deviceStatuses, setDeviceStatuses] = useState<MemberPushStatus[]>([]);
  const [specialDays, setSpecialDays] = useState<SpecialDayRecord[]>([]);
  const [sdTitle, setSdTitle] = useState('');
  const [sdEmoji, setSdEmoji] = useState('🎂');
  const [sdDay, setSdDay] = useState('1');
  const [sdMonth, setSdMonth] = useState('1');
  const [sdBusy, setSdBusy] = useState(false);

  useEffect(() => {
    if (mode !== 'supabase' || !couple) return;
    getCurrentPushSubscription().then((sub) => {
      setPushSubscribed(Boolean(sub));
      setPushPermission(getNotificationPermission());
    });
    getPushDeviceStatus(couple.id).then(setDeviceStatuses).catch(() => {});
    listSpecialDays(couple.id).then(setSpecialDays).catch(() => {});
  }, [mode, couple]);

  const [name, setName] = useState(couple?.name || 'Bizim Küçük Evrenimiz');
  const [startDate, setStartDate] = useState(() => {
    const raw = couple?.relationship_start_date || '2026-01-20T23:22';
    return raw.includes('T') ? raw.slice(0, 16) : `${raw.slice(0, 10)}T00:00`;
  });
  const [memberNames, setMemberNames] = useState<Record<string, string>>(() =>
    Object.fromEntries(members.map((m) => [m.user_id, m.display_name])),
  );
  const [copied, setCopied] = useState(false);
  const importRef = useRef<HTMLInputElement>(null);

  if (!couple) return null;

  const inviteUrl = `${window.location.origin}/?invite=${couple.invite_code}`;

  const handleSaveCouple = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dataService.updateCouple(couple.id, {
        name: name.trim() || 'Bizim Küçük Evrenimiz',
        relationship_start_date: startDate,
      });
      for (const m of members) {
        const nextName = memberNames[m.user_id]?.trim();
        if (nextName && nextName !== m.display_name) {
          await dataService.updateMemberName(couple.id, m.user_id, nextName);
        }
      }
      await refreshSession();
      showToast('Bilgiler güncellendi!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Güncellenemedi.', 'error');
    }
  };

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(mode === 'supabase' ? inviteUrl : couple.invite_code);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
    showToast('Davet bilgisi kopyalandı!', 'success');
  };

  const handleExport = async () => {
    try {
      const payload = await dataService.exportAllData(couple.id);
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `our-little-universe-yedek-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('Yedek dosyası indirildi!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Dışa aktarılamadı.', 'error');
    }
  };

  const handleImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const payload = JSON.parse(text) as BackupPayload;
      await dataService.importAllData(payload);
      await refreshSession();
      showToast('Yedek başarıyla geri yüklendi!', 'romantic');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Yedek okunamadı.', 'error');
    } finally {
      if (importRef.current) importRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="glass-card p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-lavender-500 dark:text-lavender-300">
          Ortak Alan &amp; Tercihler
        </p>
        <h1 className="font-display text-4xl font-semibold text-stone-900 dark:text-white">
          Ayarlar
        </h1>
        <div className="mt-3 inline-flex items-center gap-2 rounded-full bg-white/75 px-3 py-1 text-xs font-medium text-stone-700 dark:bg-white/10 dark:text-stone-200">
          {mode === 'supabase' ? (
            <>
              <Cloud className="h-3.5 w-3.5 text-lavender-500" /> Bulut Modu (Supabase Auth + DB + Storage + RLS)
            </>
          ) : (
            <>
              <HardDrive className="h-3.5 w-3.5 text-blush-500" /> Yerel Mod (IndexedDB — Tamamen Tarayıcıda)
            </>
          )}
        </div>
      </div>

      {/* Couple Info Form */}
      <form onSubmit={handleSaveCouple} className="glass-card space-y-4 p-6">
        <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
          Evrenimizin Bilgileri
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Ortak Alan Başlığı
            </label>
            <input value={name} onChange={(e) => setName(e.target.value)} className="glass-input" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
              Birlikte Başlangıç Tarih &amp; Saati
            </label>
            <input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="glass-input" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {members.map((m, idx) => (
            <div key={m.user_id}>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-300">
                {idx + 1}. Kişi İsmi
              </label>
              <input
                value={memberNames[m.user_id] ?? m.display_name}
                onChange={(e) => setMemberNames((prev) => ({ ...prev, [m.user_id]: e.target.value }))}
                className="glass-input"
              />
            </div>
          ))}
        </div>

        <button type="submit" className="btn-primary text-xs">
          Değişiklikleri Kaydet
        </button>
      </form>

      {/* Invite Code (shown only if partner slot is still empty) */}
      {members.length < 2 && (
        <div className="glass-card space-y-3 p-6">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            Sevgilini Davet Et
          </h2>
          <p className="text-xs leading-relaxed text-stone-600 dark:text-stone-300">
            {mode === 'supabase'
              ? 'Bu davet kodunu veya bağlantıyı sevgilinize gönderin. Kendi hesabıyla katıldığında ikiniz de aynı anıları ve fotoğrafları görebilirsiniz.'
              : 'Bulut moduna geçtiğinizde (Supabase .env bilgileri eklendiğinde) sevgiliniz bu kodla kendi cihazından katılabilir.'}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-blush-200 bg-blush-50/70 px-5 py-3 font-mono text-lg font-bold tracking-widest text-stone-900 dark:border-white/10 dark:bg-night-900/70 dark:text-white">
              {couple.invite_code}
            </div>
            <button type="button" onClick={handleCopyInvite} className="btn-secondary text-xs">
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Kopyalandı' : mode === 'supabase' ? 'Davet Bağlantısını Kopyala' : 'Kodu Kopyala'}
            </button>
          </div>
        </div>
      )}

      {/* Privacy PIN Lock & PWA Install */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="glass-card space-y-3 p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
              <ShieldCheck className="h-5 w-5 text-blush-400" />
              4 Haneli PIN Kilidi
            </h2>
            {pinEnabled && (
              <span className="pill-badge bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200">
                Aktif
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            Özel anılarınızı korumak için açılışta 4 haneli gizlilik şifresi sorulur. Örn. özel tarihiniz: <code>2001</code>
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!/^\d{4}$/.test(newPin)) {
                showToast('PIN tam olarak 4 rakamdan oluşmalıdır.', 'error');
                return;
              }
              if (newPin !== confirmPin) {
                showToast('Girdiğiniz PIN kodları eşleşmiyor.', 'error');
                return;
              }
              await setPinCode(newPin);
              refreshPinStatus();
              setNewPin('');
              setConfirmPin('');
              showToast('4 haneli PIN kilidi aktifleştirildi!', 'romantic');
            }}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={pinEnabled ? 'Yeni PIN' : '4 haneli PIN'}
                className="glass-input py-2 text-center font-mono tracking-[0.4em]"
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="Tekrar"
                className="glass-input py-2 text-center font-mono tracking-[0.4em]"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="btn-primary text-xs">
                <Lock className="h-3.5 w-3.5" />
                {pinEnabled ? 'PIN Değiştir' : 'PIN Kilidini Aç'}
              </button>
              {pinEnabled && (
                <>
                  <button type="button" onClick={lockNow} className="btn-secondary text-xs">
                    Şimdi Kilitle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      requestConfirm({
                        title: 'PIN Kilidini Kaldır',
                        message: 'Uygulama açılışındaki 4 haneli şifre koruması kapatılacak.',
                        confirmLabel: 'Kaldır',
                        danger: true,
                        onConfirm: () => {
                          disablePinCode();
                          refreshPinStatus();
                          showToast('PIN kilidi kaldırıldı.', 'info');
                        },
                      })
                    }
                    className="btn-ghost text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                  >
                    <Unlock className="h-3.5 w-3.5" /> Kaldır
                  </button>
                </>
              )}
            </div>
          </form>
        </div>

        <div className="glass-card space-y-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
            <Smartphone className="h-5 w-5 text-lavender-500" />
            Uygulama Gibi Kur (PWA)
          </h2>
          <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
            Telefonunuzun ana ekranına ekleyerek tam ekran bir mobil uygulama gibi kullanabilirsiniz.
          </p>
          {canInstallPwa && (
            <button
              type="button"
              onClick={async () => {
                const ok = await triggerPwaInstall();
                if (ok) showToast('Uygulama kurulumu başlatıldı! ✨', 'romantic');
              }}
              className="btn-primary text-xs"
            >
              <Smartphone className="h-4 w-4" /> Uygulamayı Cihaza Kur
            </button>
          )}
          <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-r from-blush-50/80 to-lavender-50/80 p-3.5 dark:from-white/5 dark:to-white/10">
            <div className="flex shrink-0 flex-col items-center gap-1">
              <img
                src="./apple-touch-icon.png"
                alt="iPhone Ana Ekran Simgesi"
                className="h-14 w-14 rounded-[22%] shadow-md shadow-blush-300/35 ring-1 ring-white/80 dark:shadow-none dark:ring-white/15"
              />
              <span className="text-[10px] font-medium text-stone-600 dark:text-stone-300">
                Biz
              </span>
            </div>
            <div className="space-y-1 text-xs leading-relaxed text-stone-600 dark:text-stone-300">
              <p className="font-semibold text-stone-800 dark:text-white">
                iPhone’da Uygulama Gibi Kur:
              </p>
              <p>1. Safari’de alt ortadaki <strong>Paylaş</strong> simgesine dokun.</p>
              <p>2. Listeden <strong>Ana Ekrana Ekle</strong> seçeneğine bas.</p>
              <p>3. Sağ üstten <strong>Ekle</strong> de — artık tam ekran uygulama gibi açılır!</p>
            </div>
          </div>
        </div>
      </div>

      {/* Web Push Notifications */}
      <div className="glass-card space-y-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold text-stone-900 dark:text-white">
            <Bell className="h-5 w-5 text-blush-400" />
            Telefon Bildirimleri (Web Push)
          </h2>
          {mode === 'supabase' && (
            <span
              className={`pill-badge ${
                pushSubscribed && pushPermission === 'granted'
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                  : pushPermission === 'denied'
                    ? 'bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200'
                    : 'bg-stone-100 text-stone-600 dark:bg-white/10 dark:text-stone-300'
              }`}
            >
              {pushSubscribed && pushPermission === 'granted'
                ? 'Açık'
                : pushPermission === 'denied'
                  ? 'İzin Engelli'
                  : 'Kapalı'}
            </span>
          )}
        </div>

        <p className="text-xs leading-relaxed text-stone-500 dark:text-stone-400">
          Site kapalıyken bile sevgiliniz dokunuş bıraktığında, <strong>Tiramisu</strong> özlediğinde veya özel günleriniz geldiğinde iPhone ekranınıza otomatik bildirim düşer.
        </p>

        {mode === 'supabase' ? (
          <>
            {/* Connected phone status badges for Taha & Asude */}
            {deviceStatuses.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {deviceStatuses.map((ms) => (
                  <span
                    key={ms.user_id}
                    className={`pill-badge ${
                      ms.device_count > 0
                        ? 'bg-emerald-100/90 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
                        : 'bg-stone-100 text-stone-500 dark:bg-white/10 dark:text-stone-400'
                    }`}
                  >
                    {ms.device_count > 0 ? '✅' : '⚪'} {ms.display_name}:{' '}
                    {ms.device_count > 0 ? `${ms.device_count} cihaz bağlı` : 'Henüz kapalı'}
                  </span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {pushSubscribed && pushPermission === 'granted' ? (
                <>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={async () => {
                      setPushBusy(true);
                      try {
                        const res = await sendTestPush(couple.id);
                        if (res.sent > 0) {
                          showToast('Test bildirimi gönderildi! Telefonuna düşmesini bekle ✨', 'romantic');
                        } else {
                          showToast('Kayıtlı cihaz bulunamadı. Bildirimi kapatıp yeniden açmayı dene.', 'info');
                        }
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Test gönderilemedi.', 'error');
                      } finally {
                        setPushBusy(false);
                      }
                    }}
                    className="btn-primary text-xs"
                  >
                    <Send className="h-3.5 w-3.5" /> Test Bildirimi Gönder
                  </button>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={async () => {
                      setPushBusy(true);
                      try {
                        const res = await sendPetTestPush(couple.id);
                        if (res.sent > 0) {
                          showToast('Tiramisu sana sürpriz bildirim gönderdi! 🐾', 'romantic');
                        } else {
                          showToast('Kayıtlı cihaz bulunamadı. Bildirimi kapatıp yeniden açmayı dene.', 'info');
                        }
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Test gönderilemedi.', 'error');
                      } finally {
                        setPushBusy(false);
                      }
                    }}
                    className="btn-secondary text-xs"
                  >
                    🐾 Tiramisu Test
                  </button>
                  <button
                    type="button"
                    disabled={pushBusy}
                    onClick={async () => {
                      setPushBusy(true);
                      try {
                        await disablePushNotifications();
                        setPushSubscribed(false);
                        setPushPermission(getNotificationPermission());
                        getPushDeviceStatus(couple.id).then(setDeviceStatuses).catch(() => {});
                        showToast('Bu cihazda bildirimler kapatıldı.', 'info');
                      } finally {
                        setPushBusy(false);
                      }
                    }}
                    className="btn-ghost text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                  >
                    <BellOff className="h-3.5 w-3.5" /> Kapat
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={pushBusy}
                  onClick={async () => {
                    setPushBusy(true);
                    try {
                      await enablePushNotifications(couple.id);
                      setPushSubscribed(true);
                      setPushPermission(getNotificationPermission());
                      getPushDeviceStatus(couple.id).then(setDeviceStatuses).catch(() => {});
                      showToast('Telefon bildirimleri açıldı! 💕', 'romantic');
                    } catch (err) {
                      setPushPermission(getNotificationPermission());
                      showToast(err instanceof Error ? err.message : 'Bildirim açılamadı.', 'error');
                    } finally {
                      setPushBusy(false);
                    }
                  }}
                  className="btn-primary text-xs"
                >
                  <Bell className="h-3.5 w-3.5" />
                  {pushBusy ? 'Açılıyor...' : 'Bu Cihazda Bildirimleri Aç'}
                </button>
              )}
            </div>

            {isIosDevice() && !isStandaloneMode() && (
              <p className="rounded-2xl bg-blush-50/75 px-3.5 py-2.5 text-[11px] text-stone-600 dark:bg-white/5 dark:text-stone-300">
                <strong>iPhone notu:</strong> Bildirimlerin gelmesi için Safari&rsquo;de <em>Paylaş → Ana Ekrana Ekle</em> yapıp uygulamayı ana ekrandan açtıktan sonra bu butona basın.
              </p>
            )}
            {!isPushSupported() && !isIosDevice() && (
              <p className="text-[11px] text-stone-400">
                Bu tarayıcı Web Push bildirimlerini desteklemiyor. Güncel Chrome, Edge veya Safari kullanın.
              </p>
            )}

            {/* Personal Automatic Notification Preferences */}
            {(() => {
              const mine = deviceStatuses.find((m) => m.user_id === user?.id);
              if (!mine || !user) return null;
              const prefRows: Array<{
                key: 'push_tiramisu_enabled' | 'push_absence_enabled' | 'push_special_days_enabled';
                label: string;
                desc: string;
                value: boolean;
              }> = [
                {
                  key: 'push_tiramisu_enabled',
                  label: '🐾 Tiramisu’nun sürpriz bildirimleri',
                  desc: 'Günde 1–2 kez Baba/Anne temalı komik ve tatlı mesajlar',
                  value: mine.push_tiramisu_enabled,
                },
                {
                  key: 'push_absence_enabled',
                  label: '🥹 Özlem bildirimleri',
                  desc: '2+ gün girmezsen Tiramisu seni özlediğini yazar',
                  value: mine.push_absence_enabled,
                },
                {
                  key: 'push_special_days_enabled',
                  label: '🎉 Özel gün & ay dönümü kutlamaları',
                  desc: 'Ayın 20’si, 14 Şubat ve eklediğiniz özel günler (arife akşamı dahil)',
                  value: mine.push_special_days_enabled,
                },
              ];
              return (
                <div className="space-y-2 border-t border-stone-200/60 pt-3 dark:border-white/10">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    Otomatik Bildirim Tercihlerim ({mine.display_name})
                  </p>
                  {prefRows.map((row) => (
                    <button
                      key={row.key}
                      type="button"
                      onClick={async () => {
                        const nextVal = !row.value;
                        setDeviceStatuses((prev) =>
                          prev.map((item) =>
                            item.user_id === user.id ? { ...item, [row.key]: nextVal } : item,
                          ),
                        );
                        try {
                          await updateMyPushPrefs(couple.id, user.id, { [row.key]: nextVal });
                        } catch {
                          setDeviceStatuses((prev) =>
                            prev.map((item) =>
                              item.user_id === user.id ? { ...item, [row.key]: row.value } : item,
                            ),
                          );
                          showToast('Tercih güncellenemedi.', 'error');
                        }
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-2xl bg-white/75 px-3.5 py-2.5 text-left ring-1 ring-stone-200/60 transition hover:bg-white dark:bg-white/5 dark:ring-white/10 dark:hover:bg-white/10"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-stone-800 dark:text-stone-100">{row.label}</p>
                        <p className="text-[11px] text-stone-500 dark:text-stone-400">{row.desc}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${
                          row.value
                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200'
                            : 'bg-stone-200/80 text-stone-500 dark:bg-white/10 dark:text-stone-400'
                        }`}
                      >
                        {row.value ? 'Açık' : 'Kapalı'}
                      </span>
                    </button>
                  ))}
                </div>
              );
            })()}

            {/* Custom Special Days Manager */}
            <div className="space-y-2.5 border-t border-stone-200/60 pt-3 dark:border-white/10">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                  Özel Günlerimiz (Otomatik Bildirim)
                </p>
                <p className="mt-0.5 text-[11px] text-stone-500 dark:text-stone-400">
                  Her ayın 20’si, 14 Şubat, 1 Ocak ve 8 Mart otomatik aktif ✨ Doğum günlerinizi veya özel tarihlerinizi buraya ekleyin:
                </p>
              </div>

              {specialDays.length > 0 && (
                <div className="space-y-1.5">
                  {specialDays.map((sd) => (
                    <div
                      key={sd.id}
                      className="flex items-center justify-between gap-2 rounded-2xl bg-blush-50/60 px-3 py-2 text-xs ring-1 ring-blush-200/60 dark:bg-white/5 dark:ring-white/10"
                    >
                      <span className="truncate font-medium text-stone-800 dark:text-stone-100">
                        {sd.emoji} {sd.title}{' '}
                        <span className="text-stone-500 dark:text-stone-400">
                          · {String(sd.event_day).padStart(2, '0')}.{String(sd.event_month).padStart(2, '0')}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await deleteSpecialDay(sd.id);
                            setSpecialDays((prev) => prev.filter((item) => item.id !== sd.id));
                            showToast('Özel gün silindi.', 'info');
                          } catch {
                            showToast('Silinemedi.', 'error');
                          }
                        }}
                        className="rounded-full p-1 text-stone-400 transition hover:bg-rose-100 hover:text-rose-600 dark:hover:bg-rose-500/20"
                        aria-label="Özel günü sil"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const clean = sdTitle.trim();
                  const dayNum = Math.max(1, Math.min(31, Number(sdDay) || 1));
                  const monthNum = Math.max(1, Math.min(12, Number(sdMonth) || 1));
                  if (!clean || sdBusy) return;
                  setSdBusy(true);
                  try {
                    const created = await addSpecialDay({
                      couple_id: couple.id,
                      title: clean,
                      emoji: sdEmoji || '🎉',
                      event_month: monthNum,
                      event_day: dayNum,
                      repeat_yearly: true,
                      created_by: user?.id ?? null,
                    });
                    setSpecialDays((prev) =>
                      [...prev, created].sort(
                        (a, b) => a.event_month - b.event_month || a.event_day - b.event_day,
                      ),
                    );
                    setSdTitle('');
                    showToast(`${created.emoji} "${created.title}" eklendi! Günü geldiğinde bildirim gidecek.`, 'romantic');
                  } catch {
                    showToast('Özel gün eklenemedi.', 'error');
                  } finally {
                    setSdBusy(false);
                  }
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  value={sdEmoji}
                  onChange={(e) => setSdEmoji(e.target.value)}
                  maxLength={4}
                  className="glass-input w-12 px-2 py-2 text-center text-sm"
                  aria-label="Emoji"
                />
                <input
                  type="text"
                  value={sdTitle}
                  onChange={(e) => setSdTitle(e.target.value)}
                  maxLength={50}
                  placeholder="Örn: Asude’nin Doğum Günü"
                  className="glass-input min-w-[160px] flex-1 py-2 text-base sm:text-xs"
                />
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={sdDay}
                  onChange={(e) => setSdDay(e.target.value)}
                  className="glass-input w-16 px-2 py-2 text-center text-xs"
                  aria-label="Gün"
                  placeholder="Gün"
                />
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={sdMonth}
                  onChange={(e) => setSdMonth(e.target.value)}
                  className="glass-input w-16 px-2 py-2 text-center text-xs"
                  aria-label="Ay"
                  placeholder="Ay"
                />
                <button type="submit" disabled={sdBusy || !sdTitle.trim()} className="btn-primary shrink-0 px-3 py-2 text-xs">
                  <Plus className="h-3.5 w-3.5" /> Ekle
                </button>
              </form>
            </div>
          </>
        ) : (
          <p className="text-xs text-stone-400">
            Telefon bildirimleri yalnızca bulut (Supabase) modunda çalışır.
          </p>
        )}
      </div>

      {/* Backup & Appearance */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="glass-card space-y-3 p-6">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            Yedekleme &amp; Dışa Aktarma
          </h2>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Tüm anılarınızı, hedeflerinizi, aktivitelerinizi ve listelerinizi JSON yedeği olarak indirebilirsiniz.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleExport} className="btn-primary text-xs">
              <Download className="h-4 w-4" /> Yedek İndir (.json)
            </button>
            {mode === 'local' && (
              <>
                <button type="button" onClick={() => importRef.current?.click()} className="btn-secondary text-xs">
                  <Upload className="h-4 w-4" /> Yedek Geri Yükle
                </button>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => handleImport(e.target.files?.[0])}
                />
              </>
            )}
          </div>
        </div>

        <div className="glass-card space-y-3 p-6">
          <h2 className="font-display text-2xl font-semibold text-stone-900 dark:text-white">
            Görünüm &amp; Hesap
          </h2>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={toggleTheme} className="btn-secondary text-xs">
              Tema: {theme === 'light' ? 'Açık Pastel' : 'Koyu Gece'}
            </button>

            {mode === 'supabase' ? (
              <button
                type="button"
                onClick={async () => {
                  await dataService.signOut();
                  await refreshSession();
                }}
                className="btn-ghost text-xs text-rose-500 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" /> Çıkış Yap
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  requestConfirm({
                    title: 'Yerel Verileri Sıfırla',
                    message: 'Tarayıcınızda kayıtlı tüm anılar, fotoğraflar ve hedefler silinecek. Önce yedek almanız önerilir.',
                    confirmLabel: 'Tümünü Sıfırla',
                    danger: true,
                    onConfirm: async () => {
                      await dataService.resetLocalData?.();
                      await refreshSession();
                      showToast('Yerel veriler sıfırlandı.', 'info');
                    },
                  })
                }
                className="btn-ghost text-xs text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/15"
              >
                <RotateCcw className="h-4 w-4" /> Yerel Verileri Sıfırla
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
