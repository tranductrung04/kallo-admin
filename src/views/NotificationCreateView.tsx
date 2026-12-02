import React, { useEffect, useMemo, useState } from 'react';
import { KALLO_ASSETS } from '../constants/assets';
import { PushCampaignItem } from '../types/kallo';
import { SafeImage } from '../components/SafeImage';
import { ToastMessage } from '../components/Toast';
import { useI18n } from '../contexts/LanguageContext';
import { TRANSLATIONS } from '../utils/i18n';
import {
  ArrowLeft,
  BatteryFull,
  CalendarClock,
  CheckCircle2,
  ImagePlus,
  PlusCircle,
  Send,
  Signal,
  Trash2,
  TrendingUp,
  Wifi,
  Zap,
} from 'lucide-react';

interface NotificationCreateViewProps {
  onBack: () => void;
  onSaveCampaign: (campaign: PushCampaignItem, mode: 'send' | 'schedule' | 'draft') => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

interface SegmentOption {
  id: 'vip' | 'diabetes' | 'inactive' | 'bp';
  label: string;
  count: number;
  audienceKey: PushCampaignItem['audienceKey'];
}

export const NotificationCreateView: React.FC<NotificationCreateViewProps> = ({
  onBack,
  onSaveCampaign,
  onNotify,
}) => {
  const { lang, numberLocale, t } = useI18n();

  const segmentOptions: SegmentOption[] = useMemo(
    () => [
      { id: 'vip', label: t('notifCreate.segVip'), count: 0, audienceKey: 'vip' },
      { id: 'diabetes', label: t('notifCreate.segDiabetes'), count: 0, audienceKey: 'diabetes' },
      { id: 'inactive', label: t('notifCreate.segInactive'), count: 0, audienceKey: 'inactive' },
      { id: 'bp', label: t('notifCreate.segBp'), count: 0, audienceKey: 'bp' },
    ],
    [t]
  );

  const templates = useMemo(
    () => [
      {
        id: 'tpl-dinner',
        label: t('notifCreate.tplDinnerLabel'),
        title: t('notifCreate.tplDinnerTitle'),
        body: t('notifCreate.tplDinnerBody'),
        deepLink: 'app://ai-camera',
      },
      {
        id: 'tpl-sodium',
        label: t('notifCreate.tplSodiumLabel'),
        title: t('notifCreate.tplSodiumTitle'),
        body: t('notifCreate.tplSodiumBody'),
        deepLink: 'app://nutrition/diary',
      },
      {
        id: 'tpl-vip',
        label: t('notifCreate.tplVipLabel'),
        title: t('notifCreate.tplVipTitle'),
        body: t('notifCreate.tplVipBody'),
        deepLink: 'app://membership/vip',
      },
    ],
    [t]
  );

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [hasBanner, setHasBanner] = useState(false);
  const [bannerName, setBannerName] = useState('');
  const [bannerUrl, setBannerUrl] = useState('');
  const [deepLinkPreset, setDeepLinkPreset] = useState('app://ai-camera');
  const [customDeepLink, setCustomDeepLink] = useState('');

  const [targetMode, setTargetMode] = useState<'all' | 'segment'>('all');
  const [selectedSegments, setSelectedSegments] = useState<string[]>(['vip']);

  const [scheduleMode, setScheduleMode] = useState<'now' | 'later'>('now');
  const [scheduleDate, setScheduleDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [scheduleTime, setScheduleTime] = useState('18:30');

  const [deviceType, setDeviceType] = useState<'iphone' | 'android'>('iphone');
  const [displayMode, setDisplayMode] = useState<'lockscreen' | 'popup'>('lockscreen');

  const activeDeepLink = deepLinkPreset === 'custom' ? customDeepLink : deepLinkPreset;

  const estimatedRecipients = useMemo(() => {
    if (targetMode === 'all') return 0;
    const total = segmentOptions.filter((s) => selectedSegments.includes(s.id)).reduce(
      (acc, s) => acc + s.count,
      0
    );
    return total > 0 ? total : 0;
  }, [targetMode, selectedSegments, segmentOptions]);

  const audienceSummary = useMemo(() => {
    if (targetMode === 'all') {
      return {
        label: t('notifCreate.allKalloAudience'),
        key: 'all' as PushCampaignItem['audienceKey'],
        badgeCls: 'bg-secondary-fixed text-on-secondary-fixed',
      };
    }
    const picked = segmentOptions.filter((s) => selectedSegments.includes(s.id));
    if (picked.length === 1) {
      return {
        label: picked[0].label.split('(')[0].trim(),
        key: picked[0].audienceKey,
        badgeCls: 'bg-primary-fixed text-primary dark:text-primary-fixed-dim font-semibold',
      };
    }
    return {
      label: t('notifCreate.multiSegLabel', { count: picked.length }),
      key: 'custom' as PushCampaignItem['audienceKey'],
      badgeCls: 'bg-surface-container-high text-on-surface',
    };
  }, [targetMode, selectedSegments, segmentOptions, t]);

  const handleToggleSegment = (id: string) => {
    setSelectedSegments((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((item) => item !== id) : prev) : [...prev, id]
    );
  };

  const handleApplyTemplate = (tplId: string) => {
    const tpl = templates.find((item) => item.id === tplId);
    if (!tpl) return;
    setTitle(tpl.title);
    setBody(tpl.body);
    setDeepLinkPreset(tpl.deepLink);
    onNotify('info', t('notifCreate.tplAppliedTitle', { label: tpl.label }), t('notifCreate.tplAppliedDesc'));
  };

  const handleBannerUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBannerName(file.name);
    setHasBanner(true);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBannerUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
    onNotify('success', t('notifCreate.bannerLoadedTitle'), file.name);
  };

  const handleSubmit = (mode: 'send' | 'schedule' | 'draft') => {
    if (!title.trim() || !body.trim()) {
      onNotify('error', t('notifCreate.errContentTitle'), t('notifCreate.errContentDesc'));
      return;
    }
    if (targetMode === 'segment' && estimatedRecipients === 0) {
      onNotify('error', t('notifCreate.errSegTitle'), t('notifCreate.errSegDesc'));
      return;
    }

    const formattedDate = scheduleDate.split('-').reverse().join('/');
    const newItem: PushCampaignItem = {
      id: `PUSH-${Math.floor(10 + Math.random() * 89)}`,
      title: title.trim(),
      body: body.trim(),
      audienceLabel: audienceSummary.label,
      audienceKey: audienceSummary.key,
      audienceBadgeCls: audienceSummary.badgeCls,
      timeDisplay:
        mode === 'send'
          ? t('notifCreate.justNow')
          : mode === 'draft'
          ? t('notifCreate.notScheduled')
          : `${formattedDate} ${scheduleTime}`,
      timeSubtext:
        mode === 'send'
          ? t('notifCreate.sentImmediateSub')
          : mode === 'draft'
          ? t('notifCreate.draftSavedSub')
          : t('notifCreate.scheduledSub'),
      recipientsCount: estimatedRecipients,
      recipientsSubtext: mode === 'send' ? t('notifCreate.devicesUnit') : t('notifCreate.expectedUnit'),
      readRate: null,
      readCountText: undefined,
      status: mode === 'send' ? 'sent' : mode === 'draft' ? 'draft' : 'scheduled',
      icon: mode === 'send' ? 'send' : mode === 'draft' ? 'edit_note' : 'schedule_send',
      iconBg: mode === 'send' ? 'bg-primary-fixed' : 'bg-secondary-fixed',
      iconColor: 'text-primary dark:text-primary-fixed-dim',
      deepLink: activeDeepLink,
      bannerImage: hasBanner ? bannerUrl : undefined,
    };

    onSaveCampaign(newItem, mode);
  };

  return (
    <div className="space-y-6 pb-24">
      {/* Top Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('notifCreate.back')}
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">{t('notifCreate.title')}</h1>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-on-surface-variant hidden sm:inline">{t('notifCreate.quickTpl')}</span>
          <select
            defaultValue=""
            aria-label={t('notifCreate.pickTpl')}
            onChange={(e) => {
              if (e.target.value) handleApplyTemplate(e.target.value);
            }}
            className="h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-xs font-bold text-on-surface focus:outline-none focus:border-primary"
          >
            <option value="" disabled>
              {t('notifCreate.pickTpl')}
            </option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 2-Column Main Editor + Live Phone Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Form Cards */}
        <div className="xl:col-span-7 space-y-5">
          {/* Card 1: Content */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim font-extrabold text-xs flex items-center justify-center">
                  1
                </span>
                <h2 className="text-base font-extrabold text-on-surface">{t('notifCreate.step1')}</h2>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">{t('notifCreate.emojiHint')}</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-on-surface">
                  {t('notifCreate.titleLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">{title.length}/200</span>
              </div>
              <input
                type="text"
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={t('notifCreate.titlePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-surface-container-lowest"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-on-surface">
                  {t('notifCreate.bodyLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">{body.length}/1000</span>
              </div>
              <textarea
                rows={4}
                maxLength={1000}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={t('notifCreate.bodyPlaceholder')}
                className="w-full p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-surface-container-lowest"
              />
            </div>

            {/* Banner Upload / Preview */}
            <div>
              <label className="block text-xs font-bold text-on-surface mb-2">
                {t('notifCreate.bannerLabel')}
              </label>
              {hasBanner ? (
                <div className="rounded-xl border border-outline-variant/50 bg-surface-container-low p-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={bannerUrl}
                      alt={bannerName}
                      className="w-16 h-12 rounded-lg object-cover shrink-0 border border-outline-variant/40"
                      fallbackIcon="image"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-on-surface truncate">{bannerName}</p>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-0.5">
                        {t('notifCreate.bannerValid')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <label className="h-8 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container text-[11px] font-bold text-on-surface flex items-center cursor-pointer">
                      {t('notifCreate.changePhoto')}
                      <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() => setHasBanner(false)}
                      className="h-8 w-8 rounded-lg hover:bg-error-container/60 text-error dark:text-red-400 flex items-center justify-center"
                      title={t('notifCreate.removeBannerTitle')}
                      aria-label={t('notifCreate.removeBannerTitle')}
                    >
                      <Trash2 className="w-[18px] h-[18px]" />
                    </button>
                  </div>
                </div>
              ) : (
                <label className="rounded-xl border-2 border-dashed border-outline-variant/60 hover:border-primary/60 bg-surface-container-low/50 p-4 flex items-center justify-center gap-2.5 cursor-pointer transition-colors">
                  <ImagePlus className="w-5 h-5 text-primary dark:text-primary-fixed-dim" />
                  <span className="text-xs font-bold text-on-surface">{t('notifCreate.uploadBanner')}</span>
                  <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                </label>
              )}
            </div>

            {/* Deep Link */}
            <div className="space-y-2.5">
              <label className="block text-xs font-bold text-on-surface">{t('notifCreate.deepLinkLabel')}</label>
              <select
                value={deepLinkPreset}
                aria-label={t('notifCreate.deepLinkLabel')}
                onChange={(e) => setDeepLinkPreset(e.target.value)}
                className="w-full h-10 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
              >
                <option value="app://nutrition/diary">{t('notifCreate.dlDiary')}</option>
                <option value="app://ai-camera">{t('notifCreate.dlCamera')}</option>
                <option value="app://water-log">{t('notifCreate.dlWater')}</option>
                <option value="app://challenges/fasting">{t('notifCreate.dlFasting')}</option>
                <option value="app://membership/vip">{t('notifCreate.dlVip')}</option>
                <option value="custom">{t('notifCreate.dlCustom')}</option>
              </select>

              {deepLinkPreset === 'custom' && (
                <input
                  type="text"
                  value={customDeepLink}
                  onChange={(e) => setCustomDeepLink(e.target.value)}
                  placeholder="app://..."
                  className="w-full h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 font-mono text-xs text-primary dark:text-primary-fixed-dim focus:outline-none focus:border-primary"
                />
              )}
            </div>
          </div>

          {/* Card 2: Audience */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim font-extrabold text-xs flex items-center justify-center">
                  2
                </span>
                <h2 className="text-base font-extrabold text-on-surface">{t('notifCreate.step2')}</h2>
              </div>
              <span className="text-xs font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums">
                {t('notifCreate.devicesCount', { count: estimatedRecipients.toLocaleString(numberLocale) })}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetMode('all')}
                className={`text-left p-4 rounded-xl border transition-all ${
                  targetMode === 'all'
                    ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                    : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-on-surface">{t('notifCreate.allUsersTitle')}</span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      targetMode === 'all' ? 'border-primary' : 'border-outline'
                    }`}
                  >
                    {targetMode === 'all' && <span className="w-2 h-2 rounded-full bg-primary" />}
                  </span>
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">{t('notifCreate.allUsersSub')}</p>
              </button>

              <button
                type="button"
                onClick={() => setTargetMode('segment')}
                className={`text-left p-4 rounded-xl border transition-all ${
                  targetMode === 'segment'
                    ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                    : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-on-surface">{t('notifCreate.segmentTitle')}</span>
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      targetMode === 'segment' ? 'border-primary' : 'border-outline'
                    }`}
                  >
                    {targetMode === 'segment' && <span className="w-2 h-2 rounded-full bg-primary" />}
                  </span>
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">{t('notifCreate.segmentSub')}</p>
              </button>
            </div>

            {targetMode === 'segment' && (
              <div className="rounded-xl bg-surface-container-low p-4 space-y-2.5">
                <p className="text-[11px] font-bold uppercase text-on-surface-variant">
                  {t('notifCreate.segmentPickHint')}
                </p>
                <div className="flex flex-wrap gap-2">
                  {segmentOptions.map((seg) => {
                    const checked = selectedSegments.includes(seg.id);
                    return (
                      <button
                        key={seg.id}
                        type="button"
                        onClick={() => handleToggleSegment(seg.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-1.5 ${
                          checked
                            ? 'bg-primary text-white border-primary shadow-xs'
                            : 'bg-surface-container-lowest text-on-surface border-outline-variant/50 hover:border-primary/50'
                        }`}
                      >
                        {checked ? <CheckCircle2 className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
                        {seg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Card 3: Schedule */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim font-extrabold text-xs flex items-center justify-center">
                  3
                </span>
                <h2 className="text-base font-extrabold text-on-surface">{t('notifCreate.step3')}</h2>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">{t('notifCreate.tzLabel')}</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setScheduleMode('now')}
                className={`text-left p-4 rounded-xl border transition-all ${
                  scheduleMode === 'now'
                    ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                    : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-2">
                  <Zap className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
                  <span className="text-xs font-extrabold text-on-surface">{t('notifCreate.sendNow')}</span>
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">{t('notifCreate.sendNowSub')}</p>
              </button>

              <button
                type="button"
                onClick={() => setScheduleMode('later')}
                className={`text-left p-4 rounded-xl border transition-all ${
                  scheduleMode === 'later'
                    ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                    : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CalendarClock className="w-[18px] h-[18px] text-tertiary" />
                  <span className="text-xs font-extrabold text-on-surface">{t('notifCreate.scheduleLater')}</span>
                </div>
                <p className="text-[11px] text-on-surface-variant mt-1">{t('notifCreate.scheduleLaterSub')}</p>
              </button>
            </div>

            {scheduleMode === 'later' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-surface-container-low p-4">
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">{t('notifCreate.sendDate')}</label>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">{t('notifCreate.sendTime')}</label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right 5 Cols: Sticky Live Phone Preview */}
        <div className="xl:col-span-5 xl:sticky xl:top-[88px] space-y-4">
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-surface-container p-1">
                <button
                  type="button"
                  onClick={() => setDeviceType('iphone')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    deviceType === 'iphone' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  iPhone 16 Pro
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceType('android')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    deviceType === 'android' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
                  }`}
                >
                  Android
                </button>
              </div>

              <div className="inline-flex rounded-xl bg-surface-container p-1">
                <button
                  type="button"
                  onClick={() => setDisplayMode('lockscreen')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    displayMode === 'lockscreen'
                      ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {t('notifCreate.lockscreen')}
                </button>
                <button
                  type="button"
                  onClick={() => setDisplayMode('popup')}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-colors ${
                    displayMode === 'popup'
                      ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {t('notifCreate.popupBanner')}
                </button>
              </div>
            </div>

            {/* Phone Mockup Frame */}
            <div className="mx-auto max-w-[320px] rounded-[38px] p-2.5 bg-[#1b1824] shadow-2xl border-4 border-[#322d40]">
              <div className="relative rounded-[30px] overflow-hidden min-h-[500px] flex flex-col justify-between bg-gradient-to-br from-[#1f1638] via-[#140e24] to-[#0f172a]">
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50" />

                {/* Top Bar & Dynamic Island / Punch Hole */}
                <div className="relative z-10 px-5 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white">
                    <span>18:30</span>
                    {deviceType === 'iphone' ? (
                      <div className="w-24 h-5 rounded-full bg-black border border-white/10" />
                    ) : (
                      <div className="w-3.5 h-3.5 rounded-full bg-black border border-white/15" />
                    )}
                    <div className="flex items-center gap-1">
                      <Signal className="w-3.5 h-3.5" />
                      <Wifi className="w-3.5 h-3.5" />
                      <BatteryFull className="w-[15px] h-[15px]" />
                    </div>
                  </div>

                  {displayMode === 'lockscreen' && (
                    <div className="text-center text-white mt-6 mb-5">
                      <p className="text-[11px] font-semibold opacity-85">{t('notifCreate.mockDate')}</p>
                      <p className="text-5xl font-extrabold tracking-tight tabular-nums mt-0.5">18:30</p>
                    </div>
                  )}

                  {/* Synced Notification Card */}
                  <div
                    className={`rounded-2xl backdrop-blur-xl border p-3.5 shadow-xl ${
                      displayMode === 'popup' ? 'mt-3' : 'mt-2'
                    } ${
                      deviceType === 'iphone'
                        ? 'bg-white/92 dark:bg-[#1e1b2e]/92 text-on-surface border-white/60 dark:border-outline-variant/50'
                        : 'bg-[#fcf8ff]/95 dark:bg-[#1b182a]/95 text-on-surface border-primary/20 dark:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[10px] font-bold text-on-surface-variant mb-1.5">
                      <span className="flex items-center gap-1.5">
                        <SafeImage
                          src={KALLO_ASSETS.logo}
                          alt="Kallo"
                          className="w-4 h-4 rounded-sm object-cover shrink-0"
                          fallbackText="K"
                          fallbackClassName="bg-primary text-white text-[9px]"
                        />
                        <span className="text-on-surface">Kallo Health</span>
                      </span>
                      <span>{t('notifCreate.mockNow')}</span>
                    </div>

                    <div className="flex items-start gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-extrabold text-on-surface leading-snug">
                          {title.trim() || t('notifCreate.mockFallbackTitle')}
                        </p>
                        <p className="text-[11px] text-on-surface-variant mt-1 leading-relaxed line-clamp-3">
                          {body.trim() || t('notifCreate.mockFallbackBody')}
                        </p>
                      </div>
                      {hasBanner && (
                        <SafeImage
                          src={bannerUrl}
                          alt="Thumb"
                          className="w-12 h-12 rounded-xl object-cover shrink-0 border border-outline-variant/40"
                          fallbackIcon="image"
                        />
                      )}
                    </div>

                    {hasBanner && (
                      <div className="mt-2.5 rounded-xl overflow-hidden border border-outline-variant/30 h-24">
                        <SafeImage
                          src={bannerUrl}
                          alt="Banner Preview"
                          className="w-full h-full object-cover"
                          fallbackIcon="image"
                        />
                      </div>
                    )}

                    <div className="mt-2.5 pt-2 border-t border-outline-variant/30 flex items-center justify-between text-[10.5px] font-bold text-primary dark:text-primary-fixed-dim">
                      <span>{t('notifCreate.mockOpenApp')}</span>
                      <span className="text-on-surface-variant font-medium">{t('notifCreate.mockRemindLater')}</span>
                    </div>
                  </div>
                </div>

                {/* Bottom Lockscreen Indicator */}
                <div className="relative z-10 pb-3 pt-6 flex flex-col items-center gap-2 text-white/80">
                  <div className="w-28 h-1 rounded-full bg-white/70" />
                </div>
              </div>
            </div>

            {/* Forecast Card */}
            <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-extrabold text-on-surface">
                <TrendingUp className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
                {t('notifCreate.forecastTitle')}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-surface-container-lowest p-2.5 border border-outline-variant/30">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notifCreate.estOpenRate')}</p>
                  <p className="text-base font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums mt-0.5">—</p>
                </div>
                <div className="rounded-lg bg-surface-container-lowest p-2.5 border border-outline-variant/30">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notifCreate.deliveryRate')}</p>
                  <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">—</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Summary Bar */}
      <div className="fixed bottom-0 left-0 lg:left-[260px] right-0 z-30 bg-surface-container-lowest/95 backdrop-blur-md border-t border-outline-variant/45 px-4 sm:px-6 py-3.5 shadow-lg">
        <div className="max-w-[1600px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <div>
              <span className="text-on-surface-variant">{t('notifCreate.scope')} </span>
              <strong className="text-on-surface tabular-nums">
                {t('notifCreate.scopeDevices', { count: estimatedRecipients.toLocaleString(numberLocale) })}
              </strong>
            </div>
            <span className="hidden sm:inline text-outline-variant">|</span>
            <div>
              <span className="text-on-surface-variant">{t('notifCreate.timing')} </span>
              <strong className="text-primary dark:text-primary-fixed-dim">
                {scheduleMode === 'now'
                  ? t('notifCreate.sendImmediate')
                  : `${scheduleDate.split('-').reverse().join('/')} ${scheduleTime}`}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface"
            >
              {t('common.cancelAction')}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit('draft')}
              className="h-10 px-4 rounded-xl bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-colors"
            >
              {t('notifCreate.saveDraft')}
            </button>
            <button
              type="button"
              onClick={() => handleSubmit(scheduleMode === 'now' ? 'send' : 'schedule')}
              className="h-10 px-5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/25 hover:opacity-95 flex items-center gap-2"
            >
              {scheduleMode === 'now' ? <Send className="w-[18px] h-[18px]" /> : <CalendarClock className="w-[18px] h-[18px]" />}
              {scheduleMode === 'now' ? t('notifCreate.sendImmediate') : t('notifCreate.scheduleBtn')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
