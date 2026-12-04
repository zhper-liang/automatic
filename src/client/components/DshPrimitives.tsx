import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, SearchIcon } from './Icons.tsx';

export interface DshSelectOption {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  group?: string;
}

export interface DshSelectGroup {
  label: string;
  options: DshSelectOption[];
}

export interface DshSelectProps {
  value: string;
  onChange: (value: string) => void;
  options?: DshSelectOption[];
  groups?: DshSelectGroup[];
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  variant?: 'default' | 'subtle' | 'row' | 'pill';
  align?: 'start' | 'end';
  leadingIcon?: ReactNode;
  minMenuWidth?: number;
  className?: string;
}

export function DshSelect({
  value,
  onChange,
  options,
  groups,
  placeholder = '请选择',
  ariaLabel,
  disabled = false,
  searchable,
  searchPlaceholder = '搜索选项…',
  variant = 'default',
  align = 'start',
  leadingIcon,
  minMenuWidth,
  className = '',
}: DshSelectProps) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const normalizedGroups = useMemo<DshSelectGroup[]>(() => {
    if (groups && groups.length > 0) return groups;
    if (!options || options.length === 0) return [];
    const grouped = new Map<string, DshSelectOption[]>();
    for (const opt of options) {
      const key = opt.group ?? '';
      const arr = grouped.get(key) ?? [];
      arr.push(opt);
      grouped.set(key, arr);
    }
    return [...grouped.entries()].map(([label, opts]) => ({ label, options: opts }));
  }, [options, groups]);

  const flatOptions = useMemo(
    () => normalizedGroups.flatMap((g) => g.options),
    [normalizedGroups],
  );

  const showSearch = searchable ?? flatOptions.length > 10;

  const filteredGroups = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return normalizedGroups;
    return normalizedGroups
      .map((g) => ({
        label: g.label,
        options: g.options.filter(
          (opt) =>
            opt.label.toLowerCase().includes(q) ||
            opt.value.toLowerCase().includes(q) ||
            (opt.description?.toLowerCase().includes(q) ?? false) ||
            g.label.toLowerCase().includes(q),
        ),
      }))
      .filter((g) => g.options.length > 0);
  }, [normalizedGroups, query]);

  const flatFiltered = useMemo(
    () => filteredGroups.flatMap((g) => g.options.filter((o) => !o.disabled)),
    [filteredGroups],
  );

  const selected = flatOptions.find((o) => o.value === value);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(-1);
      setOpenUp(false);
      return;
    }
    if (typeof window !== 'undefined' && rootRef.current?.getBoundingClientRect) {
      const rect = rootRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      setOpenUp(below < 280 && rect.top > below);
    }
    if (showSearch) {
      const id = typeof window !== 'undefined' ? window.setTimeout(() => searchRef.current?.focus(), 10) : undefined;
      return () => {
        if (id !== undefined) window.clearTimeout(id);
      };
    }
  }, [open, showSearch]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onPointerDown = (e: MouseEvent) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const selectValue = (next: string) => {
    onChange(next);
    setOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        if (!disabled) setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (flatFiltered.length ? (idx + 1) % flatFiltered.length : -1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) => (flatFiltered.length ? (idx <= 0 ? flatFiltered.length - 1 : idx - 1) : -1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && flatFiltered[activeIndex]) {
      e.preventDefault();
      selectValue(flatFiltered[activeIndex]!.value);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  let runningIndex = -1;

  return (
    <div
      ref={rootRef}
      className={`ap-dsh-select ap-dsh-select-${variant}${open ? ' open' : ''}${className ? ` ${className}` : ''}`}
      data-dsh-select=""
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        className="ap-dsh-select-trigger"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        onClick={() => !disabled && setOpen((v) => !v)}
      >
        {leadingIcon && <span className="ap-dsh-select-icon">{leadingIcon}</span>}
        <span className={`ap-dsh-select-value${selected ? '' : ' placeholder'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="ap-dsh-select-chevron">
          <ChevronDownIcon size={13} />
        </span>
      </button>

      {open && (
        <div
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className={`ap-dsh-menu ap-dsh-menu-${align}${openUp ? ' ap-dsh-menu-up' : ''}`}
          style={minMenuWidth ? { minWidth: minMenuWidth } : undefined}
        >
          {showSearch && (
            <div className="ap-dsh-menu-search">
              <SearchIcon size={13} />
              <input
                ref={searchRef}
                type="text"
                className="ap-dsh-menu-search-input"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActiveIndex(0);
                }}
              />
            </div>
          )}

          <div className="ap-dsh-menu-scroll">
            {filteredGroups.length === 0 ? (
              <div className="ap-dsh-menu-empty">无匹配选项</div>
            ) : (
              filteredGroups.map((group) => (
                <div key={group.label || '__default'} className="ap-dsh-menu-group">
                  {group.label && <div className="ap-dsh-menu-group-label">{group.label}</div>}
                  {group.options.map((opt) => {
                    if (!opt.disabled) runningIndex += 1;
                    const isSelected = opt.value === value;
                    const isHighlighted = !opt.disabled && runningIndex === activeIndex;
                    return (
                      <button
                        key={`${group.label}:${opt.value}`}
                        type="button"
                        role="option"
                        aria-selected={isSelected}
                        disabled={opt.disabled}
                        className={`ap-dsh-menu-item${isSelected ? ' selected' : ''}${isHighlighted ? ' highlighted' : ''}`}
                        onClick={() => selectValue(opt.value)}
                      >
                        <span className="ap-dsh-menu-item-body">
                          <span className="ap-dsh-menu-item-label">{opt.label}</span>
                          {opt.description && (
                            <span className="ap-dsh-menu-item-desc">{opt.description}</span>
                          )}
                        </span>
                        <span className="ap-dsh-menu-item-check">
                          {isSelected ? <CheckIcon size={13} /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function DshSwitch({
  checked,
  onChange,
  disabled = false,
  ariaLabel,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      disabled={disabled}
      className={`ap-switch${checked ? ' checked' : ''}`}
      onClick={() => !disabled && onChange(!checked)}
    >
      <span className="ap-switch-thumb" />
    </button>
  );
}

export function DshFilterPills<T extends string>({
  items,
  value,
  onChange,
  ariaLabel,
}: {
  items: ReadonlyArray<{ value: T; label: string; count?: number }>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div className="ap-filter-pills" role="tablist" aria-label={ariaLabel}>
      {items.map((item) => {
        const active = item.value === value;
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={active}
            className={`ap-filter-pill${active ? ' active' : ''}`}
            onClick={() => onChange(item.value)}
          >
            <span>{item.label}</span>
            {typeof item.count === 'number' && item.count > 0 && (
              <span className="ap-filter-pill-count">{item.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function DshSplitButton({
  label,
  icon,
  onClick,
  menuItems,
  disabled = false,
  menuAriaLabel = '更多创建方式',
}: {
  label: string;
  icon?: ReactNode;
  onClick: () => void;
  menuItems: ReadonlyArray<{ label: string; description?: string; onClick: () => void }>;
  disabled?: boolean;
  menuAriaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onPointerDown = (e: MouseEvent) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="ap-split-btn-wrap">
      <div className="ap-split-btn">
        <button
          type="button"
          className="ap-split-primary"
          disabled={disabled}
          onClick={onClick}
        >
          {icon}
          <span>{label}</span>
        </button>
        <button
          type="button"
          className="ap-split-more"
          disabled={disabled}
          aria-label={menuAriaLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <ChevronDownIcon size={13} />
        </button>
      </div>
      {open && (
        <div className="ap-dsh-menu ap-dsh-menu-end" role="menu" style={{ minWidth: 210 }}>
          <div className="ap-dsh-menu-scroll">
            {menuItems.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="ap-dsh-menu-item"
                onClick={() => {
                  setOpen(false);
                  item.onClick();
                }}
              >
                <span className="ap-dsh-menu-item-body">
                  <span className="ap-dsh-menu-item-label">{item.label}</span>
                  {item.description && <span className="ap-dsh-menu-item-desc">{item.description}</span>}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function DshFormCard({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`ap-form-group${className ? ` ${className}` : ''}`}>
      {title && <div className="ap-form-group-title">{title}</div>}
      <div className="ap-form-card">{children}</div>
    </div>
  );
}

export function DshFormRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="ap-form-row">
      <div className="ap-form-row-text">
        <span className="ap-form-row-label">{label}</span>
        {description && <span className="ap-form-row-desc">{description}</span>}
      </div>
      <div className="ap-form-row-control">{children}</div>
    </div>
  );
}
