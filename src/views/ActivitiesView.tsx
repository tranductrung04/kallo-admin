import React, { useMemo, useState } from 'react';
import { ActivityCategory, ActivityTypeItem, GpsTrackingMode } from '../types/kallo';
import { ToastMessage } from '../components/Toast';
import { ACTIVITY_CATEGORY_IMAGES, getActivityImage } from '../constants/activityImages';
import { SafeImage } from '../components/SafeImage';
import {
  Activity,
  BookOpen,
  Calculator,
  Download,
  Dumbbell,
  Flame,
  ImagePlus,
  Navigation,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { TablePagination } from '../components/TablePagination';
import { RightSideDrawer } from '../components/RightSideDrawer';
import { useI18n } from '../contexts/LanguageContext';
import { translateDomainLabel } from '../utils/i18n';

interface ActivitiesViewProps {
  activities: ActivityTypeItem[];
  onSaveActivity: (item: ActivityTypeItem, isNew: boolean) => void;
  onToggleActive: (id: string) => void;
  onNotify: (type: ToastMessage['type'], title: string, description?: string) => void;
}

const CATEGORIES: ActivityCategory[] = ['Đi bộ', 'Chạy', 'Đạp xe', 'Bơi', 'Gym', 'Thân và tâm', 'Thể thao'];

const CATEGORY_STYLE_MAP: Record<
  ActivityCategory,
  { icon: string; iconBg: string; iconColor: string; categoryBg: string; categoryColor: string }
> = {
  Chạy: {
    icon: 'directions_run',
    iconBg: 'bg-primary-fixed',
    iconColor: 'text-primary dark:text-primary-fixed-dim',
    categoryBg: 'bg-primary-fixed',
    categoryColor: 'text-on-primary-fixed-variant',
  },
  'Đi bộ': {
    icon: 'directions_walk',
    iconBg: 'bg-secondary-fixed',
    iconColor: 'text-primary dark:text-primary-fixed-dim',
    categoryBg: 'bg-secondary-fixed',
    categoryColor: 'text-primary dark:text-primary-fixed-dim',
  },
  'Đạp xe': {
    icon: 'directions_bike',
    iconBg: 'bg-tertiary-fixed',
    iconColor: 'text-tertiary',
    categoryBg: 'bg-tertiary-fixed',
    categoryColor: 'text-on-tertiary-fixed-variant',
  },
  Bơi: {
    icon: 'pool',
    iconBg: 'bg-primary-fixed',
    iconColor: 'text-primary dark:text-primary-fixed-dim',
    categoryBg: 'bg-primary-fixed',
    categoryColor: 'text-on-primary-fixed',
  },
  Gym: {
    icon: 'exercise',
    iconBg: 'bg-surface-container',
    iconColor: 'text-on-surface',
    categoryBg: 'bg-surface-container',
    categoryColor: 'text-on-surface-variant',
  },
  'Thân và tâm': {
    icon: 'self_improvement',
    iconBg: 'bg-secondary-fixed-dim',
    iconColor: 'text-on-secondary-fixed',
    categoryBg: 'bg-secondary-fixed',
    categoryColor: 'text-on-secondary-fixed-variant',
  },
  'Thể thao': {
    icon: 'sports_tennis',
    iconBg: 'bg-tertiary-fixed',
    iconColor: 'text-tertiary',
    categoryBg: 'bg-tertiary-fixed',
    categoryColor: 'text-tertiary',
  },
};

const CATEGORY_IMAGE_MAP: Record<ActivityCategory, string> = ACTIVITY_CATEGORY_IMAGES;

export const ActivitiesView: React.FC<ActivitiesViewProps> = ({
  activities,
  onSaveActivity,
  onToggleActive,
  onNotify,
}) => {
  const { lang, t } = useI18n();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'all' | ActivityCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(5);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ActivityTypeItem | null>(null);
  const [metRefOpen, setMetRefOpen] = useState(false);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [englishName, setEnglishName] = useState('');
  const [category, setCategory] = useState<ActivityCategory>('Chạy');
  const [imageUrl, setImageUrl] = useState('');
  const [imageCustom, setImageCustom] = useState(false);
  const [displayOrder, setDisplayOrder] = useState(9);
  const [metLight, setMetLight] = useState('4.5');
  const [metModerate, setMetModerate] = useState('6.8');
  const [metVigorous, setMetVigorous] = useState('9.5');
  const [gpsMode, setGpsMode] = useState<GpsTrackingMode>('gps');
  const [active, setActive] = useState(true);

  const filteredActivities = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...activities]
      .sort((a, b) => a.displayOrder - b.displayOrder)
      .filter((a) => {
        if (groupFilter !== 'all' && a.category !== groupFilter) return false;
        if (statusFilter === 'active' && !a.active) return false;
        if (statusFilter === 'inactive' && a.active) return false;
        if (
          q &&
          !a.code.toLowerCase().includes(q) &&
          !a.name.toLowerCase().includes(q) &&
          !a.englishName.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [activities, search, groupFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredActivities.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedActivities = filteredActivities.slice((safePage - 1) * pageSize, safePage * pageSize);

  const stats = useMemo(() => {
    const avgMet =
      activities.length > 0
        ? (activities.reduce((acc, a) => acc + a.metModerate, 0) / activities.length).toFixed(1)
        : '0.0';
    const gpsCount = activities.filter((a) => a.gpsMode !== 'none').length;
    return {
      total: activities.length,
      avgMet,
      gpsCount,
    };
  }, [activities]);

  const openCreateModal = () => {
    setEditing(null);
    setCode(`ACT-NEW${Math.floor(10 + Math.random() * 89)}`);
    setName('');
    setEnglishName('');
    setCategory('Gym');
    setImageUrl(CATEGORY_IMAGE_MAP['Gym']);
    setImageCustom(false);
    setDisplayOrder(activities.length + 1);
    setMetLight('3.5');
    setMetModerate('5.8');
    setMetVigorous('8.5');
    setGpsMode('none');
    setActive(true);
    setModalOpen(true);
  };

  const openEditModal = (item: ActivityTypeItem) => {
    setEditing(item);
    setCode(item.code);
    setName(item.name);
    setEnglishName(item.englishName);
    setCategory(item.category);
    setImageUrl(getActivityImage(item.code, item.category, item.image));
    setImageCustom(Boolean(item.image));
    setDisplayOrder(item.displayOrder);
    setMetLight(String(item.metLight));
    setMetModerate(String(item.metModerate));
    setMetVigorous(String(item.metVigorous));
    setGpsMode(item.gpsMode);
    setActive(item.active);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const moderateNum = Number(metModerate);
    const lightNum = Number(metLight) || Number((moderateNum * 0.72).toFixed(1));
    const vigorousNum = Number(metVigorous) || Number((moderateNum * 1.32).toFixed(1));

    if (!code.trim() || !name.trim()) {
      onNotify('error', t('activities.errMissingTitle'), t('activities.errMissingDesc'));
      return;
    }
    if (Number.isNaN(moderateNum) || moderateNum <= 0 || moderateNum > 25) {
      onNotify('error', t('activities.errMetTitle'), t('activities.errMetDesc'));
      return;
    }

    const styles = CATEGORY_STYLE_MAP[category];
    const resolvedImage = imageUrl.trim() || CATEGORY_IMAGE_MAP[category];
    const nextItem: ActivityTypeItem = editing
      ? {
          ...editing,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          englishName: englishName.trim() || editing.englishName,
          category,
          image: resolvedImage,
          displayOrder: Number(displayOrder) || editing.displayOrder,
          metLight: lightNum,
          metModerate: moderateNum,
          metVigorous: vigorousNum,
          gpsMode,
          icon: styles.icon,
          iconBg: styles.iconBg,
          iconColor: styles.iconColor,
          categoryBg: styles.categoryBg,
          categoryColor: styles.categoryColor,
          active,
        }
      : {
          id: `ACT-${Date.now().toString().slice(-3)}`,
          code: code.trim().toUpperCase(),
          name: name.trim(),
          englishName: englishName.trim() || name.trim(),
          category,
          image: resolvedImage,
          displayOrder: Number(displayOrder) || activities.length + 1,
          metLight: lightNum,
          metModerate: moderateNum,
          metVigorous: vigorousNum,
          gpsMode,
          ...styles,
          active,
        };

    onSaveActivity(nextItem, !editing);
    setModalOpen(false);
  };

  const handleExportCsv = () => {
    const header =
      lang === 'en'
        ? 'Order,Code,Activity Name,English Name,Group,Light MET,Moderate MET,Vigorous MET,Status\n'
        : 'Thứ tự,Mã,Tên hoạt động,Tên tiếng Anh,Nhóm,MET Nhẹ,MET Vừa,MET Mạnh,Trạng thái\n';
    const body = filteredActivities
      .map(
        (a) =>
          `${a.displayOrder},"${a.code}","${a.name}","${a.englishName}","${translateDomainLabel(a.category, lang)}",${a.metLight},${a.metModerate},${a.metVigorous},"${
            a.active ? t('activities.statusActive') : t('activities.statusInactive')
          }"`
      )
      .join('\n');
    const blob = new Blob(['\ufeff' + header + body], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = lang === 'en' ? 'kallo-activity-types-met.csv' : 'kallo-loai-hoat-dong-met.csv';
    a.click();
    URL.revokeObjectURL(url);
    onNotify('success', t('activities.exportTitle'), t('activities.exportDesc', { count: filteredActivities.length }));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-on-surface tracking-tight">{t('activities.title')}</h1>
          <p className="text-sm text-on-surface-variant mt-1">{t('activities.subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="h-10 px-3.5 rounded-xl border border-outline-variant/60 bg-surface-container-lowest hover:bg-surface-container-low text-xs font-bold text-on-surface flex items-center gap-2"
          >
            <Download className="w-[18px] h-[18px] text-on-surface-variant" />
            {t('common.exportData')}
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="h-10 px-4 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-md shadow-primary/20 hover:opacity-95 flex items-center gap-2"
          >
            <Plus className="w-[18px] h-[18px]" />
            {t('activities.addBtn')}
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('activities.kpiTotal')}</span>
            <span className="w-9 h-9 rounded-xl bg-primary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.total}</p>
          <p className="text-xs font-semibold text-on-surface-variant mt-1.5">{t('activities.kpiTotalSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('activities.kpiPopular')}</span>
            <span className="w-9 h-9 rounded-xl bg-tertiary-fixed text-tertiary flex items-center justify-center">
              <Dumbbell className="w-5 h-5" />
            </span>
          </div>
          <p className="text-2xl font-extrabold text-on-surface mt-3">{t('activities.kpiPopularVal')}</p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-2">{t('activities.kpiPopularSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('activities.kpiAvgMet')}</span>
            <span className="w-9 h-9 rounded-xl bg-secondary-fixed text-primary dark:text-primary-fixed-dim flex items-center justify-center">
              <Flame className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.avgMet} METs</p>
          <p className="text-xs font-semibold text-on-surface-variant mt-1.5">{t('activities.kpiAvgMetSub')}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface-variant">{t('activities.kpiGps')}</span>
            <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400 flex items-center justify-center">
              <Navigation className="w-5 h-5" />
            </span>
          </div>
          <p className="text-3xl font-extrabold text-on-surface mt-3 tabular-nums">{stats.gpsCount}</p>
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 mt-1.5">{t('activities.kpiGpsSub')}</p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 p-4 shadow-xs flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-[18px] h-[18px] text-outline absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('activities.searchPlaceholder')}
            className="w-full h-10 pl-9.5 pr-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={groupFilter}
            onChange={(e) => {
              setGroupFilter(e.target.value as 'all' | ActivityCategory);
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold"
          >
            <option value="all">{t('activities.groupAll')}</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {translateDomainLabel(cat, lang)}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as 'all' | 'active' | 'inactive');
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl bg-surface-container-low border border-outline-variant/50 text-xs font-semibold"
          >
            <option value="all">{t('activities.statusAll')}</option>
            <option value="active">{t('activities.statusActive')}</option>
            <option value="inactive">{t('activities.statusInactive')}</option>
          </select>

          <button
            type="button"
            onClick={() => {
              setSearch('');
              setGroupFilter('all');
              setStatusFilter('all');
              setPage(1);
            }}
            className="h-10 px-3 rounded-xl border border-outline-variant/50 hover:bg-surface-container text-xs font-bold text-on-surface-variant flex items-center gap-1"
          >
            <RotateCcw className="w-4 h-4" />
            {t('common.reset')}
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant/35 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-surface-container-low/60 border-b border-outline-variant/30 text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3.5 px-4 w-12 text-center">#</th>
                <th className="py-3.5 px-4">{t('activities.colCode')}</th>
                <th className="py-3.5 px-4">{t('activities.colName')}</th>
                <th className="py-3.5 px-4">{t('activities.colGroup')}</th>
                <th className="py-3.5 px-3 text-right">{t('activities.colMetLight')}</th>
                <th className="py-3.5 px-3 text-right text-primary dark:text-primary-fixed-dim">{t('activities.colMetMod')}</th>
                <th className="py-3.5 px-3 text-right">{t('activities.colMetVig')}</th>
                <th className="py-3.5 px-3 text-center">{t('activities.colOrder')}</th>
                <th className="py-3.5 px-4">{t('common.status')}</th>
                <th className="py-3.5 px-5 text-right">{t('common.actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/25 text-xs">
              {filteredActivities.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-on-surface-variant">
                    {t('activities.empty')}
                  </td>
                </tr>
              ) : (
                pagedActivities.map((item, idx) => (
                  <tr key={item.id} className="hover:bg-surface-container-low/50 transition-colors">
                    <td className="py-3.5 px-4 text-center font-bold text-outline tabular-nums">
                      {(safePage - 1) * pageSize + idx + 1}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-mono font-bold text-[11px] px-2 py-0.5 rounded bg-surface-container text-on-surface">
                        {item.code}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 min-w-[220px]">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={getActivityImage(item.code, item.category, item.image)}
                          alt={lang === 'en' && item.englishName ? item.englishName : item.name}
                          className="w-10 h-10 rounded-xl object-cover shrink-0 border border-outline-variant/40 bg-surface-container-low"
                          fallbackText={(lang === 'en' && item.englishName ? item.englishName : item.name).slice(0, 2).toUpperCase()}
                          fallbackClassName={`${item.iconBg} ${item.iconColor} text-xs font-bold`}
                        />
                        <div>
                          <p className="font-bold text-[13px] text-on-surface">
                            {lang === 'en' && item.englishName ? item.englishName : item.name}
                          </p>
                          <p className="text-[11px] text-on-surface-variant">
                            {lang === 'en' ? item.name : item.englishName}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${item.categoryBg} ${item.categoryColor}`}>
                        {translateDomainLabel(item.category, lang)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-on-surface-variant tabular-nums">
                      {item.metLight.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-3 text-right tabular-nums">
                      <span className="inline-flex px-2 py-0.5 rounded-lg bg-primary-fixed text-primary dark:text-primary-fixed-dim font-extrabold">
                        {item.metModerate.toFixed(1)}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 text-right font-semibold text-tertiary tabular-nums">
                      {item.metVigorous.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-3 text-center font-bold text-on-surface tabular-nums">
                      {item.displayOrder}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onToggleActive(item.id)}
                        className="inline-flex items-center gap-2 group"
                        aria-label={`${t('common.status')}: ${lang === 'en' && item.englishName ? item.englishName : item.name}`}
                      >
                        <span
                          className={`w-10 h-5.5 rounded-full p-0.5 transition-colors flex items-center ${
                            item.active ? 'bg-primary justify-end' : 'bg-outline-variant justify-start'
                          }`}
                        >
                          <span className="w-4.5 h-4.5 rounded-full bg-white shadow-xs" />
                        </span>
                        <span
                          className={`text-[11px] font-bold ${
                            item.active ? 'text-emerald-700 dark:text-emerald-400' : 'text-on-surface-variant'
                          }`}
                        >
                          {item.active ? t('common.activate') : t('common.inactive')}
                        </span>
                      </button>
                    </td>
                    <td className="py-3.5 px-5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`${t('common.edit')} ${lang === 'en' && item.englishName ? item.englishName : item.name}`}
                        title={t('common.edit')}
                        className="p-2 rounded-lg text-on-surface-variant hover:bg-primary-fixed hover:text-primary dark:hover:text-primary-fixed-dim transition-colors cursor-pointer"
                      >
                        <Pencil className="w-[18px] h-[18px]" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <TablePagination
          totalItems={filteredActivities.length}
          page={safePage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 8, 10, 20, 50]}
          itemLabel={t('activities.itemLabel')}
        />
      </div>

      {/* Bottom Formula Helper Card */}
      <div className="rounded-2xl bg-gradient-to-r from-primary-fixed/60 via-secondary-fixed/50 to-surface-container-lowest border border-primary/20 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <span className="w-10 h-10 rounded-xl bg-primary text-white flex items-center justify-center shrink-0">
            <Calculator className="w-[22px] h-[22px]" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-on-surface">{t('activities.formulaTitle')}</p>
            <p className="text-xs text-on-surface-variant mt-1">
              {t('activities.formulaDescBefore')}{' '}
              <strong className="text-primary dark:text-primary-fixed-dim">{t('activities.formulaDescMid')}</strong>{' '}
              {t('activities.formulaDescAfter')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMetRefOpen(true)}
          className="h-9.5 px-4 rounded-xl bg-surface-container-lowest border border-primary/30 hover:bg-primary-fixed/40 text-xs font-bold text-primary dark:text-primary-fixed-dim shrink-0 flex items-center gap-1.5"
        >
          <BookOpen className="w-[17px] h-[17px]" />
          {t('activities.metRefBtn')}
        </button>
      </div>

      {/* Right-Side Add/Edit Activity Drawer */}
      <RightSideDrawer
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? t('activities.drawerEditTitle') : t('activities.drawerCreateTitle')}
        subtitle={
          <p className="text-xs font-mono font-bold text-primary dark:text-primary-fixed-dim mt-0.5">
            {t('common.systemCode', { code: code || 'ACT-NEW' })}
          </p>
        }
        closeAriaLabel={t('activities.drawerCloseAria')}
      >
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('activities.codeLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t('activities.codePlaceholder')}
                className="w-full h-10 px-3 rounded-xl border border-outline-variant font-mono text-xs uppercase focus:outline-none focus:border-primary"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('activities.nameLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={t('activities.namePlaceholder')}
                className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">{t('activities.englishNameLabel')}</label>
            <input
              type="text"
              value={englishName}
              onChange={(e) => setEnglishName(e.target.value)}
              placeholder={t('activities.englishNamePlaceholder')}
              className="w-full h-10 px-3.5 rounded-xl border border-outline-variant text-sm focus:outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">
                {t('activities.categoryLabel')} <span className="text-error dark:text-red-400">*</span>
              </label>
              <select
                required
                value={category}
                onChange={(e) => {
                  const nextCat = e.target.value as ActivityCategory;
                  setCategory(nextCat);
                  if (!imageCustom) {
                    setImageUrl(CATEGORY_IMAGE_MAP[nextCat]);
                  }
                }}
                className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold focus:outline-none focus:border-primary"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {translateDomainLabel(cat, lang)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-on-surface mb-1">{t('common.displayOrder')}</label>
              <input
                type="number"
                min={1}
                value={displayOrder}
                onChange={(e) => setDisplayOrder(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
              />
            </div>
          </div>

          {/* Activity Image */}
          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">{t('activities.imageLabel')}</label>
            <div className="flex items-center gap-3">
              <SafeImage
                src={getActivityImage(code, category, imageUrl)}
                alt={name || t('activities.imageLabel')}
                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-outline-variant bg-surface-container-low"
                fallbackText={(name || category).slice(0, 2).toUpperCase()}
                fallbackClassName="bg-primary-fixed text-primary dark:text-primary-fixed-dim text-xs font-bold"
              />
              <input
                type="text"
                value={imageUrl}
                onChange={(e) => {
                  setImageUrl(e.target.value);
                  setImageCustom(true);
                }}
                placeholder={t('activities.imagePlaceholder')}
                className="flex-1 h-10 px-3 rounded-xl border border-outline-variant text-xs focus:outline-none focus:border-primary"
              />
              <label className="h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest hover:bg-surface-container text-xs font-bold text-on-surface inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <ImagePlus className="w-4 h-4 text-primary dark:text-primary-fixed-dim" />
                {t('activities.uploadImage')}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      if (typeof reader.result === 'string') {
                        setImageUrl(reader.result);
                        setImageCustom(true);
                      }
                    };
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            </div>
          </div>

          {/* MET Parameters Box */}
          <div className="rounded-xl bg-primary-fixed/30 border border-primary/20 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-on-surface">{t('activities.metSectionTitle')}</span>
              <span className="text-[11px] font-semibold text-primary dark:text-primary-fixed-dim">0.1 – 25.0 METs</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-on-surface-variant mb-1">{t('activities.metLight')}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="25"
                  value={metLight}
                  onChange={(e) => setMetLight(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                />
              </div>
              <div>
                <label className="block text-[11px] font-extrabold text-primary dark:text-primary-fixed-dim mb-1">
                  {t('activities.colMetMod').replace(' (*)', '')} <span className="text-error dark:text-red-400">*</span>{' '}
                  {t('activities.metModReq')}
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  max="25"
                  required
                  value={metModerate}
                  onChange={(e) => setMetModerate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border-2 border-primary text-sm font-extrabold text-primary dark:text-primary-fixed-dim tabular-nums focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-tertiary mb-1">{t('activities.metVig')}</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="25"
                  value={metVigorous}
                  onChange={(e) => setMetVigorous(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest border border-outline-variant text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-on-surface mb-1">{t('activities.gpsModeLabel')}</label>
            <select
              value={gpsMode}
              onChange={(e) => setGpsMode(e.target.value as GpsTrackingMode)}
              className="w-full h-10 px-3 rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface text-xs font-bold focus:outline-none focus:border-primary"
            >
              <option value="gps">{t('activities.gpsOptGps')}</option>
              <option value="laps">{t('activities.gpsOptLaps')}</option>
              <option value="none">{t('activities.gpsOptNone')}</option>
            </select>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-outline-variant/30">
            <div>
              <p className="text-xs font-bold text-on-surface">{t('activities.statusLabel')}</p>
              <p className="text-[11px] text-on-surface-variant">{t('activities.statusHint')}</p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={active}
              aria-label={t('activities.statusLabel')}
              onClick={() => setActive((p) => !p)}
              className={`relative w-10 h-5.5 rounded-full transition-colors ${
                active ? 'bg-primary' : 'bg-outline-variant'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full bg-white shadow transition-transform ${
                  active ? 'translate-x-4.5' : ''
                }`}
              />
            </button>
          </div>

          <div className="pt-4 flex justify-end gap-2.5 border-t border-outline-variant/30">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 h-10 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:bg-surface-container"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              className="px-5 h-10 rounded-xl bg-gradient-to-r from-primary to-primary-container text-white text-xs font-bold shadow-sm hover:opacity-95"
            >
              {editing ? t('common.saveChanges') : t('activities.saveCreate')}
            </button>
          </div>
        </form>
      </RightSideDrawer>

      {/* MET Reference Modal */}
      {metRefOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 dark:bg-black/75 backdrop-blur-xs"
          onClick={() => setMetRefOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-outline-variant/30 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-on-surface">{t('activities.metRefTitle')}</h3>
              <button
                type="button"
                onClick={() => setMetRefOpen(false)}
                aria-label={t('common.close')}
                className="w-8 h-8 rounded-lg hover:bg-surface-container flex items-center justify-center text-on-surface-variant"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-xs leading-relaxed text-on-surface-variant">
              <p>
                <strong className="text-on-surface">1 MET</strong> {t('activities.metRefP1After')}
              </p>
              <div className="rounded-xl bg-surface-container-low p-3.5 space-y-1.5">
                <p>
                  <strong className="text-on-surface">{t('activities.metRefLightTitle')}</strong>{' '}
                  {t('activities.metRefLightDesc')}
                </p>
                <p>
                  <strong className="text-primary dark:text-primary-fixed-dim">{t('activities.metRefModTitle')}</strong>{' '}
                  {t('activities.metRefModDesc')}
                </p>
                <p>
                  <strong className="text-tertiary">{t('activities.metRefVigTitle')}</strong>{' '}
                  {t('activities.metRefVigDesc')}
                </p>
              </div>
              <p>
                {t('activities.metRefExample')}{' '}
                <code className="font-mono font-bold text-primary dark:text-primary-fixed-dim">
                  8.3 × 65 × 0.75 ≈ 405 kcal
                </code>
                .
              </p>
            </div>
            <div className="px-6 py-4 bg-surface-container-low border-t border-outline-variant/30 flex justify-end">
              <button
                type="button"
                onClick={() => setMetRefOpen(false)}
                className="h-9 px-4 rounded-xl bg-primary text-white text-xs font-bold"
              >
                {t('common.understood')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
