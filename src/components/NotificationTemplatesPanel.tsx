import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Edit3,
  FileText,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  X,
} from 'lucide-react';
import { kalloApi } from '../api/client';
import { useI18n } from '../contexts/LanguageContext';
import { AdminNotificationTemplate } from '../types/kallo';
import { formatDisplayError } from '../utils/errorMessage';
import {
  findForbiddenPlaceholders,
  formatDateTimeVn,
  validateAdminReason,
  validateTemplateCode,
} from '../utils/notificationHelpers';
import { RightSideDrawer } from './RightSideDrawer';
import { Switch } from './Switch';
import { TablePagination } from './TablePagination';
import { ToastMessage } from './Toast';

interface NotificationTemplatesPanelProps {
  onUseTemplate: (template: AdminNotificationTemplate) => void;
  onTemplatesChanged?: () => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
  openCreateSignal?: number;
}

export const NotificationTemplatesPanel: React.FC<NotificationTemplatesPanelProps> = ({
  onUseTemplate,
  onTemplatesChanged,
  onNotify,
  openCreateSignal = 0,
}) => {
  const { lang, t } = useI18n();

  const [templates, setTemplates] = useState<AdminNotificationTemplate[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [loading, setLoading] = useState(false);
  const [hasLoadedOnce, setHasLoadedOnce] = useState(false);
  const fetchSeqRef = useRef(0);

  // Drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<AdminNotificationTemplate | null>(null);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [titleVi, setTitleVi] = useState('');
  const [bodyVi, setBodyVi] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [bodyEn, setBodyEn] = useState('');
  const [pushTitleVi, setPushTitleVi] = useState('');
  const [pushBodyVi, setPushBodyVi] = useState('');
  const [pushTitleEn, setPushTitleEn] = useState('');
  const [pushBodyEn, setPushBodyEn] = useState('');
  const [deepLink, setDeepLink] = useState('');
  const [active, setActive] = useState(true);
  const [reason, setReason] = useState('');
  const [contentLangTab, setContentLangTab] = useState<'vi' | 'en'>('vi');
  const [showPushOverride, setShowPushOverride] = useState(false);
  const [saving, setSaving] = useState(false);

  // Activate / Deactivate Reason Modal
  const [toggleTarget, setToggleTarget] = useState<{
    template: AdminNotificationTemplate;
    nextActive: boolean;
  } | null>(null);
  const [toggleReason, setToggleReason] = useState('');
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  const fetchTemplates = useCallback(async () => {
    const seq = ++fetchSeqRef.current;
    setLoading(true);
    try {
      const res = await kalloApi.listNotificationTemplates({
        q: debouncedSearch || undefined,
        active: statusFilter === 'ALL' ? 'ALL' : statusFilter === 'ACTIVE',
        sort: 'updatedAt,desc',
        page,
        size: pageSize,
      });
      if (seq !== fetchSeqRef.current) return;
      setTemplates(res.items);
      setTotal(res.total);
      setHasLoadedOnce(true);
    } catch (err) {
      if (seq !== fetchSeqRef.current) return;
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      if (seq === fetchSeqRef.current) {
        setLoading(false);
      }
    }
  }, [debouncedSearch, statusFilter, page, pageSize, onNotify, t]);

  useEffect(() => {
    void fetchTemplates();
  }, [fetchTemplates]);

  const openCreateDrawer = useCallback(() => {
    setEditingTemplate(null);
    setCode('');
    setName('');
    setDescription('');
    setTitleVi('');
    setBodyVi('');
    setTitleEn('');
    setBodyEn('');
    setPushTitleVi('');
    setPushBodyVi('');
    setPushTitleEn('');
    setPushBodyEn('');
    setDeepLink('');
    setActive(true);
    setReason('');
    setContentLangTab('vi');
    setShowPushOverride(false);
    setDrawerOpen(true);
  }, []);

  useEffect(() => {
    if (openCreateSignal > 0) {
      openCreateDrawer();
    }
  }, [openCreateSignal, openCreateDrawer]);

  const openEditDrawer = (tpl: AdminNotificationTemplate) => {
    setEditingTemplate(tpl);
    setCode(tpl.code);
    setName(tpl.name);
    setDescription(tpl.description ?? '');
    setTitleVi(tpl.titleVi);
    setBodyVi(tpl.bodyVi);
    setTitleEn(tpl.titleEn ?? '');
    setBodyEn(tpl.bodyEn ?? '');
    setPushTitleVi(tpl.pushTitleVi ?? '');
    setPushBodyVi(tpl.pushBodyVi ?? '');
    setPushTitleEn(tpl.pushTitleEn ?? '');
    setPushBodyEn(tpl.pushBodyEn ?? '');
    setDeepLink(tpl.deepLink ?? '');
    setActive(tpl.active);
    setReason('');
    setContentLangTab('vi');
    setShowPushOverride(
      Boolean(tpl.pushTitleVi || tpl.pushBodyVi || tpl.pushTitleEn || tpl.pushBodyEn)
    );
    setDrawerOpen(true);
  };

  const forbiddenKeys = useMemo(
    () =>
      findForbiddenPlaceholders([
        titleVi,
        bodyVi,
        titleEn,
        bodyEn,
        pushTitleVi,
        pushBodyVi,
        pushTitleEn,
        pushBodyEn,
      ]),
    [titleVi, bodyVi, titleEn, bodyEn, pushTitleVi, pushBodyVi, pushTitleEn, pushBodyEn]
  );

  const editRequiresReason = useMemo(() => {
    if (!editingTemplate) return false;
    const norm = (s: string) => s.trim() || undefined;
    const contentChanged =
      editingTemplate.titleVi !== titleVi.trim() ||
      editingTemplate.bodyVi !== bodyVi.trim() ||
      editingTemplate.titleEn !== norm(titleEn) ||
      editingTemplate.bodyEn !== norm(bodyEn) ||
      editingTemplate.pushTitleVi !== norm(pushTitleVi) ||
      editingTemplate.pushBodyVi !== norm(pushBodyVi) ||
      editingTemplate.pushTitleEn !== norm(pushTitleEn) ||
      editingTemplate.pushBodyEn !== norm(pushBodyEn) ||
      editingTemplate.deepLink !== norm(deepLink);
    return contentChanged || editingTemplate.active !== active;
  }, [
    editingTemplate,
    titleVi,
    bodyVi,
    titleEn,
    bodyEn,
    pushTitleVi,
    pushBodyVi,
    pushTitleEn,
    pushBodyEn,
    deepLink,
    active,
  ]);

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!editingTemplate && !validateTemplateCode(code)) {
      onNotify('error', t('notifTpl.errCodeTitle'), t('notifTpl.errCodeDesc'));
      return;
    }
    if (name.trim().length < 2 || name.trim().length > 100) {
      onNotify('error', t('notifTpl.errNameTitle'), t('notifTpl.errNameDesc'));
      return;
    }
    if (!titleVi.trim() || !bodyVi.trim()) {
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
    if (editingTemplate && editRequiresReason) {
      const reasonErr = validateAdminReason(reason);
      if (reasonErr) {
        onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
        return;
      }
    }

    setSaving(true);
    try {
      const opt = (val: string) => {
        const trimmed = val.trim();
        return trimmed ? trimmed : undefined;
      };
      if (editingTemplate) {
        await kalloApi.updateNotificationTemplate(editingTemplate.id, {
          version: editingTemplate.version,
          name: name.trim(),
          description: opt(description),
          titleVi: titleVi.trim(),
          bodyVi: bodyVi.trim(),
          titleEn: opt(titleEn),
          bodyEn: opt(bodyEn),
          pushTitleVi: opt(pushTitleVi),
          pushBodyVi: opt(pushBodyVi),
          pushTitleEn: opt(pushTitleEn),
          pushBodyEn: opt(pushBodyEn),
          deepLink: opt(deepLink),
          active,
          reason: opt(reason),
        });
        onNotify('success', t('toast.tplUpdated', { name: name.trim() }));
      } else {
        await kalloApi.createNotificationTemplate({
          code: code.trim().toUpperCase(),
          name: name.trim(),
          description: opt(description),
          titleVi: titleVi.trim(),
          bodyVi: bodyVi.trim(),
          titleEn: opt(titleEn),
          bodyEn: opt(bodyEn),
          pushTitleVi: opt(pushTitleVi),
          pushBodyVi: opt(pushBodyVi),
          pushTitleEn: opt(pushTitleEn),
          pushBodyEn: opt(pushBodyEn),
          deepLink: opt(deepLink),
          active,
        });
        onNotify('success', t('toast.tplCreated', { name: name.trim() }));
      }
      setDrawerOpen(false);
      await fetchTemplates();
      onTemplatesChanged?.();
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmToggle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toggleTarget) return;
    if (validateAdminReason(toggleReason)) {
      onNotify('error', t('notif.errReasonTitle'), t('notif.errReasonDesc'));
      return;
    }

    setToggling(true);
    try {
      const payload = {
        version: toggleTarget.template.version,
        reason: toggleReason.trim(),
      };
      if (toggleTarget.nextActive) {
        await kalloApi.activateNotificationTemplate(toggleTarget.template.id, payload);
        onNotify('success', t('toast.tplActivated', { name: toggleTarget.template.name }));
      } else {
        await kalloApi.deactivateNotificationTemplate(toggleTarget.template.id, payload);
        onNotify('info', t('toast.tplDeactivated', { name: toggleTarget.template.name }));
      }
      setToggleTarget(null);
      setToggleReason('');
      await fetchTemplates();
      onTemplatesChanged?.();
    } catch (err) {
      onNotify('error', t('toast.apiError'), formatDisplayError(err, t));
    } finally {
      setToggling(false);
    }
  };

  const toggleReasonError = toggleReason ? validateAdminReason(toggleReason) : null;

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Main Card */}
      <div className="flex-1 min-h-0 flex flex-col rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
        {/* Filter Bar */}
        <div className="shrink-0 px-4 py-2.5 bg-surface-container-low/60 border-b border-outline-variant/25 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-1 flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1 max-w-md">
              <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('notifTpl.searchPlaceholder')}
                className="w-full h-9 pl-9.5 pr-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>

            <select
              value={statusFilter}
              aria-label={t('common.status')}
              onChange={(e) => {
                setStatusFilter(e.target.value as 'ALL' | 'ACTIVE' | 'INACTIVE');
                setPage(1);
              }}
              className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold text-on-surface focus:outline-none focus:border-primary"
            >
              <option value="ALL">{t('notifTpl.statusAll')}</option>
              <option value="ACTIVE">{t('common.active')}</option>
              <option value="INACTIVE">{t('common.inactive')}</option>
            </select>

            <button
              type="button"
              onClick={() => void fetchTemplates()}
              className="h-9 w-9 rounded-xl bg-surface-container-lowest border border-outline-variant/50 hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              title={t('notif.refreshTitle')}
              aria-label={t('notif.refreshTitle')}
            >
              <RefreshCw className={`w-[17px] h-[17px] ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <button
            type="button"
            onClick={openCreateDrawer}
            className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold shadow-sm hover:opacity-95 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            {t('notifTpl.createBtn')}
          </button>
        </div>

        {/* Table */}
        <div className="relative flex-1 min-h-0 overflow-auto">
          {loading && hasLoadedOnce && (
            <div className="sticky top-0 inset-x-0 h-0.5 bg-primary/70 animate-pulse z-20 pointer-events-none" />
          )}
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 z-10 bg-surface-container-low">
              <tr className="bg-surface-container-low border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-2.5 px-4 w-14 text-center">{t('common.colIndex')}</th>
                <th className="py-2.5 px-4">{t('notifTpl.colCode')}</th>
                <th className="py-2.5 px-4">{t('notifTpl.colContent')}</th>
                <th className="py-2.5 px-4">Deep Link</th>
                <th className="py-2.5 px-4">{t('notifTpl.colUpdated')}</th>
                <th className="py-2.5 px-4">{t('common.status')}</th>
                <th className="py-2.5 px-5 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody
              className={`divide-y divide-outline-variant/25 text-xs transition-opacity duration-150 ${
                loading && hasLoadedOnce ? 'opacity-60' : 'opacity-100'
              }`}
            >
              {loading && !hasLoadedOnce && templates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-on-surface-variant">
                    <div className="h-40 flex flex-col items-center justify-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-primary" />
                      <span>{t('notifTpl.loading')}</span>
                    </div>
                  </td>
                </tr>
              ) : templates.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-on-surface-variant">
                    <div className="h-40 flex flex-col items-center justify-center gap-2">
                      <FileText className="w-9 h-9 text-outline" />
                      <span>{t('notifTpl.empty')}</span>
                    </div>
                  </td>
                </tr>
              ) : (
                templates.map((tpl, idx) => (
                  <tr key={tpl.id} className="hover:bg-surface-container-low/50 transition-colors">
                    <td className="py-2.5 px-4 text-center font-bold text-xs text-outline tabular-nums align-top whitespace-nowrap">
                      {(page - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-2.5 px-4 align-top">
                      <span className="inline-flex px-2 py-0.5 rounded-md bg-primary-fixed text-primary dark:text-primary-fixed-dim text-[11px] font-mono font-bold">
                        {tpl.code}
                      </span>
                      <p className="font-bold text-[13px] text-on-surface mt-1">{tpl.name}</p>
                      {tpl.description && (
                        <p className="text-[11px] text-on-surface-variant mt-0.5 line-clamp-1 max-w-xs">
                          {tpl.description}
                        </p>
                      )}
                    </td>

                    <td className="py-2.5 px-4 max-w-md align-top">
                      <p className="font-bold text-on-surface leading-snug">{tpl.titleVi}</p>
                      <p className="text-[11.5px] text-on-surface-variant mt-0.5 line-clamp-1">{tpl.bodyVi}</p>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {tpl.titleEn && (
                          <span className="px-1.5 py-0.5 rounded bg-surface-container text-[10px] font-bold text-on-surface-variant">
                            EN
                          </span>
                        )}
                        {(tpl.pushTitleVi || tpl.pushBodyVi) && (
                          <span className="px-1.5 py-0.5 rounded bg-secondary-fixed text-[10px] font-bold text-on-secondary-fixed">
                            Push Override
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-2.5 px-4 align-top whitespace-nowrap">
                      {tpl.deepLink ? (
                        <span className="font-mono text-[11px] text-primary dark:text-primary-fixed-dim">
                          {tpl.deepLink}
                        </span>
                      ) : (
                        <span className="text-outline">—</span>
                      )}
                    </td>

                    <td className="py-2.5 px-4 align-top whitespace-nowrap">
                      <p className="font-semibold text-on-surface tabular-nums">
                        {formatDateTimeVn(tpl.updatedAt, lang)}
                      </p>
                      <p className="text-[11px] text-on-surface-variant font-mono mt-0.5">v{tpl.version}</p>
                    </td>

                    <td className="py-2.5 px-4 align-top whitespace-nowrap">
                      <Switch
                        checked={tpl.active}
                        onChange={(nextActive) => {
                          setToggleTarget({ template: tpl, nextActive });
                          setToggleReason('');
                        }}
                        checkedLabel={t('common.active')}
                        uncheckedLabel={t('common.inactive')}
                        ariaLabel={`${tpl.name} status`}
                      />
                    </td>

                    <td className="py-2.5 px-5 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={!tpl.active}
                          onClick={() => onUseTemplate(tpl)}
                          title={tpl.active ? t('notifTpl.useTemplate') : t('notifTpl.inactiveHint')}
                          className="h-8 px-2.5 rounded-lg bg-primary-fixed/60 hover:bg-primary-fixed text-primary dark:text-primary-fixed-dim text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-45 disabled:pointer-events-none cursor-pointer transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {t('notifTpl.useBtn')}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditDrawer(tpl)}
                          className="h-8 px-2.5 rounded-lg border border-outline-variant/50 hover:bg-surface-container text-[11px] font-bold text-on-surface inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          {t('common.editShort')}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <TablePagination
          totalItems={total}
          page={page}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          pageSizeOptions={[5, 10, 20, 50]}
          itemLabel={t('notifTpl.itemLabel')}
        />
      </div>

      {/* Create / Edit Template Drawer */}
      <RightSideDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={editingTemplate ? t('notifTpl.drawerEditTitle') : t('notifTpl.drawerCreateTitle')}
        subtitle={
          editingTemplate ? (
            <span className="text-xs font-mono text-on-surface-variant">
              {editingTemplate.code} · v{editingTemplate.version}
            </span>
          ) : undefined
        }
        widthClass="max-w-[580px]"
      >
        <form onSubmit={handleSaveTemplate} className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
            {forbiddenKeys.length > 0 && (
              <div className="rounded-xl bg-error-container/70 text-on-error-container px-3.5 py-2.5 font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{t('notifCreate.errForbiddenDesc', { keys: forbiddenKeys.join(', ') })}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notifTpl.codeLabel')} <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  maxLength={50}
                  disabled={Boolean(editingTemplate)}
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, ''))}
                  placeholder="DINNER_REMINDER_V1"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-xs font-bold uppercase disabled:opacity-60 focus:outline-none focus:border-primary"
                />
                <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notifTpl.codeHint')}</p>
              </div>

              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notifTpl.nameLabel')} <span className="text-error">*</span>
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t('notifTpl.namePlaceholder')}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-on-surface mb-1">{t('notifTpl.descLabel')}</label>
              <input
                type="text"
                maxLength={500}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t('notifTpl.descPlaceholder')}
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
              />
            </div>

            {/* Language Tabs */}
            <div className="rounded-xl border border-outline-variant/40 bg-surface-container-low/40 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-on-surface">{t('notifTpl.inAppSection')}</span>
                <div className="inline-flex rounded-lg bg-surface-container p-0.5">
                  <button
                    type="button"
                    onClick={() => setContentLangTab('vi')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      contentLangTab === 'vi'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    Tiếng Việt *
                  </button>
                  <button
                    type="button"
                    onClick={() => setContentLangTab('en')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      contentLangTab === 'en'
                        ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs'
                        : 'text-on-surface-variant'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>

              {contentLangTab === 'vi' ? (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-bold text-on-surface">
                        {t('notifCreate.titleViLabel')} <span className="text-error">*</span>
                      </label>
                      <span className="text-[10.5px] font-mono text-on-surface-variant">{titleVi.length}/200</span>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={titleVi}
                      onChange={(e) => setTitleVi(e.target.value)}
                      placeholder={t('notifCreate.titlePlaceholder')}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-bold text-on-surface">
                        {t('notifCreate.bodyViLabel')} <span className="text-error">*</span>
                      </label>
                      <span className="text-[10.5px] font-mono text-on-surface-variant">{bodyVi.length}/1000</span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={bodyVi}
                      onChange={(e) => setBodyVi(e.target.value)}
                      placeholder={t('notifCreate.bodyPlaceholder')}
                      className="w-full p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-bold text-on-surface">{t('notifCreate.titleEnLabel')}</label>
                      <span className="text-[10.5px] font-mono text-on-surface-variant">{titleEn.length}/200</span>
                    </div>
                    <input
                      type="text"
                      maxLength={200}
                      value={titleEn}
                      onChange={(e) => setTitleEn(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs font-semibold focus:outline-none focus:border-primary"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <label className="font-bold text-on-surface">{t('notifCreate.bodyEnLabel')}</label>
                      <span className="text-[10.5px] font-mono text-on-surface-variant">{bodyEn.length}/1000</span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1000}
                      value={bodyEn}
                      onChange={(e) => setBodyEn(e.target.value)}
                      className="w-full p-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                    />
                  </div>
                </div>
              )}
              <p className="text-[10.5px] text-on-surface-variant">{t('notifCreate.placeholderHint')}</p>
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
                <div className="p-4 pt-0 space-y-3 border-t border-outline-variant/25">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3">
                    <div>
                      <label className="block font-bold text-on-surface mb-1">Push Title (VI)</label>
                      <input
                        type="text"
                        maxLength={200}
                        value={pushTitleVi}
                        onChange={(e) => setPushTitleVi(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-on-surface mb-1">Push Title (EN)</label>
                      <input
                        type="text"
                        maxLength={200}
                        value={pushTitleEn}
                        onChange={(e) => setPushTitleEn(e.target.value)}
                        className="w-full h-9 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-on-surface mb-1">Push Body (VI)</label>
                      <textarea
                        rows={2}
                        maxLength={1000}
                        value={pushBodyVi}
                        onChange={(e) => setPushBodyVi(e.target.value)}
                        className="w-full p-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/50 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-on-surface mb-1">Push Body (EN)</label>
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

            <div>
              <label className="block font-bold text-on-surface mb-1">{t('notifCreate.deepLinkLabel')}</label>
              <input
                type="text"
                maxLength={200}
                value={deepLink}
                onChange={(e) => setDeepLink(e.target.value)}
                placeholder="app://ai-camera"
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 font-mono text-xs focus:outline-none focus:border-primary"
              />
            </div>

            <div className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low border border-outline-variant/35">
              <div>
                <p className="font-bold text-on-surface">{t('notifTpl.activeLabel')}</p>
                <p className="text-[11px] text-on-surface-variant">{t('notifTpl.activeHint')}</p>
              </div>
              <Switch checked={active} onChange={setActive} ariaLabel={t('notifTpl.activeLabel')} />
            </div>

            {editingTemplate && (
              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notif.reasonLabel')} {editRequiresReason && <span className="text-error">*</span>}
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder={t('notif.reasonPlaceholder')}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                />
                <p className="text-[10.5px] text-on-surface-variant mt-1">{t('notif.reasonHint')}</p>
              </div>
            )}
          </div>

          <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/35 flex justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editingTemplate ? t('common.saveChanges') : t('notifTpl.createSubmit')}</span>
            </button>
          </div>
        </form>
      </RightSideDrawer>

      {/* Activate / Deactivate Reason Modal */}
      {toggleTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setToggleTarget(null)}
        >
          <form
            onSubmit={handleConfirmToggle}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-on-surface">
                {toggleTarget.nextActive
                  ? t('notifTpl.activateModalTitle')
                  : t('notifTpl.deactivateModalTitle')}
              </h3>
              <button
                type="button"
                aria-label={t('common.close')}
                onClick={() => setToggleTarget(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <p className="text-on-surface-variant">
                {t('notifTpl.toggleConfirmDesc', {
                  code: toggleTarget.template.code,
                  name: toggleTarget.template.name,
                })}
              </p>
              <div>
                <label className="block font-bold text-on-surface mb-1">
                  {t('notif.reasonLabel')} <span className="text-error">*</span>
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={toggleReason}
                  onChange={(e) => setToggleReason(e.target.value)}
                  placeholder={t('notif.reasonPlaceholder')}
                  className="w-full p-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:border-primary"
                />
                {toggleReasonError && (
                  <p className="text-[11px] text-error dark:text-red-400 font-semibold mt-1">
                    {t('notif.errReasonDesc')}
                  </p>
                )}
              </div>
            </div>
            <div className="px-5 py-3.5 bg-surface-container-low border-t border-outline-variant/30 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setToggleTarget(null)}
                className="h-9 px-4 rounded-xl border border-outline-variant/60 bg-surface-container-lowest text-xs font-bold text-on-surface cursor-pointer"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={toggling}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
              >
                {toggling && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{t('common.apply')}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
