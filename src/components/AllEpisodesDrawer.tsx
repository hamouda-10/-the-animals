import { useEffect, useMemo, useState } from 'react';
import { ArrowUpDown, BookOpen, Compass, Search, X } from 'lucide-react';
import { BIOME_LABELS, EPISODES, type BiomeCategory, type EpisodeData } from '../data/episodes';

interface AllEpisodesDrawerProps {
  open: boolean;
  initialMode?: 'grid' | 'compare';
  activeIndex: number;
  onClose: () => void;
  onJumpToEpisode: (index: number) => void;
  onOpenDossier: (episode: EpisodeData) => void;
}

type SortKey = 'index' | 'lifespan' | 'weight';

export function AllEpisodesDrawer({
  open,
  initialMode = 'grid',
  activeIndex,
  onClose,
  onJumpToEpisode,
  onOpenDossier,
}: AllEpisodesDrawerProps) {
  const [viewMode, setViewMode] = useState<'grid' | 'compare'>(initialMode);
  const [filter, setFilter] = useState<'all' | BiomeCategory>('all');
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('index');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (open) {
      setViewMode(initialMode);
    }
  }, [open, initialMode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = EPISODES.filter((ep) => {
      if (filter !== 'all' && ep.category !== filter) return false;
      if (!q) return true;
      return (
        ep.animalName.toLowerCase().includes(q) ||
        ep.scientificName.toLowerCase().includes(q) ||
        ep.categoryLabel.toLowerCase().includes(q) ||
        ep.identity.family.toLowerCase().includes(q) ||
        ep.identity.habitat.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'lifespan') {
      return [...list].sort((a, b) => b.identity.lifespanSortYears - a.identity.lifespanSortYears);
    }
    if (sortBy === 'weight') {
      return [...list].sort((a, b) => b.identity.weightSortKg - a.identity.weightSortKg);
    }
    return list;
  }, [filter, query, sortBy]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 bg-[#101012]/96 backdrop-blur-xl flex flex-col text-white overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="موسوعة جميع الحيوانات والحلقات"
    >
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 md:px-12 py-5 border-b border-white/10">
        <div>
          <h2 className="font-ruqaa text-3xl md:text-4xl text-white leading-snug">
            موسوعة خط البرية
          </h2>
          <p className="font-body text-xs md:text-sm text-white/55 mt-0.5">
            تسعة كائنات برية · الهويات العلمية، الأعمار، المواصفات، والانتقال المباشر عبر بوابة الشمس
          </p>
        </div>

        <div className="flex items-center gap-3 font-body">
          <div className="flex items-center border border-white/15 bg-white/[0.03] p-1">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'grid'
                  ? 'bg-white text-[#121213] font-medium'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              معرض الحيوانات (٩)
            </button>
            <button
              type="button"
              onClick={() => setViewMode('compare')}
              className={`px-3.5 py-1.5 text-xs transition-colors whitespace-nowrap shrink-0 ${
                viewMode === 'compare'
                  ? 'bg-white text-[#121213] font-medium'
                  : 'text-white/65 hover:text-white'
              }`}
            >
              جدول الأعمار والمواصفات
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الموسوعة"
            className="w-10 h-10 flex items-center justify-center border border-white/15 text-white/75 hover:text-white hover:border-white/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 md:px-12 py-4 border-b border-white/10 bg-[#121214] font-body">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {(Object.keys(BIOME_LABELS) as Array<'all' | BiomeCategory>).map((cat) => {
            const active = filter === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`px-3.5 py-2 text-xs transition-colors whitespace-nowrap shrink-0 border ${
                  active
                    ? 'border-white/80 bg-white/12 text-white font-medium'
                    : 'border-white/10 text-white/60 hover:text-white hover:border-white/30'
                }`}
              >
                {BIOME_LABELS[cat]}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-white/40 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث باسم الحيوان أو الاسم العلمي..."
              className="w-full bg-white/[0.04] border border-white/15 pr-9 pl-3 py-2 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-white/50"
            />
          </div>

          {viewMode === 'compare' && (
            <button
              type="button"
              onClick={() =>
                setSortBy((prev) =>
                  prev === 'index' ? 'lifespan' : prev === 'lifespan' ? 'weight' : 'index'
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-white/15 text-white/75 hover:text-white hover:border-white/40 whitespace-nowrap shrink-0"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>
                ترتيب:{' '}
                {sortBy === 'index' ? 'الحلقة' : sortBy === 'lifespan' ? 'الأطول عمراً' : 'الأثقل وزناً'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-6 md:px-12 py-8 custom-scroll">
        {filtered.length === 0 ? (
          <div className="py-20 text-center font-body text-white/55">
            لا توجد حيوانات مطابقة لبحثك. جرّب مسح نص البحث أو اختيار جميع البيئات.
          </div>
        ) : viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-7 max-w-[1360px] mx-auto">
            {filtered.map((ep) => {
              const epIdx = ep.index - 1;
              const isActive = epIdx === activeIndex;
              return (
                <article
                  key={ep.id}
                  className={`group flex flex-col border transition-colors bg-[#151518] ${
                    isActive ? 'border-white/45' : 'border-white/10 hover:border-white/30'
                  }`}
                >
                  {/* 16:9 Plate Preview */}
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onJumpToEpisode(epIdx);
                    }}
                    className="relative aspect-video w-full overflow-hidden bg-[#0c0c0e] text-right block"
                    style={{
                      backgroundImage: `radial-gradient(circle at 50% 52%, ${ep.color}40 0%, #121213 72%)`,
                    }}
                  >
                    {!failedImages[ep.id] && (
                      <img
                        src={ep.plateUrl}
                        alt={ep.animalName}
                        referrerPolicy="no-referrer"
                        onError={() => setFailedImages((prev) => ({ ...prev, [ep.id]: true }))}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#151518] via-black/15 to-transparent" />
                    <div className="absolute top-3 right-3 text-xs font-body text-white/85 tabular-nums">
                      ٠{ep.arabicNum} / ٠٩
                    </div>
                    <div
                      className="absolute bottom-3 left-3 w-2.5 h-2.5 rounded-full"
                      style={{ backgroundColor: ep.color }}
                      aria-hidden="true"
                    />
                  </button>

                  {/* Card Details */}
                  <div className="flex-1 p-5 flex flex-col justify-between gap-4 font-body">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-white/55 mb-1.5">
                        <span style={{ color: ep.color }}>{ep.categoryLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span dir="ltr" className="italic">
                          {ep.scientificName}
                        </span>
                      </div>

                      <h3 className="font-ruqaa text-2xl text-white leading-[1.3]">
                        {ep.animalName}
                      </h3>
                      <p className="text-xs text-white/60 mt-1 leading-6 line-clamp-2">
                        {ep.body}
                      </p>

                      {/* Clean Unboxed Specs Row */}
                      <div className="grid grid-cols-2 gap-3 mt-4 pt-3.5 border-t border-white/10 text-xs">
                        <div>
                          <span className="text-white/45 block text-[11px]">العمر في البرية</span>
                          <span className="text-white/90 tabular-nums">{ep.identity.lifespanWild}</span>
                        </div>
                        <div>
                          <span className="text-white/45 block text-[11px]">الوزن</span>
                          <span className="text-white/90 tabular-nums">
                            {ep.identity.weight.split('(')[0].trim()}
                          </span>
                        </div>
                        <div className="col-span-2">
                          <span className="text-white/45 text-[11px]">حالة الحفظ: </span>
                          <span className="text-white/85">{ep.identity.statusLabel}</span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2.5 pt-3 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onJumpToEpisode(epIdx);
                        }}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-[#121213] transition-opacity hover:opacity-90 whitespace-nowrap"
                        style={{ backgroundColor: ep.color }}
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>{isActive ? 'المشهد الحالي' : 'دخول عبر البوابة'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenDossier(ep)}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs text-white/80 hover:text-white border border-white/20 hover:border-white/55 transition-colors whitespace-nowrap shrink-0"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>بطاقة الهوية</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* Tabular Comparison Matrix */
          <div className="max-w-[1360px] mx-auto overflow-x-auto border border-white/12 bg-[#141416] font-body">
            <table className="w-full text-right border-collapse min-w-[820px]">
              <thead>
                <tr className="border-b border-white/12 text-xs text-white/55 bg-white/[0.02]">
                  <th className="py-3.5 px-4 font-medium">#</th>
                  <th className="py-3.5 px-4 font-medium">الحيوان والاسم العلمي</th>
                  <th className="py-3.5 px-4 font-medium">الفصيلة والبيئة</th>
                  <th className="py-3.5 px-4 font-medium">العمر في البرية</th>
                  <th className="py-3.5 px-4 font-medium">الوزن</th>
                  <th className="py-3.5 px-4 font-medium">السرعة القصوى</th>
                  <th className="py-3.5 px-4 font-medium">حالة الحفظ</th>
                  <th className="py-3.5 px-4 font-medium text-left">إجراء</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-sm">
                {filtered.map((ep) => {
                  const epIdx = ep.index - 1;
                  return (
                    <tr
                      key={ep.id}
                      className="hover:bg-white/[0.03] transition-colors"
                    >
                      <td className="py-4 px-4 text-xs text-white/50 tabular-nums">
                        ٠{ep.arabicNum}
                      </td>
                      <td className="py-4 px-4">
                        <div className="font-ruqaa text-xl text-white leading-snug">
                          {ep.animalName}
                        </div>
                        <div dir="ltr" className="text-xs text-white/50 italic text-right">
                          {ep.scientificName}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-white/75">
                        <div>{ep.identity.family.split('(')[0].trim()}</div>
                        <div style={{ color: ep.color }} className="mt-0.5">
                          {ep.categoryLabel}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-white/90 tabular-nums">
                        <div>{ep.identity.lifespanWild}</div>
                        <div className="text-white/45 mt-0.5">
                          المحميات: {ep.identity.lifespanCaptivity}
                        </div>
                      </td>
                      <td className="py-4 px-4 text-xs text-white/90 tabular-nums">
                        {ep.identity.weight.split('(')[0].trim()}
                      </td>
                      <td className="py-4 px-4 text-xs text-white/85 tabular-nums">
                        {ep.identity.topSpeed.split('·')[0].trim()}
                      </td>
                      <td className="py-4 px-4 text-xs text-white/80">
                        {ep.identity.statusLabel.split('(')[0].trim()}
                      </td>
                      <td className="py-4 px-4 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenDossier(ep)}
                            className="px-3 py-1.5 text-xs border border-white/20 text-white/85 hover:border-white/60 transition-colors"
                          >
                            الهوية
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onClose();
                              onJumpToEpisode(epIdx);
                            }}
                            className="px-3 py-1.5 text-xs text-[#121213] font-medium hover:opacity-90 transition-opacity"
                            style={{ backgroundColor: ep.color }}
                          >
                            البوابة
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
