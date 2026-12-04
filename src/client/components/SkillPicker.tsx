import { useEffect, useMemo, useRef, useState } from 'react';
import { PlusIcon, SearchIcon, XIcon } from './Icons.tsx';

export interface SkillOption {
  name: string;
  description?: string;
  source?: string;
}

/**
 * Additive skill selector styled after DSH's native `/` trigger menu (Bookmarks 1 & 2):
 * renders chosen skills as removable pills and opens a searchable combobox popup on `+ 添加技能`.
 */
export function SkillPicker({
  selected,
  available,
  onChange,
  disabled = false,
  memorySkillActive = false,
  placeholder = '输入技能名筛选，或直接回车添加…',
}: {
  selected: string[];
  available: readonly SkillOption[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  memorySkillActive?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const candidates = useMemo(() => {
    const q = query.trim().toLowerCase();
    return available
      .filter((sk) => sk.name !== 'autopilot-memory' || !memorySkillActive)
      .filter((sk) => !selectedSet.has(sk.name))
      .filter(
        (sk) =>
          !q ||
          sk.name.toLowerCase().includes(q) ||
          (sk.description?.toLowerCase().includes(q) ?? false),
      );
  }, [available, selectedSet, query, memorySkillActive]);

  const canAddCustom = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return false;
    return !selectedSet.has(trimmed) && !candidates.some((c) => c.name === trimmed);
  }, [query, selectedSet, candidates]);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setActiveIndex(0);
      setOpenUp(false);
      return;
    }
    if (typeof window !== 'undefined' && rootRef.current?.getBoundingClientRect) {
      const rect = rootRef.current.getBoundingClientRect();
      const below = window.innerHeight - rect.bottom;
      setOpenUp(below < 280 && rect.top > below);
    }
    const id = typeof window !== 'undefined' ? window.setTimeout(() => inputRef.current?.focus(), 10) : undefined;
    return () => {
      if (id !== undefined) window.clearTimeout(id);
    };
  }, [open]);

  useEffect(() => {
    if (!open || typeof document === 'undefined') return;
    const onPointerDown = (e: MouseEvent) => {
      const node = rootRef.current;
      if (node && e.target instanceof Node && !node.contains(e.target)) setOpen(false);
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

  const addSkill = (name: string) => {
    const clean = name.trim();
    if (!clean || selectedSet.has(clean)) return;
    onChange([...selected, clean]);
    setQuery('');
    setActiveIndex(0);
    setOpen(false);
  };

  const removeSkill = (name: string) => {
    onChange(selected.filter((item) => item !== name));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    const total = candidates.length + (canAddCustom ? 1 : 0);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (total > 0) setActiveIndex((idx) => (idx + 1) % total);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (total > 0) setActiveIndex((idx) => (idx <= 0 ? total - 1 : idx - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (candidates[activeIndex]) {
        addSkill(candidates[activeIndex]!.name);
      } else if (canAddCustom) {
        addSkill(query);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="ap-skill-picker" data-skill-picker="">
      <div className="ap-skill-chips">
        {selected.map((name) => (
          <span key={name} className="ap-skill-chip" data-skill-chip={name}>
            <span>{name}</span>
            {!disabled && (
              <button
                type="button"
                className="ap-skill-chip-remove"
                aria-label={`移除技能 ${name}`}
                onClick={() => removeSkill(name)}
              >
                <XIcon size={11} />
              </button>
            )}
          </span>
        ))}

        <button
          type="button"
          className="ap-btn ap-btn-sm ap-skill-add-btn"
          disabled={disabled}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <PlusIcon size={12} />
          <span>添加技能</span>
        </button>
      </div>

      {memorySkillActive && (
        <div className="ap-skill-hint">已自动继承文件记忆规范 <code>autopilot-memory</code></div>
      )}

      {open && (
        <div
          className={`ap-dsh-menu ap-dsh-menu-start ap-skill-popover${openUp ? ' ap-dsh-menu-up' : ''}`}
          role="listbox"
          aria-label="选择技能"
        >
          <div className="ap-dsh-menu-search">
            <SearchIcon size={13} />
            <input
              ref={inputRef}
              type="text"
              className="ap-dsh-menu-search-input"
              placeholder={placeholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={handleKeyDown}
            />
          </div>

          <div className="ap-dsh-menu-group-label">技能</div>
          <div className="ap-dsh-menu-scroll">
            {candidates.map((sk, idx) => (
              <button
                key={sk.name}
                type="button"
                role="option"
                aria-selected={false}
                className={`ap-skill-option${idx === activeIndex ? ' highlighted' : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => addSkill(sk.name)}
              >
                <span className="ap-skill-option-name">{sk.name}</span>
                {sk.description && <span className="ap-skill-option-desc">{sk.description}</span>}
              </button>
            ))}

            {canAddCustom && (
              <button
                type="button"
                role="option"
                aria-selected={false}
                className={`ap-skill-option${activeIndex === candidates.length ? ' highlighted' : ''}`}
                onMouseEnter={() => setActiveIndex(candidates.length)}
                onClick={() => addSkill(query)}
              >
                <span className="ap-skill-option-name">+ 添加自定义技能「{query.trim()}」</span>
              </button>
            )}

            {candidates.length === 0 && !canAddCustom && (
              <div className="ap-dsh-menu-empty">暂无可添加的更多技能</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
