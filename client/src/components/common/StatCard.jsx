import { TrendingUp, TrendingDown } from 'lucide-react';

const ACCENT_STYLES = {
  blue: 'bg-blue-50 text-[#1677F2]',
  emerald: 'bg-emerald-50 text-[#10B981]',
  purple: 'bg-violet-50 text-[#8B5CF6]',
  amber: 'bg-amber-50 text-[#F59E0B]',
};

export function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  trend,
  trendUp = true,
  accent = 'blue',
  onClick,
  active = false,
}) {
  const interactive = typeof onClick === 'function';
  const Wrapper = interactive ? 'button' : 'div';
  return (
    <Wrapper
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      className={`flex w-full flex-col justify-between rounded-2xl bg-white p-5 text-left shadow-xs ring-1 transition-all ${
        active ? 'ring-2 ring-[#1677F2] shadow-md' : 'ring-slate-200/70 hover:shadow-md'
      } ${interactive ? 'cursor-pointer hover:-translate-y-0.5' : ''}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#64748B]">{label}</p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#142B55] sm:text-3xl">
            {value}
          </p>
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${ACCENT_STYLES[accent] || ACCENT_STYLES.blue}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(trend || subtext) && (
        <div className="mt-4 flex items-center gap-1.5 text-xs">
          {trend && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${
                trendUp ? 'bg-emerald-50 text-[#10B981]' : 'bg-red-50 text-[#EF4444]'
              }`}
            >
              {trendUp ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
              {trend}
            </span>
          )}
          {subtext && <span className="text-[#64748B]">{subtext}</span>}
        </div>
      )}
    </Wrapper>
  );
}
