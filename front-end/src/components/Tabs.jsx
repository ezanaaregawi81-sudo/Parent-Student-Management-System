const Tabs = ({ tabs, active, onChange }) => (
  <div className="flex border-b border-school-line gap-1 sm:gap-2 overflow-x-auto" role="tablist">
    {tabs.map(({ id, label, icon: Icon, badge }) => (
      <button
        key={id}
        type="button"
        role="tab"
        aria-selected={active === id}
        onClick={() => onChange(id)}
        className={`flex items-center space-x-2 px-5 py-3.5 text-[11px] font-extrabold uppercase tracking-[0.12em] transition-colors border-b-[3px] cursor-pointer whitespace-nowrap ${
          active === id
            ? 'bg-white text-school-red border-school-red'
            : 'text-school-muted hover:text-school-ink border-transparent hover:bg-white/70'
        }`}
      >
        <Icon size={18} />
        <span>{label}</span>
        {badge > 0 && (
          <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-school-red text-white text-[10px] flex items-center justify-center">
            {badge}
          </span>
        )}
      </button>
    ))}
  </div>
);

export default Tabs;
