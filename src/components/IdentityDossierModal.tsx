import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw, Sparkles, X } from 'lucide-react';
import { EPISODES, type EpisodeData } from '../data/episodes';

type DossierTab = 'identity' | 'specs' | 'behavior';

interface IdentityDossierModalProps {
  episode: EpisodeData | null;
  activeSlideIndex: number;
  onClose: () => void;
  onSelectEpisode: (index: number) => void;
  onJumpToSlideViaPortal: (index: number) => void;
  onReplayClip: (index: number) => void;
}

export function IdentityDossierModal({
  episode,
  activeSlideIndex,
  onClose,
  onSelectEpisode,
  onJumpToSlideViaPortal,
  onReplayClip,
}: IdentityDossierModalProps) {
  const [tab, setTab] = useState<DossierTab>('identity');
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [episode?.id]);

  useEffect(() => {
    if (!episode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [episode, onClose]);

  if (!episode) return null;

  const currentIdx = episode.index - 1;
  const prevIdx = (currentIdx - 1 + EPISODES.length) % EPISODES.length;
  const nextIdx = (currentIdx + 1) % EPISODES.length;
  const { identity } = episode;
  const isCurrentSlide = currentIdx === activeSlideIndex;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/78 backdrop-blur-md p-4 md:p-8"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`بطاقة هوية ${episode.animalName}`}
    >
      <div
        className="relative flex flex-col w-full max-w-4xl max-h-[90vh] bg-[#141416] border border-white/12 text-white overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Hero Strip */}
        <div className="relative flex flex-col md:flex-row items-stretch border-b border-white/10">
          {/* Plate Thumbnail */}
          <div
            className="relative w-full md:w-72 shrink-0 h-44 md:h-auto overflow-hidden bg-[#0c0c0e]"
            style={{
              backgroundImage: `radial-gradient(circle at 50% 55%, ${episode.color}44 0%, #121213 72%)`,
            }}
          >
            {!imgError && (
              <img
                src={episode.plateUrl}
                alt={episode.animalName}
                referrerPolicy="no-referrer"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#141416] via-transparent to-black/30 md:bg-gradient-to-l md:from-[#141416] md:via-transparent md:to-transparent" />
            <div className="absolute bottom-3 right-3 text-xs text-white/80 font-body tabular-nums">
              الحلقة {episode.arabicNum} من ٩
            </div>
          </div>

          {/* Title & Primary Identity Header */}
          <div className="flex-1 p-6 md:p-7 flex flex-col justify-between gap-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-white/60 font-body mb-2">
                  <span style={{ color: episode.color }}>{episode.categoryLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="italic tracking-wide text-white/75">
                    {episode.scientificName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{identity.statusLabel}</span>
                </div>
                <h2 className="font-ruqaa text-3xl md:text-5xl text-white leading-[1.25]">
                  {episode.animalName}
                </h2>
                <p className="font-body text-sm text-white/65 mt-1.5">
                  {episode.animalSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="إغلاق بطاقة الهوية"
                className="shrink-0 w-10 h-10 flex items-center justify-center border border-white/15 text-white/75 hover:text-white hover:border-white/50 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Key Quick Metrics — Unboxed Hairline Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-white/10 font-body">
              <div>
                <div className="text-[11px] text-white/50 mb-0.5">العمر في البرية</div>
                <div className="text-sm font-medium text-white tabular-nums">
                  {identity.lifespanWild}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-white/50 mb-0.5">الوزن</div>
                <div className="text-sm font-medium text-white tabular-nums">
                  {identity.weight.split('(')[0].trim()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-white/50 mb-0.5">السرعة القصوى</div>
                <div className="text-sm font-medium text-white tabular-nums">
                  {identity.topSpeed.split('·')[0].trim()}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-white/50 mb-0.5">التعداد التقديري</div>
                <div className="text-sm font-medium text-white tabular-nums">
                  {identity.population.split('في')[0].trim()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Tabs */}
        <div className="flex items-center gap-1 px-6 pt-3 border-b border-white/10 bg-[#111113] overflow-x-auto">
          {(
            [
              { id: 'identity', label: 'الهوية والتصنيف العلمي' },
              { id: 'specs', label: 'الأعمار والمواصفات الجسدية' },
              { id: 'behavior', label: 'الغذاء والسلوك والحماية' },
            ] as const
          ).map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`relative px-4 py-3 text-sm font-body whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'text-white font-medium' : 'text-white/50 hover:text-white/85'
                }`}
              >
                {item.label}
                {active && (
                  <span
                    className="absolute bottom-0 right-0 left-0 h-[2px]"
                    style={{ backgroundColor: episode.color }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Scrollable Content Body */}
        <div className="flex-1 overflow-y-auto p-6 md:p-8 font-body space-y-8 custom-scroll">
          {tab === 'identity' && (
            <>
              <div>
                <h3 className="font-ruqaa text-2xl text-white mb-2">نبذة وثائقية</h3>
                <p className="text-sm md:text-base leading-8 text-white/80">{episode.body}</p>
              </div>

              <div>
                <h3 className="font-ruqaa text-2xl text-white mb-4">التصنيف العلمي الكامل</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 gap-y-4 border-t border-b border-white/10 py-5">
                  {[
                    { label: 'المملكة', val: identity.kingdom },
                    { label: 'الشعبة', val: identity.phylum },
                    { label: 'الطائفة', val: identity.animalClass },
                    { label: 'الرتبة', val: identity.order },
                    { label: 'الفصيلة', val: identity.family },
                    { label: 'الجنس', val: identity.genus },
                    { label: 'النوع', val: identity.species },
                    { label: 'رمز الحفظ العالمي', val: `${identity.statusCode} — ${identity.statusLabel}` },
                  ].map((row) => (
                    <div key={row.label}>
                      <div className="text-xs text-white/45 mb-1">{row.label}</div>
                      <div className="text-sm text-white/90 leading-6">{row.val}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs text-white/50 mb-1.5">الموطن الطبيعي</h4>
                  <p className="text-sm text-white/85 leading-7">{identity.habitat}</p>
                </div>
                <div>
                  <h4 className="text-xs text-white/50 mb-1.5">الانتشار الجغرافي</h4>
                  <p className="text-sm text-white/85 leading-7">{identity.regions}</p>
                </div>
              </div>
            </>
          )}

          {tab === 'specs' && (
            <>
              <div>
                <h3 className="font-ruqaa text-2xl text-white mb-4">بطاقة الأعمار والقياسات الدقيقة</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-5 border-t border-b border-white/10 py-5">
                  {[
                    { label: 'العمر في البرية', val: identity.lifespanWild },
                    { label: 'العمر في المحميات', val: identity.lifespanCaptivity },
                    { label: 'الوزن الكلي', val: identity.weight },
                    { label: 'الطول الكلي', val: identity.length },
                    { label: 'الارتفاع / الامتداد', val: identity.heightOrSpan },
                    { label: 'السرعة القصوى', val: identity.topSpeed },
                    { label: 'فترة الحمل / الحضانة', val: identity.gestation },
                    { label: 'التعداد التقديري الحالي', val: identity.population },
                  ].map((spec) => (
                    <div key={spec.label}>
                      <div className="text-xs text-white/45 mb-1">{spec.label}</div>
                      <div className="text-sm text-white/95 leading-6 tabular-nums">{spec.val}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-ruqaa text-2xl text-white mb-4">المواصفات الجسدية والتكيّف البيولوجي</h3>
                <ul className="space-y-3.5">
                  {identity.distinctiveTraits.map((trait, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-3 text-sm text-white/85 leading-7 pb-3.5 border-b border-white/8 last:border-b-0 last:pb-0"
                    >
                      <span
                        className="mt-0.5 text-xs font-medium tabular-nums shrink-0"
                        style={{ color: episode.color }}
                      >
                        ٠{i + 1}.
                      </span>
                      <span>{trait}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {tab === 'behavior' && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-6 border-b border-white/10">
                <div>
                  <h4 className="font-ruqaa text-xl text-white mb-2">النظام الغذائي</h4>
                  <p className="text-sm text-white/80 leading-7">{identity.diet}</p>
                </div>
                <div>
                  <h4 className="font-ruqaa text-xl text-white mb-2">البنية الاجتماعية والسلوك</h4>
                  <p className="text-sm text-white/80 leading-7">{identity.socialStructure}</p>
                </div>
              </div>

              <div className="pb-6 border-b border-white/10">
                <h4 className="font-ruqaa text-xl text-white mb-2">حالة الحفظ والتهديدات البيئية</h4>
                <div className="flex flex-wrap items-center gap-3 text-xs text-white/60 mb-2">
                  <span style={{ color: episode.color }}>{identity.statusLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{identity.population}</span>
                </div>
                <p className="text-sm text-white/80 leading-7">{identity.threats}</p>
              </div>

              <div>
                <h4 className="font-ruqaa text-xl text-white mb-4">حقائق مذهلة من عالم البرية</h4>
                <div className="space-y-3.5">
                  {identity.facts.map((fact, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-3 text-sm text-white/85 leading-7 pb-3.5 border-b border-white/8 last:border-b-0 last:pb-0"
                    >
                      <span
                        className="text-xs font-medium tabular-nums mt-0.5 shrink-0"
                        style={{ color: episode.color }}
                      >
                        ٠{idx + 1}.
                      </span>
                      <p>{fact}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-t border-white/10 bg-[#101012] font-body">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectEpisode(prevIdx)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-white/75 hover:text-white border border-white/15 hover:border-white/40 transition-colors whitespace-nowrap shrink-0"
            >
              <ChevronRight className="w-3.5 h-3.5" />
              <span>{EPISODES[prevIdx].animalName}</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectEpisode(nextIdx)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs text-white/75 hover:text-white border border-white/15 hover:border-white/40 transition-colors whitespace-nowrap shrink-0"
            >
              <span>{EPISODES[nextIdx].animalName}</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-3">
            {isCurrentSlide && episode.videoUrl && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onReplayClip(currentIdx);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white border border-white/25 hover:bg-white hover:text-[#121213] transition-colors whitespace-nowrap shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>إعادة حركة الحيوان</span>
              </button>
            )}

            {!isCurrentSlide && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onJumpToSlideViaPortal(currentIdx);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#121213] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                style={{ backgroundColor: episode.color }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>الانتقال عبر بوابة الشمس</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
