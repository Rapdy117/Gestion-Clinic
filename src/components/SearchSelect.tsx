import { useState, useRef, useEffect } from 'react';
import { ChevronDown } from 'lucide-react';

interface Option {
  id: number;
  nom: string;
  [key: string]: any;
}

interface SearchSelectProps {
  value: number;
  onChange: (id: number) => void;
  options: Option[];
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  className?: string;
}

export function SearchSelect({
  value,
  onChange,
  options,
  placeholder = 'Rechercher...',
  label,
  disabled = false,
  className = '',
}: SearchSelectProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const filtered = options.filter((opt) =>
    opt.nom.toLowerCase().includes(search.toLowerCase())
  );

  const selected = options.find((opt) => opt.id === value);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (open && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open]);

  return (
    <div className={`relative ${className}`}>
      {label && (
        <label className="block text-[11px] text-text-secondary mb-1">
          {label}
        </label>
      )}
      <div ref={containerRef} className="relative">
        <button
          onClick={() => setOpen(!open)}
          disabled={disabled}
          className="w-full rounded-lg border border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary focus:border-brand-accent/60 focus:outline-none flex items-center justify-between hover:border-brand-accent/40 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <span className={selected ? 'text-text-primary' : 'text-text-secondary'}>
            {selected?.nom || placeholder}
          </span>
          <ChevronDown className={`h-4 w-4 transition ${open ? 'rotate-180' : ''}`} />
        </button>

        {open && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1 rounded-lg border border-brand-border bg-brand-bg shadow-lg">
            <input
              ref={inputRef}
              type="text"
              placeholder="Rechercher..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-t-lg border-b border-brand-border bg-brand-bg px-3 py-2 text-sm text-text-primary placeholder-text-secondary focus:outline-none"
            />
            <div className="max-h-48 overflow-y-auto">
              {filtered.length === 0 ? (
                <div className="px-3 py-2 text-sm text-text-secondary italic">
                  Aucun résultat
                </div>
              ) : (
                filtered.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => {
                      onChange(opt.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={`w-full px-3 py-2 text-left text-sm hover:bg-brand-accent/10 transition ${
                      opt.id === value
                        ? 'bg-brand-accent/20 text-brand-accent font-medium'
                        : 'text-text-primary'
                    }`}
                  >
                    {opt.nom}
                  </button>
                ))
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
