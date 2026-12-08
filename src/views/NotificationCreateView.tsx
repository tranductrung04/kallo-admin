import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BatteryFull,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Loader2,
  Plus,
  Save,
  Send,
  Signal,
  Trash2,
  Users,
  Wifi,
  Zap,
} from 'lucide-react';
import { kalloApi } from '../api/client';
import { SafeImage } from '../components/SafeImage';
import { ToastMessage } from '../components/Toast';
import { KALLO_ASSETS } from '../constants/assets';
import { useI18n } from '../contexts/LanguageContext';
import {
  AdminNotificationAudienceEstimate,
  AdminNotificationAudienceOptions,
  AdminNotificationTemplate,
  CampaignSendMode,
  DevicePlatform,
  GoalType,
  NotificationAudienceFilter,
  PushCampaignItem,
} from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import {
  buildVnInstantIso,
  extractPlaceholders,
  findForbiddenPlaceholders,
  generateClientRequestId,
  parseInstantToVnDateTime,
  renderNotificationTemplate,
  validateAdminReason,
} from '../utils/notificationHelpers';

interface NotificationCreateViewProps {
  editingCampaign?: PushCampaignItem | null;
  cloneSource?: PushCampaignItem | null;
  initialTemplateId?: string;
  audienceOptions: AdminNotificationAudienceOptions | null;
  templates: AdminNotificationTemplate[];
  onBack: () => void;
  onSaved: (campaign: PushCampaignItem, mode: CampaignSendMode | 'UPDATE') => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

const DEEP_LINK_PRESETS = [
  'app://nutrition/diary',
  'app://ai-camera',
  'app://water-log',
  'app://membership/vip',
];

export const NotificationCreateView: React.FC<NotificationCreateViewProps> = ({
  editingCampaign,
  cloneSource,
  initialTemplateId,
  audienceOptions,
  templates,
  onBack,
  onSaved,
  onNotify,
}) => {
  const { numberLocale, t } = useI18n();
  const isEditing = Boolean(editingCampaign);
  const seed = editingCampaign ?? cloneSource ?? null;

  const activeTemplates = useMemo(
    () => templates.filter((tpl) => tpl.active || tpl.id === seed?.templateId),
    [templates, seed?.templateId]
  );

  const initialScheduledVn = useMemo(() => {
    const parsed = parseInstantToVnDateTime(seed?.scheduledAt);
    if (parsed) return parsed;
    const plusOneHour = parseInstantToVnDateTime(new Date(Date.now() + 60 * 60 * 1000).toISOString());
    return plusOneHour ?? { date: new Date().toISOString().slice(0, 10), time: '18:30' };
  }, [seed?.scheduledAt]);

  const [name, setName] = useState(() => {
    if (editingCampaign) return editingCampaign.name;
    if (cloneSource) return `${cloneSource.name} (Copy)`.slice(0, 150);
    return '';
  });
  const [templateId, setTemplateId] = useState<string>(
    () => seed?.templateId ?? initialTemplateId ?? ''
  );

  const initialTemplateObj = useMemo(() => {
    const targetId = seed?.templateId ?? initialTemplateId;
    return targetId ? templates.find((item) => item.id === targetId) : undefined;
  }, [seed?.templateId, initialTemplateId, templates]);

  const [titleVi, setTitleVi] = useState(
    () => seed?.titleVi ?? initialTemplateObj?.titleVi ?? ''
  );
  const [bodyVi, setBodyVi] = useState(
    () => seed?.bodyVi ?? initialTemplateObj?.bodyVi ?? ''
  );
  const [titleEn, setTitleEn] = useState(
    () => seed?.titleEn ?? initialTemplateObj?.titleEn ?? ''
  );
  const [bodyEn, setBodyEn] = useState(
    () => seed?.bodyEn ?? initialTemplateObj?.bodyEn ?? ''
  );
  const [pushTitleVi, setPushTitleVi] = useState(
    () => seed?.pushTitleVi ?? initialTemplateObj?.pushTitleVi ?? ''
  );
  const [pushBodyVi, setPushBodyVi] = useState(
    () => seed?.pushBodyVi ?? initialTemplateObj?.pushBodyVi ?? ''
  );
  const [pushTitleEn, setPushTitleEn] = useState(
    () => seed?.pushTitleEn ?? initialTemplateObj?.pushTitleEn ?? ''
  );
  const [pushBodyEn, setPushBodyEn] = useState(
    () => seed?.pushBodyEn ?? initialTemplateObj?.pushBodyEn ?? ''
  );

  const initialDeepLink = seed?.deepLink ?? initialTemplateObj?.deepLink ?? '';
  const isPresetDeepLink = !initialDeepLink || DEEP_LINK_PRESETS.includes(initialDeepLink);
  const [deepLinkPreset, setDeepLinkPreset] = useState(() =>
    !initialDeepLink ? '' : isPresetDeepLink ? initialDeepLink : 'custom'
  );
  const [customDeepLink, setCustomDeepLink] = useState(() =>
    !isPresetDeepLink ? initialDeepLink : ''
  );

  const [variables, setVariables] = useState<Array<{ key: string; value: string }>>(() =>
    seed?.variables
      ? Object.entries(seed.variables).map(([key, value]) => ({ key, value }))
      : []
  );

  const [contentLangTab, setContentLangTab] = useState<'vi' | 'en'>('vi');
  const [showPushOverride, setShowPushOverride] = useState(() =>
    Boolean(
      seed?.pushTitleVi ||
        seed?.pushBodyVi ||
        seed?.pushTitleEn ||
        seed?.pushBodyEn ||
        initialTemplateObj?.pushTitleVi ||
        initialTemplateObj?.pushBodyVi
    )
  );

  // Audience state
  const [targetMode, setTargetMode] = useState<'all' | 'segment'>(() =>
    seed?.audienceFilter?.scope === 'SEGMENT' ? 'segment' : 'all'
  );
  const [selectedPlatforms, setSelectedPlatforms] = useState<DevicePlatform[]>(
    () => seed?.audienceFilter?.platforms ?? []
  );
  const [selectedGoals, setSelectedGoals] = useState<GoalType[]>(
    () => seed?.audienceFilter?.goals ?? []
  );
  const [selectedAppVersions, setSelectedAppVersions] = useState<string[]>(
    () => seed?.audienceFilter?.appVersions ?? []
  );
  const [estimate, setEstimate] = useState<AdminNotificationAudienceEstimate | null>(null);
  const [estimating, setEstimating] = useState(false);

  // Delivery / Schedule / Reason state
  const [scheduleMode, setScheduleMode] = useState<'now' | 'later'>(() =>
    editingCampaign?.status === 'SCHEDULED' || seed?.scheduledAt ? 'later' : 'now'
  );
  const [scheduleDate, setScheduleDate] = useState(initialScheduledVn.date);
  const [scheduleTime, setScheduleTime] = useState(initialScheduledVn.time);
  const [reason, setReason] = useState(() => (editingCampaign ? '' : seed?.reason ?? ''));
  const [confirmLargeAudience, setConfirmLargeAudience] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Preview state
  const [deviceType, setDeviceType] = useState<'iphone' | 'android'>('iphone');
  const [displayMode, setDisplayMode] = useState<'lockscreen' | 'popup'>('lockscreen');
  const [previewLang, setPreviewLang] = useState<'vi' | 'en'>('vi');

  const selectedTemplate = useMemo(
    () => templates.find((tpl) => tpl.id === templateId),
    [templates, templateId]
  );

  const activeDeepLink = useMemo(() => {
    if (deepLinkPreset === 'custom') return customDeepLink.trim();
    return deepLinkPreset.trim();
  }, [deepLinkPreset, customDeepLink]);

  const audienceFilterPayload: NotificationAudienceFilter = useMemo(() => {
    if (targetMode === 'all') {
      return { platforms: [], appVersions: [], goals: [] };
    }
    return {
      platforms: selectedPlatforms,
      appVersions: selectedAppVersions,
      goals: selectedGoals,
    };
  }, [targetMode, selectedPlatforms, selectedAppVersions, selectedGoals]);

  // Idempotency key: regenerate whenever request content changes
  const clientRequestIdRef = useRef<string>(generateClientRequestId());
  const payloadSignature = useMemo(
    () =>
      JSON.stringify({
        name,
        templateId,
        titleVi,
        bodyVi,
        titleEn,
        bodyEn,
        pushTitleVi,
        pushBodyVi,
        pushTitleEn,
        pushBodyEn,
        activeDeepLink,
        variables,
        audienceFilterPayload,
        scheduleMode,
        scheduleDate,
        scheduleTime,
        reason,
      }),
    [
      name,
      templateId,
      titleVi,
      bodyVi,
      titleEn,
      bodyEn,
      pushTitleVi,
      pushBodyVi,
      pushTitleEn,
      pushBodyEn,
      activeDeepLink,
      variables,
      audienceFilterPayload,
      scheduleMode,
      scheduleDate,
      scheduleTime,
      reason,
    ]
  );
  const prevSignatureRef = useRef<string>(payloadSignature);
  useEffect(() => {
    if (prevSignatureRef.current !== payloadSignature) {
      prevSignatureRef.current = payloadSignature;
      clientRequestIdRef.current = generateClientRequestId();
    }
  }, [payloadSignature]);

  // Debounced live audience estimation
  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setEstimating(true);
      kalloApi
        .estimateNotificationAudience(audienceFilterPayload)
        .then((res) => {
          if (!cancelled) {
            setEstimate(res);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setEstimate(null);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setEstimating(false);
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [audienceFilterPayload]);

  const detectedPlaceholders = useMemo(() => {
    const keys = extractPlaceholders([
      titleVi || selectedTemplate?.titleVi,
      bodyVi || selectedTemplate?.bodyVi,
      titleEn || selectedTemplate?.titleEn,
      bodyEn || selectedTemplate?.bodyEn,
      pushTitleVi || selectedTemplate?.pushTitleVi,
      pushBodyVi || selectedTemplate?.pushBodyVi,
      pushTitleEn || selectedTemplate?.pushTitleEn,
      pushBodyEn || selectedTemplate?.pushBodyEn,
    ]);
    return keys.filter((k) => k !== 'displayName');
  }, [
    titleVi,
    bodyVi,
    titleEn,
    bodyEn,
    pushTitleVi,
    pushBodyVi,
    pushTitleEn,
    pushBodyEn,
    selectedTemplate,
  ]);

  const forbiddenKeys = useMemo(
    () =>
      findForbiddenPlaceholders(
        [titleVi, bodyVi, titleEn, bodyEn, pushTitleVi, pushBodyVi, pushTitleEn, pushBodyEn],
        variables.map((v) => v.key)
      ),
    [
      titleVi,
      bodyVi,
      titleEn,
      bodyEn,
      pushTitleVi,
      pushBodyVi,
      pushTitleEn,
      pushBodyEn,
      variables,
    ]
  );

  const variablesRecord = useMemo(() => {
    const rec: Record<string, string> = {};
    for (const pair of variables) {
      const k = pair.key.trim();
      if (k) rec[k] = pair.value;
    }
    return rec;
  }, [variables]);

  const handleSelectTemplate = (nextTemplateId: string) => {
    setTemplateId(nextTemplateId);
    if (!nextTemplateId) return;
    const tpl = templates.find((item) => item.id === nextTemplateId);
    if (!tpl) return;
    setTitleVi(tpl.titleVi);
    setBodyVi(tpl.bodyVi);
    setTitleEn(tpl.titleEn ?? '');
    setBodyEn(tpl.bodyEn ?? '');
    setPushTitleVi(tpl.pushTitleVi ?? '');
    setPushBodyVi(tpl.pushBodyVi ?? '');
    setPushTitleEn(tpl.pushTitleEn ?? '');
    setPushBodyEn(tpl.pushBodyEn ?? '');
    if (tpl.pushTitleVi || tpl.pushBodyVi || tpl.pushTitleEn || tpl.pushBodyEn) {
      setShowPushOverride(true);
    }
    if (!tpl.deepLink) {
      setDeepLinkPreset('');
      setCustomDeepLink('');
    } else if (DEEP_LINK_PRESETS.includes(tpl.deepLink)) {
      setDeepLinkPreset(tpl.deepLink);
      setCustomDeepLink('');
    } else {
      setDeepLinkPreset('custom');
      setCustomDeepLink(tpl.deepLink);
    }
    onNotify('info', t('notifCreate.tplAppliedTitle', { label: tpl.name }), t('notifCreate.tplAppliedDesc'));
  };

  const togglePlatform = (p: DevicePlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const toggleGoal = (g: GoalType) => {
    setSelectedGoals((prev) =>
      prev.includes(g) ? prev.filter((item) => item !== g) : [...prev, g]
    );
  };

  const toggleAppVersion = (v: string) => {
    setSelectedAppVersions((prev) =>
      prev.includes(v) ? prev.filter((item) => item !== v) : [...prev, v]
    );
  };

  const addVariableRow = (key = '') => {
    setVariables((prev) => {
      if (key && prev.some((item) => item.key.trim() === key)) return prev;
      return [...prev, { key, value: '' }];
    });
  };

  const broadcastEnabled = audienceOptions?.broadcastEnabled ?? true;

  const effectiveTitleVi = titleVi.trim() || selectedTemplate?.titleVi || '';
  const effectiveBodyVi = bodyVi.trim() || selectedTemplate?.bodyVi || '';

  const previewRawTitle =
    previewLang === 'en'
      ? pushTitleEn.trim() ||
        titleEn.trim() ||
        selectedTemplate?.pushTitleEn ||
        selectedTemplate?.titleEn ||
        pushTitleVi.trim() ||
        effectiveTitleVi
      : pushTitleVi.trim() || selectedTemplate?.pushTitleVi || effectiveTitleVi;

  const previewRawBody =
    previewLang === 'en'
      ? pushBodyEn.trim() ||
        bodyEn.trim() ||
        selectedTemplate?.pushBodyEn ||
        selectedTemplate?.bodyEn ||
        pushBodyVi.trim() ||
        effectiveBodyVi
      : pushBodyVi.trim() || selectedTemplate?.pushBodyVi || effectiveBodyVi;

  const previewRenderedTitle =
    renderNotificationTemplate(previewRawTitle, variablesRecord) ||
    t('notifCreate.mockFallbackTitle');
  const previewRenderedBody =
    renderNotificationTemplate(previewRawBody, variablesRecord) ||
    t('notifCreate.mockFallbackBody');

  const goalLabel = (goal: GoalType) => {
    if (goal === 'LOSE_WEIGHT') return t('notif.goalLoseWeight');
    if (goal === 'MAINTAIN_WEIGHT') return t('notif.goalMaintainWeight');
    return t('notif.goalGainWeight');
  };

  const optStr = (val: string) => {
    const trimmed = val.trim();
    return trimmed ? trimmed : undefined;
  };

  const handleSubmit = async (mode: CampaignSendMode | 'UPDATE') => {
    const trimmedName = name.trim();
    if (trimmedName.length < 2 || trimmedName.length > 150 || /[\r\n]/.test(trimmedName)) {
      onNotify('error', t('notifCreate.errNameTitle'), t('notifCreate.errNameDesc'));
      return;
    }

    if (!effectiveTitleVi || !effectiveBodyVi) {
      onNotify('error', t('notifCreate.errContentTitle'), t('notifCreate.errContentDesc'));
      return;
    }

    if (forbiddenKeys.length > 0) {
      onNotify(
        'error',
        t('notifCreate.errForbiddenTitle'),
        t('notifCreate.errForbiddenDesc', { keys: forbiddenKeys.join(', ') })
      );
      return;
    }

    for (const pair of variables) {
      if (!pair.key.trim() && pair.value.trim()) {
        onNotify('error', t('notifCreate.errVarKeyTitle'), t('notifCreate.errVarKeyDesc'));
        return;
      }
    }

    const requiresReason =
      mode === 'SEND_NOW' ||
      mode === 'SCHEDULE' ||
      (mode === 'UPDATE' && editingCampaign?.status === 'SCHEDULED');

    if (requiresReason && validateAdminReason(reason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }
    if (!requiresReason && reason.trim() && validateAdminReason(reason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }

    let scheduledIso: string | undefined;
    if (mode === 'SCHEDULE' || (mode === 'UPDATE' && scheduleMode === 'later')) {
      const iso = buildVnInstantIso(scheduleDate, scheduleTime);
      if (!iso || Date.parse(iso) <= Date.now()) {
        onNotify('error', t('notif.errScheduleTimeTitle'), t('notif.errScheduleTimeDesc'));
        return;
      }
      scheduledIso = iso;
    }

    if (mode === 'SEND_NOW' && estimate?.requiresConfirmation && !confirmLargeAudience) {
      onNotify('error', t('notif.errLargeConfirmTitle'), t('notif.errLargeConfirmDesc'));
      return;
    }

    setSubmitting(true);
    try {
      const baseFields = {
        name: trimmedName,
        templateId: templateId || undefined,
        variables: variablesRecord,
        audience: audienceFilterPayload,
        titleVi: optStr(titleVi),
        bodyVi: optStr(bodyVi),
        titleEn: optStr(titleEn),
        bodyEn: optStr(bodyEn),
        pushTitleVi: optStr(pushTitleVi),
        pushBodyVi: optStr(pushBodyVi),
        pushTitleEn: optStr(pushTitleEn),
        pushBodyEn: optStr(pushBodyEn),
        deepLink: optStr(activeDeepLink),
        scheduledAt: scheduledIso,
        reason: optStr(reason),
      };

      if (mode === 'UPDATE' && editingCampaign) {
        const res = await kalloApi.updateCampaign(editingCampaign.id, {
          version: editingCampaign.version,
          ...baseFields,
        });
        onSaved(res.item, 'UPDATE');
      } else {
        const sendMode: CampaignSendMode = mode === 'UPDATE' ? 'DRAFT' : mode;
        const res = await kalloApi.createCampaign({
          clientRequestId: clientRequestIdRef.current,
          mode: sendMode,
          ...baseFields,
          confirmLargeAudience:
            sendMode === 'SEND_NOW' && estimate?.requiresConfirmation
              ? confirmLargeAudience
              : undefined,
        });
        onSaved(res.item, sendMode);
      }
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 pb-28">
      {/* Top Action Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('notifCreate.back')}
          </button>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">
            {isEditing ? t('notifCreate.editTitle') : t('notifCreate.title')}
          </h1>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold text-on-surface-variant hidden sm:inline">
            {t('notifCreate.templateLabel')}
          </span>
          <select
            value={templateId}
            aria-label={t('notifCreate.pickTpl')}
            onChange={(e) => handleSelectTemplate(e.target.value)}
            className="h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/60 text-xs font-bold text-on-surface focus:outline-none focus:border-primary max-w-[260px]"
          >
            <option value="">{t('notifCreate.noTemplateOpt')}</option>
            {activeTemplates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.code} — {tpl.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Broadcast Disabled Banner */}
      {audienceOptions && !broadcastEnabled && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 px-4 py-3 flex items-center gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span className="font-semibold">{t('notif.broadcastDisabledBanner')}</span>
        </div>
      )}

      {/* 2-Column Main Editor + Live Phone Preview */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Form Cards */}
        <div className="xl:col-span-7 space-y-5">
          {/* Card 1: Campaign Name & Content */}
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 shadow-xs space-y-5">
            <div className="flex items-center justify-between border-b border-outline-variant/25 pb-3.5">
              <div className="flex items-center gap-2.5">
                <span className="w-7 h-7 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim font-extrabold text-xs flex items-center justify-center">
                  1
                </span>
                <h2 className="text-base font-extrabold text-on-surface">{t('notifCreate.step1')}</h2>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant">
                {t('notifCreate.placeholderHint')}
              </span>
            </div>

            {forbiddenKeys.length > 0 && (
              <div className="rounded-xl bg-error-container/70 text-on-error-container px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('notifCreate.errForbiddenDesc', { keys: forbiddenKeys.join(', ') })}</span>
              </div>
            )}

            {/* Campaign Internal Name */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-on-surface">
                  {t('notifCreate.campaignNameLabel')} <span className="text-error dark:text-red-400">*</span>
                </label>
                <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                  {name.length}/150
                </span>
              </div>
              <input
                type="text"
                maxLength={150}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('notifCreate.campaignNamePlaceholder')}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low border border-outline-variant/50 text-sm font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary focus:bg-surface-container-lowest"
              />
            </div>

            {/* Bilingual Content Tabs */}
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/40 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-on-surface">{t('notifCreate.inAppContent')}</span>
                <div className="inline-flex rounded-lg bg-surface-container p-0.5">
                  <button
                    type="button"
                    onClick={() => setContentLangTab('vi')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      contentLangTab === 'vi'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Tiếng Việt {!selectedTemplate && '*'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentLangTab('en')}
                    className={`px-3 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors ${
                      contentLangTab === 'en'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              {selectedTemplate && (
                <p className="text-[11px] text-primary dark:text-primary-fixed-dim font-medium">
                  {t('notifCreate.inheritTemplateHint', { code: selectedTemplate.code })}
                </p>
              )}

              {contentLangTab === 'vi' ? (
                <div className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-on-surface">
                        {t('notifCreate.titleViLabel')}{' '}
                        {!selectedTemplate && <span className="text-error dark:text-red-400">*</span>}
                      </label>
                      <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                        {titleVi.length}/200
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={titleVi}
                      onChange={(e) => setTitleVi(e.target.value)}
                      placeholder={
                        selectedTemplate?.titleVi || t('notifCreate.titlePlaceholder')
                      }
                      className="w-full h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-on-surface">
                        {t('notifCreate.bodyViLabel')}{' '}
                        {!selectedTemplate && <span className="text-error dark:text-red-400">*</span>}
                      </label>
                      <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                        {bodyVi.length}/1000
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={bodyVi}
                      onChange={(e) => setBodyVi(e.target.value)}
                      placeholder={selectedTemplate?.bodyVi || t('notifCreate.bodyPlaceholder')}
                      className="w-full p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3.5">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-on-surface">
                        {t('notifCreate.titleEnLabel')}
                      </label>
                      <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                        {titleEn.length}/200
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      placeholder={selectedTemplate?.titleEn || t('notifCreate.titlePlaceholder')}
                      className="w-full h-10 px-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-on-surface">
                        {t('notifCreate.bodyEnLabel')}
                      </label>
                      <span className="text-[11px] font-mono text-on-surface-variant tabular-nums">
                        {bodyEn.length}/1000
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={bodyEn}
                      onChange={(e) => setBodyEn(e.target.value)}
                      placeholder={selectedTemplate?.bodyEn || t('notifCreate.bodyPlaceholder')}
                      className="w-full p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs leading-relaxed text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Collapsible Push Override */}
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/40 overflow-hidden">
              <button
                type="button"
                onClick={() => setShowPushOverride((prev) => !prev)}
                className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface hover:bg-surface-container-low cursor-pointer"
              >
                <span>{t('notifCreate.pushOverrideToggle')}</span>
                {showPushOverride ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showPushOverride && (
                <div className="p-4 pt-3 space-y-3 border-t border-outline-variant/25">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-on-surface mb-1">
                        Push Title (VI)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={pushTitleVi}
                        onChange={(e) => setPushTitleVi(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-on-surface mb-1">
                        Push Title (EN)
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={pushTitleEn}
                        onChange={(e) => setPushTitleEn(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-on-surface mb-1">
                        Push Body (VI)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={pushBodyVi}
                        onChange={(e) => setPushBodyVi(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-on-surface mb-1">
                        Push Body (EN)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={pushBodyEn}
                        onChange={(e) => setPushBodyEn(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Template Variables */}
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/40 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-extrabold text-on-surface">{t('notifCreate.variablesTitle')}</p>
                  <p className="text-[11px] text-on-surface-variant">{t('notifCreate.variablesHint')}</p>
                </div>
                <button
                  type="button"
                  onClick={() => addVariableRow('')}
                  className="h-8 px-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container text-[11px] font-bold text-on-surface inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  {t('notifCreate.addVariable')}
                </button>
              </div>

              {detectedPlaceholders.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] text-on-surface-variant">{t('notifCreate.detectedVars')}</span>
                  {detectedPlaceholders.map((key) => {
                    const alreadyAdded = variables.some((v) => v.key.trim() === key);
                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={alreadyAdded}
                        onClick={() => addVariableRow(key)}
                        className="px-2 py-0.5 rounded-md bg-primary-fixed/60 text-primary dark:text-primary-fixed-dim text-[11px] font-mono font-bold disabled:opacity-50 cursor-pointer"
                      >
                        + {key}
                      </button>
                    );
                  })}
                </div>
              )}

              {variables.length > 0 && (
                <div className="space-y-2">
                  {variables.map((pair, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pair.key}
                        onChange={(e) =>
                          setVariables((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, key: e.target.value } : row))
                          )
                        }
                        placeholder="key"
                        className="w-40 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 font-mono text-xs"
                      />
                      <input
                        type="text"
                        value={pair.value}
                        onChange={(e) =>
                          setVariables((prev) =>
                            prev.map((row, i) => (i === idx ? { ...row, value: e.target.value } : row))
                          )
                        }
                        placeholder={t('notifCreate.varValuePlaceholder')}
                        className="flex-1 h-9 px-3 rounded-lg bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setVariables((prev) => prev.filter((_, i) => i !== idx))}
                        aria-label={t('common.delete')}
                        className="w-9 h-9 rounded-lg hover:bg-error-container/50 text-error dark:text-red-400 flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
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
                <option value="">{t('notifCreate.dlNone')}</option>
                <option value="app://nutrition/diary">{t('notifCreate.dlDiary')}</option>
                <option value="app://ai-camera">{t('notifCreate.dlCamera')}</option>
                <option value="app://water-log">{t('notifCreate.dlWater')}</option>
                <option value="app://membership/vip">{t('notifCreate.dlVip')}</option>
                <option value="custom">{t('notifCreate.dlCustom')}</option>
              </select>

              {deepLinkPreset === 'custom' && (
                <input
                  type="text"
                  maxLength={200}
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
              <span className="text-xs font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums flex items-center gap-1.5">
                {estimating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {estimate
                  ? t('notifCreate.estimateUsersCount', {
                      count: estimate.estimatedUsers.toLocaleString(numberLocale),
                    })
                  : '—'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTargetMode('all')}
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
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
                className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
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
              <div className="rounded-xl bg-surface-container-low p-4 space-y-4">
                {/* Platforms */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-on-surface-variant">
                    {t('notifCreate.platformsLabel')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(audienceOptions?.platforms ?? ['ANDROID', 'IOS']).map((p) => {
                      const active = selectedPlatforms.includes(p);
                      return (
                        <button
                          key={p}
                          type="button"
                          onClick={() => togglePlatform(p)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-primary text-white border-primary shadow-xs'
                              : 'bg-surface-container-lowest text-on-surface border-outline-variant/50 hover:border-primary/50'
                          }`}
                        >
                          {p}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Health Goals */}
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase text-on-surface-variant">
                    {t('notifCreate.goalsLabel')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(audienceOptions?.goals ?? ['LOSE_WEIGHT', 'MAINTAIN_WEIGHT', 'GAIN_WEIGHT']).map((g) => {
                      const active = selectedGoals.includes(g);
                      return (
                        <button
                          key={g}
                          type="button"
                          onClick={() => toggleGoal(g)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                            active
                              ? 'bg-primary text-white border-primary shadow-xs'
                              : 'bg-surface-container-lowest text-on-surface border-outline-variant/50 hover:border-primary/50'
                          }`}
                        >
                          {goalLabel(g)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* App Versions */}
                {(audienceOptions?.appVersions?.length ?? 0) > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold uppercase text-on-surface-variant">
                      {t('notifCreate.appVersionsLabel')}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {audienceOptions?.appVersions.map((ver) => {
                        const active = selectedAppVersions.includes(ver);
                        return (
                          <button
                            key={ver}
                            type="button"
                            onClick={() => toggleAppVersion(ver)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border transition-all cursor-pointer ${
                              active
                                ? 'bg-primary text-white border-primary shadow-xs'
                                : 'bg-surface-container-lowest text-on-surface border-outline-variant/50 hover:border-primary/50'
                            }`}
                          >
                            v{ver}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Card 3: Schedule & Audit Reason */}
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

            {(!isEditing || editingCampaign?.status === 'DRAFT') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setScheduleMode('now')}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    scheduleMode === 'now'
                      ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                      : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Zap className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
                    <span className="text-xs font-extrabold text-on-surface">
                      {isEditing ? t('notifCreate.keepDraftMode') : t('notifCreate.sendNow')}
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    {isEditing ? t('notifCreate.keepDraftSub') : t('notifCreate.sendNowSub')}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setScheduleMode('later')}
                  className={`text-left p-4 rounded-xl border transition-all cursor-pointer ${
                    scheduleMode === 'later'
                      ? 'border-primary bg-primary-fixed/25 ring-2 ring-primary/15'
                      : 'border-outline-variant/50 bg-surface-container-low/50 hover:bg-surface-container-low'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CalendarClock className="w-[18px] h-[18px] text-tertiary" />
                    <span className="text-xs font-extrabold text-on-surface">
                      {t('notifCreate.scheduleLater')}
                    </span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant mt-1">
                    {t('notifCreate.scheduleLaterSub')}
                  </p>
                </button>
              </div>
            )}

            {(scheduleMode === 'later' || editingCampaign?.status === 'SCHEDULED') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-surface-container-low p-4">
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">
                    {t('notifCreate.sendDate')}
                  </label>
                  <input
                    type="date"
                    value={scheduleDate}
                    onChange={(e) => setScheduleDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-on-surface-variant mb-1">
                    {t('notifCreate.sendTime')}
                  </label>
                  <input
                    type="time"
                    value={scheduleTime}
                    onChange={(e) => setScheduleTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold"
                  />
                </div>
              </div>
            )}

            {/* Large Audience Confirmation */}
            {!isEditing && scheduleMode === 'now' && estimate?.requiresConfirmation && (
              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-500/15 border border-amber-200 dark:border-amber-500/30 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={confirmLargeAudience}
                  onChange={(e) => setConfirmLargeAudience(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-primary"
                />
                <span className="text-amber-900 dark:text-amber-200 font-semibold leading-relaxed">
                  {t('notif.largeAudienceConfirm', {
                    count: estimate.estimatedUsers.toLocaleString(numberLocale),
                    threshold: (audienceOptions?.largeAudienceConfirmationThreshold ?? 500).toLocaleString(
                      numberLocale
                    ),
                  })}
                </span>
              </label>
            )}

            {/* Audit Reason */}
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1.5">
                {t('notif.reasonLabel')}{' '}
                <span className="text-[11px] font-normal text-on-surface-variant">
                  ({t('notifCreate.reasonRequiredHint')})
                </span>
              </label>
              <textarea
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder={t('notif.reasonPlaceholder')}
                className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notif.reasonHint')}</p>
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Sticky Live Phone Preview & Real Audience Estimate */}
        <div className="xl:col-span-5 xl:sticky xl:top-[88px] space-y-4">
          <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-surface-container p-1">
                <button
                  type="button"
                  onClick={() => setDeviceType('iphone')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    deviceType === 'iphone'
                      ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  iPhone
                </button>
                <button
                  type="button"
                  onClick={() => setDeviceType('android')}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    deviceType === 'android'
                      ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                      : 'text-on-surface-variant'
                  }`}
                >
                  Android
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="inline-flex rounded-xl bg-surface-container p-1">
                  <button
                    type="button"
                    onClick={() => setPreviewLang('vi')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      previewLang === 'vi'
                        ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    VI
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('en')}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      previewLang === 'en'
                        ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    EN
                  </button>
                </div>

                <div className="inline-flex rounded-xl bg-surface-container p-1">
                  <button
                    type="button"
                    onClick={() => setDisplayMode('lockscreen')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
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
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                      displayMode === 'popup'
                        ? 'bg-surface-container-lowest text-on-surface shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    {t('notifCreate.popupBanner')}
                  </button>
                </div>
              </div>
            </div>

            {/* Phone Mockup Frame */}
            <div className="mx-auto max-w-[320px] rounded-[38px] p-2.5 bg-[#1b1824] shadow-2xl border-4 border-[#322d40]">
              <div className="relative rounded-[30px] overflow-hidden min-h-[450px] flex flex-col justify-between bg-gradient-to-br from-[#1f1638] via-[#140e24] to-[#0f172a]">
                <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/50" />

                <div className="relative z-10 px-5 pt-3">
                  <div className="flex items-center justify-between text-[11px] font-bold text-white">
                    <span>{scheduleMode === 'later' ? scheduleTime : '18:30'}</span>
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
                      <p className="text-[11px] font-semibold opacity-85">{scheduleDate}</p>
                      <p className="text-5xl font-extrabold tracking-tight tabular-nums mt-0.5">
                        {scheduleMode === 'later' ? scheduleTime : '18:30'}
                      </p>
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

                    <p className="text-[12px] font-extrabold text-on-surface leading-snug">
                      {previewRenderedTitle}
                    </p>
                    <p className="text-[11px] text-on-surface-variant mt-1 leading-relaxed line-clamp-4 whitespace-pre-wrap">
                      {previewRenderedBody}
                    </p>

                    {activeDeepLink && (
                      <div className="mt-2.5 pt-2 border-t border-outline-variant/30 flex items-center justify-between text-[10px] font-mono text-primary dark:text-primary-fixed-dim">
                        <span className="truncate">{activeDeepLink}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative z-10 pb-3 pt-6 flex flex-col items-center gap-2 text-white/80">
                  <div className="w-28 h-1 rounded-full bg-white/70" />
                </div>
              </div>
            </div>

            {/* Real Audience Estimate Summary Card */}
            <div className="rounded-xl bg-surface-container-low border border-outline-variant/35 p-4 space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-on-surface">
                <span className="flex items-center gap-2">
                  <Users className="w-[18px] h-[18px] text-primary dark:text-primary-fixed-dim" />
                  {t('notifCreate.estimateCardTitle')}
                </span>
                {estimating && <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />}
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg bg-surface-container-lowest p-2.5 border border-outline-variant/30">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notifCreate.estUsersLabel')}</p>
                  <p className="text-base font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums mt-0.5">
                    {estimate ? estimate.estimatedUsers.toLocaleString(numberLocale) : '—'}
                  </p>
                </div>
                <div className="rounded-lg bg-surface-container-lowest p-2.5 border border-outline-variant/30">
                  <p className="text-[10.5px] text-on-surface-variant">{t('notifCreate.estDevicesLabel')}</p>
                  <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                    {estimate ? estimate.estimatedPushDevices.toLocaleString(numberLocale) : '—'}
                  </p>
                </div>
              </div>

              {estimate && (
                <div className="space-y-1.5 text-[11px] text-on-surface-variant pt-1 border-t border-outline-variant/25">
                  <div className="flex items-center justify-between">
                    <span>Android / iOS</span>
                    <span className="font-bold text-on-surface tabular-nums">
                      {estimate.byPlatform.ANDROID.toLocaleString(numberLocale)} /{' '}
                      {estimate.byPlatform.IOS.toLocaleString(numberLocale)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span>{t('notifCreate.goalsLabel')}</span>
                    <span className="font-semibold text-on-surface tabular-nums text-right">
                      {t('notif.goalLoseWeight')}: {estimate.byGoal.LOSE_WEIGHT.toLocaleString(numberLocale)} ·{' '}
                      {t('notif.goalMaintainWeight')}: {estimate.byGoal.MAINTAIN_WEIGHT.toLocaleString(numberLocale)} ·{' '}
                      {t('notif.goalGainWeight')}: {estimate.byGoal.GAIN_WEIGHT.toLocaleString(numberLocale)}
                    </span>
                  </div>
                </div>
              )}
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
                {estimate
                  ? t('notifCreate.scopeUsersDevices', {
                      users: estimate.estimatedUsers.toLocaleString(numberLocale),
                      devices: estimate.estimatedPushDevices.toLocaleString(numberLocale),
                    })
                  : '—'}
              </strong>
            </div>
            <span className="hidden sm:inline text-outline-variant">|</span>
            <div>
              <span className="text-on-surface-variant">{t('notifCreate.timing')} </span>
              <strong className="text-primary dark:text-primary-fixed-dim">
                {isEditing
                  ? editingCampaign?.status === 'SCHEDULED' || scheduleMode === 'later'
                    ? `${scheduleDate.split('-').reverse().join('/')} ${scheduleTime}`
                    : t('notif.statusDraft')
                  : scheduleMode === 'now'
                    ? t('notifCreate.sendImmediate')
                    : `${scheduleDate.split('-').reverse().join('/')} ${scheduleTime}`}
              </strong>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface cursor-pointer"
            >
              {t('common.cancelAction')}
            </button>

            {isEditing ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit('UPDATE')}
                className="h-10 px-5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/25 hover:opacity-95 flex items-center gap-2 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {t('common.saveChanges')}
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit('DRAFT')}
                  className="h-10 px-4 rounded-xl bg-secondary-fixed hover:bg-secondary-fixed-dim text-on-secondary-fixed text-xs font-bold transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {t('notifCreate.saveDraft')}
                </button>
                <button
                  type="button"
                  disabled={submitting || !broadcastEnabled}
                  title={!broadcastEnabled ? t('notif.broadcastDisabledBanner') : undefined}
                  onClick={() => void handleSubmit(scheduleMode === 'now' ? 'SEND_NOW' : 'SCHEDULE')}
                  className="h-10 px-5 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/25 hover:opacity-95 flex items-center gap-2 disabled:opacity-50 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="w-[18px] h-[18px] animate-spin" />
                  ) : scheduleMode === 'now' ? (
                    <Send className="w-[18px] h-[18px]" />
                  ) : (
                    <CalendarClock className="w-[18px] h-[18px]" />
                  )}
                  {scheduleMode === 'now' ? t('notifCreate.sendImmediate') : t('notifCreate.scheduleBtn')}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
