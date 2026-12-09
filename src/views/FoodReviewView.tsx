import React, { useEffect, useMemo, useState } from 'react';
import { FoodSubmission, SubmissionStatus } from '../types/kallo';
import { kalloApi } from '../api/client';
import { SafeImage } from '../components/SafeImage';
import { KALLO_ASSETS } from '../constants/assets';
import { AlertTriangle, ArrowLeft, X, ZoomIn } from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { useI18n } from '../contexts/LanguageContext';
import { formatShortId } from '../utils/formatId';
import { translateDomainLabel } from '../utils/i18n';

interface FoodReviewViewProps {
  submissions: FoodSubmission[];
  onApprove: (submissionId: string, rewardCoin: boolean) => void;
  onEditThenApprove: (submission: FoodSubmission) => void;
  onReject: (submissionId: string, reason: string) => void;
  onBack: () => void;
}

export const FoodReviewView: React.FC<FoodReviewViewProps> = ({
  submissions,
  onApprove,
  onEditThenApprove,
  onReject,
  onBack,
}) => {
  const { lang, t, numberLocale } = useI18n();
  const [statusTab, setStatusTab] = useState<SubmissionStatus>('pending');
  const [selectedId, setSelectedId] = useState<string>(submissions[0]?.id ?? '');
  const [rewardCoin, setRewardCoin] = useState(true);
  const [rejectNote, setRejectNote] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(4);
  const [detailById, setDetailById] = useState<Record<string, FoodSubmission>>({});

  const quickReasons = useMemo(
    () => [
      t('foodReview.quickReason1'),
      t('foodReview.quickReason2'),
      t('foodReview.quickReason3'),
      t('foodReview.quickReason4'),
    ],
    [t]
  );

  const pendingList = useMemo(() => submissions.filter((s) => s.status === 'pending'), [submissions]);
  const approvedList = useMemo(() => submissions.filter((s) => s.status === 'approved'), [submissions]);
  const rejectedList = useMemo(() => submissions.filter((s) => s.status === 'rejected'), [submissions]);

  const queueList = statusTab === 'pending' ? pendingList : statusTab === 'approved' ? approvedList : rejectedList;

  const totalPages = Math.max(1, Math.ceil(queueList.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedQueue = useMemo(
    () => queueList.slice((safePage - 1) * pageSize, safePage * pageSize),
    [queueList, safePage, pageSize]
  );

  const selectedSummary = useMemo(() => {
    return queueList.find((s) => s.id === selectedId) ?? queueList[0] ?? null;
  }, [queueList, selectedId]);

  useEffect(() => {
    let cancelled = false;
    const id = selectedSummary?.id;
    if (!id || detailById[id]) return;
    kalloApi
      .getSubmission(id)
      .then((res) => {
        if (!cancelled) {
          setDetailById((prev) => ({ ...prev, [id]: res.submission }));
        }
      })
      .catch(() => {
        // ignore background detail fetch failure; keep summary
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSummary?.id, detailById]);

  const activeItem = useMemo(() => {
    if (!selectedSummary) return null;
    const detail = detailById[selectedSummary.id];
    if (!detail) return selectedSummary;
    return {
      ...selectedSummary,
      ...detail,
      image: detail.image || selectedSummary.image,
      ingredients: detail.ingredients.length > 0 ? detail.ingredients : selectedSummary.ingredients,
    };
  }, [selectedSummary, detailById]);

  const handleAppendReason = (chip: string) => {
    setRejectNote((prev) => {
      if (prev.includes(chip)) return prev;
      return prev.trim() ? `${prev.trim()}; ${chip}` : chip;
    });
  };

  return (
    <div className="space-y-5">
      {/* Top Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-primary dark:text-primary-fixed-dim hover:underline mb-1"
          >
            <ArrowLeft className="w-4 h-4" />
            {t('foodReview.back')}
          </button>
          <h1 className="text-2xl font-extrabold text-on-surface tracking-tight">{t('foodReview.title')}</h1>
          <p className="text-[13.5px] text-on-surface-variant mt-0.5">{t('foodReview.subtitle')}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 px-3.5 py-2 text-xs">
            <span className="text-on-surface-variant">{t('foodReview.avgTime')} </span>
            <strong className="text-on-surface tabular-nums">—</strong>
          </div>
          <div className="rounded-xl bg-surface-container-lowest border border-outline-variant/40 px-3.5 py-2 text-xs">
            <span className="text-on-surface-variant">{t('foodReview.approvedToday')} </span>
            <strong className="text-emerald-700 dark:text-emerald-400 tabular-nums">
              {t('foodReview.approvedTodayVal', { count: approvedList.length })}
            </strong>
          </div>
        </div>
      </div>

      {/* Queue Tabs */}
      <div className="inline-flex flex-wrap gap-1.5 p-1 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold">
        <button
          type="button"
          onClick={() => {
            setStatusTab('pending');
            setSelectedId(pendingList[0]?.id ?? '');
            setPage(1);
          }}
          className={`px-3.5 py-2 rounded-lg transition-all tabular-nums ${
            statusTab === 'pending' ? 'bg-surface-container-lowest text-primary dark:text-primary-fixed-dim shadow-xs' : 'text-on-surface-variant'
          }`}
        >
          {t('foodReview.tabPending', { count: pendingList.length })}
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusTab('approved');
            setSelectedId(approvedList[0]?.id ?? '');
            setPage(1);
          }}
          className={`px-3.5 py-2 rounded-lg transition-all tabular-nums ${
            statusTab === 'approved' ? 'bg-surface-container-lowest text-emerald-700 dark:text-emerald-400 shadow-xs' : 'text-on-surface-variant'
          }`}
        >
          {t('foodReview.tabApproved', { count: approvedList.length.toLocaleString(numberLocale) })}
        </button>
        <button
          type="button"
          onClick={() => {
            setStatusTab('rejected');
            setSelectedId(rejectedList[0]?.id ?? '');
            setPage(1);
          }}
          className={`px-3.5 py-2 rounded-lg transition-all tabular-nums ${
            statusTab === 'rejected' ? 'bg-surface-container-lowest text-error dark:text-red-400 shadow-xs' : 'text-on-surface-variant'
          }`}
        >
          {t('foodReview.tabRejected', { count: rejectedList.length })}
        </button>
      </div>

      {/* 2-Column Master-Detail Workstation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Queue Column (4 cols) */}
        <div className="xl:col-span-4 space-y-3">
          {pagedQueue.map((item) => {
            const selected = activeItem?.id === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setRejectNote(item.rejectReason ?? '');
                }}
                className={`w-full text-left rounded-2xl border p-3.5 transition-all flex items-start gap-3 ${
                  selected
                    ? 'bg-primary-fixed/35 border-primary shadow-sm'
                    : 'bg-surface-container-lowest border-outline-variant/35 hover:border-primary/40'
                }`}
              >
                <SafeImage
                  src={item.image}
                  alt={item.foodName}
                  fallbackSrc={KALLO_ASSETS.foodPlaceholder}
                  fallbackImgClassName="w-16 h-16 rounded-xl object-contain p-1.5 bg-surface-container-low shrink-0 border border-outline-variant/30"
                  className="w-16 h-16 rounded-xl object-cover shrink-0 border border-outline-variant/30"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-primary dark:text-primary-fixed-dim" title={item.id}>{formatShortId(item.id)}</span>
                    <span className="text-[11px] text-outline">{item.submittedAt}</span>
                  </div>
                  <p className="text-sm font-extrabold text-on-surface mt-0.5 line-clamp-1">{item.foodName}</p>
                  <p className="text-xs text-on-surface-variant mt-0.5">
                    {item.submitterName} · <strong className="tabular-nums">{item.kcal} kcal</strong>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold tabular-nums ${
                        item.aiConfidence >= 85
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                          : item.aiConfidence >= 70
                            ? 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
                      }`}
                    >
                      {t('foodReview.aiConfidence', { score: item.aiConfidence })}
                    </span>
                    {item.duplicateWarning && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-300 text-[10.5px] font-bold">
                        {t('foodReview.duplicatePct', { pct: item.duplicateWarning.similarity })}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}

          {queueList.length === 0 && (
            <div className="rounded-2xl bg-surface-container-lowest border border-dashed border-outline-variant p-8 text-center text-xs text-on-surface-variant">
              {t('foodReview.emptyQueue')}
            </div>
          )}

          <div className="rounded-2xl overflow-hidden border border-outline-variant/35">
            <TablePagination
              totalItems={queueList.length}
              page={safePage}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              pageSizeOptions={[4, 6, 10, 20]}
              itemLabel={t('foodReview.itemLabel')}
              compact
            />
          </div>
        </div>

        {/* Right Detail Panel (8 cols) */}
        <div className="xl:col-span-8">
          {activeItem ? (
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 sm:p-6 space-y-5">
              {/* Submitter & AI Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-outline-variant/30">
                <div className="flex items-center gap-3">
                  <SafeImage
                    src={activeItem.submitterAvatar}
                    alt={activeItem.submitterName}
                    fallbackSrc={KALLO_ASSETS.userPlaceholder}
                    className="w-10 h-10 rounded-full object-cover border border-primary/20"
                    fallbackText={activeItem.submitterName.slice(0, 2).toUpperCase()}
                  />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary dark:text-primary-fixed-dim" title={activeItem.id}>{formatShortId(activeItem.id)}</span>
                      <span className="text-xs text-outline">· {activeItem.submittedAt}</span>
                    </div>
                    <h2 className="text-xl font-extrabold text-on-surface mt-0.5">{activeItem.foodName}</h2>
                    <p className="text-xs text-on-surface-variant">
                      {t('foodReview.submitter')} <strong>{activeItem.submitterName}</strong> (<span className="font-mono" title={activeItem.submitterId}>{formatShortId(activeItem.submitterId)}</span>) ·{' '}
                      {translateDomainLabel(activeItem.category, lang)}
                    </p>
                  </div>
                </div>

                <div className="px-3.5 py-2 rounded-xl bg-primary-fixed/60 border border-primary/20 text-xs font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums self-start">
                  {t('foodReview.aiConfidenceDetail', { score: activeItem.aiConfidence })}
                </div>
              </div>

              {/* Duplicate Warning Banner */}
              {activeItem.duplicateWarning && (
                <div className="rounded-xl bg-amber-50 border border-amber-300/70 dark:bg-amber-500/15 dark:border-amber-500/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                    <AlertTriangle className="w-5 h-5 text-amber-700 dark:text-amber-400 shrink-0" />
                    <div>
                      <p className="font-extrabold">
                        {t('foodReview.duplicateBanner', { pct: activeItem.duplicateWarning.similarity })}
                      </p>
                      <p className="mt-0.5 text-amber-900 dark:text-amber-200">
                        {t('foodReview.matchedWith')}{' '}
                        <strong className="font-mono" title={activeItem.duplicateWarning.matchedId}>{formatShortId(activeItem.duplicateWarning.matchedId)}</strong> —{' '}
                        {activeItem.duplicateWarning.matchedName}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCompareOpen(true)}
                    className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-200/80 hover:bg-amber-200 text-amber-950 dark:bg-amber-500/25 dark:hover:bg-amber-500/35 dark:text-amber-200 text-xs font-extrabold"
                  >
                    {t('foodReview.viewCompare')}
                  </button>
                </div>
              )}

              {/* Image + Serving & Macro Table */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                <div className="md:col-span-5">
                  <button
                    type="button"
                    onClick={() => setZoomOpen(true)}
                    className="group relative w-full h-52 rounded-2xl overflow-hidden border border-outline-variant/40 block"
                  >
                    <SafeImage
                      src={activeItem.image}
                      alt={activeItem.foodName}
                      fallbackSrc={KALLO_ASSETS.foodPlaceholder}
                      fallbackImgClassName="w-full h-full object-contain p-4 bg-surface-container-low"
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-[11px] font-bold inline-flex items-center gap-1 opacity-90 group-hover:opacity-100">
                      <ZoomIn className="w-3.5 h-3.5" />
                      {t('foodReview.zoomPhoto')}
                    </span>
                  </button>
                </div>

                <div className="md:col-span-7 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-xl bg-surface-container-low p-3">
                      <p className="text-[11px] font-bold text-on-surface-variant">{t('foodReview.declaredPortion')}</p>
                      <p className="text-sm font-extrabold text-on-surface mt-0.5">
                        {activeItem.portionLabel} ({activeItem.portionGrams}g)
                      </p>
                    </div>
                    <div className="rounded-xl bg-primary-fixed/45 p-3">
                      <p className="text-[11px] font-bold text-primary dark:text-primary-fixed-dim">{t('foodReview.totalEnergy')}</p>
                      <p className="text-lg font-extrabold text-primary dark:text-primary-fixed-dim mt-0.5 tabular-nums">{activeItem.kcal} kcal</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-5 gap-2 text-center">
                    {[
                      { label: 'Protein', value: `${activeItem.protein}g`, cls: 'text-sky-700 dark:text-sky-300' },
                      { label: 'Carb', value: `${activeItem.carb}g`, cls: 'text-amber-700 dark:text-amber-300' },
                      { label: 'Fat', value: `${activeItem.fat}g`, cls: 'text-rose-700 dark:text-rose-300' },
                      { label: t('foodReview.fiber'), value: `${activeItem.fiber}g`, cls: 'text-emerald-700 dark:text-emerald-300' },
                      { label: t('foodReview.sodium'), value: `${activeItem.sodium}mg`, cls: 'text-on-surface' },
                    ].map((m) => (
                      <div key={m.label} className="rounded-xl border border-outline-variant/40 p-2">
                        <p className="text-[10.5px] font-bold text-on-surface-variant">{m.label}</p>
                        <p className={`text-xs font-extrabold mt-0.5 tabular-nums ${m.cls}`}>{m.value}</p>
                      </div>
                    ))}
                  </div>

                  <div>
                    <p className="text-xs font-bold text-on-surface mb-2">
                      {t('foodReview.declaredIngredients', { count: activeItem.ingredients.length })}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeItem.ingredients.map((ing) => (
                        <span
                          key={ing}
                          className="px-2.5 py-1 rounded-lg bg-surface-container text-xs font-semibold text-on-surface"
                        >
                          {ing}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Controls for Pending Submissions */}
              {activeItem.status === 'pending' ? (
                <div className="pt-4 border-t border-outline-variant/30 space-y-4">
                  <div>
                    <p className="text-xs font-bold text-on-surface mb-2">{t('foodReview.quickRejectLabel')}</p>
                    <div className="flex flex-wrap gap-2 mb-2.5">
                      {quickReasons.map((chip) => (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleAppendReason(chip)}
                          className="px-2.5 py-1 rounded-full bg-surface-container-low hover:bg-error-container/50 hover:text-error dark:hover:text-red-400 border border-outline-variant/50 text-[11.5px] font-semibold transition-colors"
                        >
                          + {chip}
                        </button>
                      ))}
                    </div>
                    <textarea
                      rows={2}
                      value={rejectNote}
                      onChange={(e) => setRejectNote(e.target.value)}
                      placeholder={t('foodReview.rejectPlaceholder')}
                      className="w-full p-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <label className="inline-flex items-center gap-2 text-xs font-bold text-on-surface cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rewardCoin}
                        onChange={(e) => setRewardCoin(e.target.checked)}
                        className="w-4 h-4 accent-primary"
                      />
                      <span>
                        {t('foodReview.rewardCoinPrefix')}{' '}
                        <span className="text-primary dark:text-primary-fixed-dim">{t('foodReview.rewardCoinAmount')}</span>{' '}
                        {t('foodReview.rewardCoinSuffix')}
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          onReject(activeItem.id, rejectNote.trim() || quickReasons[0]);
                          setRejectNote('');
                        }}
                        className="px-4 h-10 rounded-xl border border-error/40 text-error dark:text-red-400 text-xs font-bold hover:bg-error-container/40"
                      >
                        {t('foodReview.rejectBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditThenApprove(activeItem)}
                        className="px-4 h-10 rounded-xl bg-secondary-container text-on-secondary-container text-xs font-bold hover:opacity-90"
                      >
                        {t('foodReview.editApproveBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => onApprove(activeItem.id, rewardCoin)}
                        className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95"
                      >
                        {t('foodReview.approveBtn')}
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="pt-4 border-t border-outline-variant/30 flex items-center justify-between text-xs">
                  <span
                    className={`px-3 py-1 rounded-full font-bold ${
                      activeItem.status === 'approved'
                        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                        : 'bg-error-container text-on-error-container'
                    }`}
                  >
                    {activeItem.status === 'approved'
                      ? t('foodReview.approvedBadge')
                      : t('foodReview.rejectedBadge', {
                          reason: activeItem.rejectReason || t('foodReview.defaultRejectReason'),
                        })}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-12 text-center text-sm text-on-surface-variant">
              {t('foodReview.emptySelect')}
            </div>
          )}
        </div>
      </div>

      {/* Duplicate Comparison Modal */}
      {compareOpen && activeItem?.duplicateWarning && (
        <div
          onClick={() => setCompareOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 dark:bg-black/75 backdrop-blur-xs p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-surface-container-lowest border border-outline-variant/45 shadow-2xl p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold text-on-surface">{t('foodReview.compareTitle')}</h3>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label={t('common.close')}
                className="p-1 rounded-lg text-on-surface-variant hover:bg-surface-container"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="rounded-xl border border-amber-300 bg-amber-50/50 dark:border-amber-500/35 dark:bg-amber-500/10 p-4 space-y-2">
                <p className="font-bold text-amber-900 dark:text-amber-300">{t('foodReview.newProposal', { id: activeItem.id })}</p>
                <p className="text-sm font-extrabold text-on-surface">{activeItem.foodName}</p>
                <p className="tabular-nums">{t('foodReview.energy')} <strong>{activeItem.kcal} kcal</strong></p>
                <p className="tabular-nums">Protein: <strong>{activeItem.protein}g</strong></p>
                <p className="tabular-nums">Carb: <strong>{activeItem.carb}g</strong></p>
                <p className="tabular-nums">Fat: <strong>{activeItem.fat}g</strong></p>
              </div>
              <div className="rounded-xl border border-primary/30 bg-primary-fixed/25 p-4 space-y-2">
                <p className="font-bold text-primary dark:text-primary-fixed-dim">
                  {t('foodReview.systemDb', { id: formatShortId(activeItem.duplicateWarning.matchedId) })}
                </p>
                <p className="text-sm font-extrabold text-on-surface">{activeItem.duplicateWarning.matchedName}</p>
                <p className="tabular-nums">{t('foodReview.energy')} <strong>{activeItem.duplicateWarning.systemKcal} kcal</strong></p>
                <p className="tabular-nums">Protein: <strong>{activeItem.duplicateWarning.systemProtein}g</strong></p>
                <p className="tabular-nums">Carb: <strong>{activeItem.duplicateWarning.systemCarb}g</strong></p>
                <p className="tabular-nums">Fat: <strong>{activeItem.duplicateWarning.systemFat}g</strong></p>
              </div>
            </div>
            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                className="px-4 h-9 rounded-xl bg-primary text-white text-xs font-bold"
              >
                {t('common.understood')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Zoom Image Lightbox */}
      {zoomOpen && activeItem && (
        <div
          onClick={() => setZoomOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-6"
        >
          <div className="relative max-w-2xl w-full rounded-2xl overflow-hidden bg-black shadow-2xl">
            <SafeImage
              src={activeItem.image}
              alt={activeItem.foodName}
              fallbackSrc={KALLO_ASSETS.foodPlaceholder}
              className="w-full max-h-[80vh] object-contain"
            />
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label={t('common.close')}
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-black/75 text-white hover:bg-black flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
