import { useEffect } from 'react';
import { X } from 'lucide-react';

export type InfoModalSection = 'about' | 'conservation' | 'controls' | null;

interface InfoModalProps {
  section: InfoModalSection;
  onClose: () => void;
}

export function InfoModal({ section, onClose }: InfoModalProps) {
  useEffect(() => {
    if (!section) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [section, onClose]);

  if (!section) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-xl bg-[#141416] border border-white/15 p-7 md:p-8 text-white font-body"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
          <h3 className="font-ruqaa text-3xl text-white">
            {section === 'about' && 'عن سلسلة خط البرية'}
            {section === 'conservation' && 'رسالة حماية الحياة البرية'}
            {section === 'controls' && 'دليل التنقل والتفاعل'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 flex items-center justify-center border border-white/15 text-white/70 hover:text-white hover:border-white/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4 text-sm text-white/80 leading-8">
          {section === 'about' && (
            <>
              <p>
                <strong>خط البرية</strong> تجربة وثائقية بصرية وموسوعة تفاعلية عربية بالكامل، تحتفي بتسعة من أعظم كائنات الأرض في مشاهد ليلية غرافيكية تنبض بالحياة عبر تقنية <strong>WebGL</strong>.
              </p>
              <p>
                في كل حلقة، ينعكس قرص الشمس أو القمر على مياهٍ متموجة حيّة، ويمكنك استكشاف بطاقة الهوية الكاملة لكل حيوان: اسمه العلمي وتصنيفه الدقيق وعمره ومواصفاته الجسدية وموطنه الطبيعي.
              </p>
            </>
          )}

          {section === 'conservation' && (
            <>
              <p>
                تستند بيانات الأعمار والتعداد وحالة الحفظ في هذه الموسوعة إلى تصنيفات القائمة الحمراء العالمية للأنواع المهددة بالانقراض، من المها العربي الذي عاد إلى صحاريه بجهود الحماية، إلى الدب القطبي ونمر الثلوج والنمر السيبيري.
              </p>
              <p>
                معرفة هويات الكائنات البرية وفهم أدوارها البيئية هي الخطوة الأولى لحماية موائلها الطبيعية من التغير المناخي وفقدان التنوع الحيوي.
              </p>
            </>
          )}

          {section === 'controls' && (
            <ul className="space-y-3">
              <li className="pb-2.5 border-b border-white/10">
                <strong>الانتقال عبر بوابة الشمس:</strong> مرّر بعجلة الفأرة، أو اسحب للأعلى والأسفل على الشاشات اللمسية، أو اضغط أيقونة الفأرة أسفل الشاشة.
              </li>
              <li className="pb-2.5 border-b border-white/10">
                <strong>اختصارات لوحة المفاتيح:</strong> الأسهم أو مفتاح المسافة للتنقل بين الحيوانات التسعة، و<span dir="ltr">Enter</span> لفتح بطاقة الهوية، و<span dir="ltr">Esc</span> للإغلاق.
              </li>
              <li>
                <strong>قرص الشمس المركزي:</strong> اضغط على زر التشغيل في قلب الشمس أو القمر لفتح بطاقة هوية الحيوان الكاملة ومواصفاته، أو افتح <strong>جميع الحيوانات</strong> للمقارنة المباشرة.
              </li>
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
