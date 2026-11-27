import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from '@tanstack/react-table';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns3,
  Copy,
  ExternalLink,
  Filter,
  Layers,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { ContextMenu, ContextMenuItem } from '@/components/ui/ContextMenu';
import { Popover } from '@/components/ui/Popover';
import { Tag } from '@/components/ui/Tag';
import { YearSelect } from '@/components/ui/YearSelect';
import { formatShortDate } from '@/lib/dates';
import {
  formatAssessmentType,
  formatMarks,
  formatPct,
  formatStatus,
  statusBadgeColor,
  typeBadgeColor,
} from '@/lib/format';
import type { AssessmentRow } from '@/lib/ipc';
import {
  useCompanies,
  useDeleteAssessment,
  useDuplicateAssessment,
  useRestoreAssessment,
  useSetSetting,
  useSettings,
  useSubjects,
} from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';

export type GroupByKey = 'none' | 'subject' | 'type' | 'company' | 'paper_year' | 'month';

export interface TableFilters {
  subjectId: string;
  type: string;
  companyId: string;
  paperYear: string;
  status: string;
  dateFrom: string;
  dateTo: string;
  pctMin: string;
  pctMax: string;
  query: string;
}

const DEFAULT_FILTERS: TableFilters = {
  subjectId: '',
  type: '',
  companyId: '',
  paperYear: '',
  status: '',
  dateFrom: '',
  dateTo: '',
  pctMin: '',
  pctMax: '',
  query: '',
};

interface AssessmentsTableProps {
  rows: AssessmentRow[];
  lockedSubjectId?: string;
  syncUrl?: boolean;
}

const DEFAULT_COL_ORDER = [
  'title',
  'subject',
  'type',
  'company',
  'paper_year',
  'date',
  'parts',
  'total_pct',
  'errors',
  'status',
];

export function AssessmentsTable({
  rows,
  lockedSubjectId,
  syncUrl = false,
}: AssessmentsTableProps) {
  const navigate = useNavigate();
  const { data: subjects = [] } = useSubjects(false);
  const { data: companies = [] } = useCompanies();
  const { data: settings = [] } = useSettings();
  const setSetting = useSetSetting();
  const duplicateAssessment = useDuplicateAssessment();
  const deleteAssessment = useDeleteAssessment();
  const restoreAssessment = useRestoreAssessment();
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);
  const pushToast = useUiStore((s) => s.pushToast);

  const [filters, setFilters] = useState<TableFilters>(() => {
    if (syncUrl && typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      return {
        subjectId: lockedSubjectId ?? sp.get('subject') ?? '',
        type: sp.get('type') ?? '',
        companyId: sp.get('company') ?? '',
        paperYear: sp.get('year') ?? '',
        status: sp.get('status') ?? '',
        dateFrom: sp.get('from') ?? '',
        dateTo: sp.get('to') ?? '',
        pctMin: sp.get('minPct') ?? '',
        pctMax: sp.get('maxPct') ?? '',
        query: sp.get('q') ?? '',
      };
    }
    return { ...DEFAULT_FILTERS, subjectId: lockedSubjectId ?? '' };
  });

  const [groupBy, setGroupBy] = useState<GroupByKey>(() => {
    if (syncUrl && typeof window !== 'undefined') {
      const g = new URLSearchParams(window.location.search).get('group');
      if (g) return g as GroupByKey;
    }
    return 'none';
  });

  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }]);
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(() =>
    lockedSubjectId ? ({ subject: false } as VisibilityState) : {},
  );
  const [columnOrder, setColumnOrder] = useState<string[]>(DEFAULT_COL_ORDER);
  const [showFilters, setShowFilters] = useState(false);
  const restoredViewRef = useRef(false);

  // Restore persisted view once if no explicit URL params
  useEffect(() => {
    if (!syncUrl || restoredViewRef.current || settings.length === 0) return;
    restoredViewRef.current = true;
    if (window.location.search) return;
    const saved = settings.find((s) => s.key === 'assessments_view_v1')?.value;
    if (!saved) return;
    try {
      const parsed = JSON.parse(saved) as {
        groupBy?: GroupByKey;
        sorting?: SortingState;
        columnVisibility?: VisibilityState;
        columnOrder?: string[];
      };
      if (parsed.groupBy) setGroupBy(parsed.groupBy);
      if (parsed.sorting) setSorting(parsed.sorting);
      if (parsed.columnVisibility) setColumnVisibility(parsed.columnVisibility);
      if (parsed.columnOrder?.length) setColumnOrder(parsed.columnOrder);
    } catch {
      // ignore malformed saved view
    }
  }, [settings, syncUrl]);

  // Persist URL search params & view setting
  useEffect(() => {
    if (!syncUrl) return;
    const sp = new URLSearchParams();
    if (filters.subjectId && !lockedSubjectId) sp.set('subject', filters.subjectId);
    if (filters.type) sp.set('type', filters.type);
    if (filters.companyId) sp.set('company', filters.companyId);
    if (filters.paperYear) sp.set('year', filters.paperYear);
    if (filters.status) sp.set('status', filters.status);
    if (filters.dateFrom) sp.set('from', filters.dateFrom);
    if (filters.dateTo) sp.set('to', filters.dateTo);
    if (filters.pctMin) sp.set('minPct', filters.pctMin);
    if (filters.pctMax) sp.set('maxPct', filters.pctMax);
    if (filters.query) sp.set('q', filters.query);
    if (groupBy !== 'none') sp.set('group', groupBy);

    const qs = sp.toString();
    const target = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(null, '', target);
  }, [filters, groupBy, lockedSubjectId, syncUrl]);

  const persistView = (next: {
    groupBy?: GroupByKey;
    sorting?: SortingState;
    columnVisibility?: VisibilityState;
    columnOrder?: string[];
  }) => {
    if (!syncUrl) return;
    setSetting.mutate({
      key: 'assessments_view_v1',
      value: JSON.stringify({
        groupBy: next.groupBy ?? groupBy,
        sorting: next.sorting ?? sorting,
        columnVisibility: next.columnVisibility ?? columnVisibility,
        columnOrder: next.columnOrder ?? columnOrder,
      }),
    });
  };

  const filteredRows = useMemo(() => {
    const minP = filters.pctMin.trim() ? parseFloat(filters.pctMin) : null;
    const maxP = filters.pctMax.trim() ? parseFloat(filters.pctMax) : null;
    const q = filters.query.trim().toLowerCase();

    return rows.filter((r) => {
      if (filters.subjectId && r.assessment.subject_id !== filters.subjectId) return false;
      if (filters.type && r.assessment.assessment_type !== filters.type) return false;
      if (filters.companyId && r.assessment.company_id !== filters.companyId) return false;
      if (filters.paperYear && String(r.assessment.paper_year ?? '') !== filters.paperYear)
        return false;
      if (filters.status && r.assessment.status !== filters.status) return false;
      const d = r.effective_date ?? '';
      if (filters.dateFrom && (!d || d < filters.dateFrom)) return false;
      if (filters.dateTo && (!d || d > filters.dateTo)) return false;
      if (minP !== null && !Number.isNaN(minP) && (r.total_pct === null || r.total_pct < minP))
        return false;
      if (maxP !== null && !Number.isNaN(maxP) && (r.total_pct === null || r.total_pct > maxP))
        return false;
      if (q) {
        const hay = `${r.assessment.title} ${r.subject_name} ${r.company_name ?? ''} ${r.assessment.paper_year ?? ''} ${r.assessment.notes_text ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [rows, filters]);

  const columns = useMemo<ColumnDef<AssessmentRow>[]>(
    () => [
      {
        id: 'title',
        header: 'Title',
        accessorFn: (r) => r.assessment.title || 'Untitled',
        cell: ({ row }) => (
          <span className="font-medium text-[var(--text)] truncate block max-w-[240px]">
            {row.original.assessment.title || 'Untitled'}
          </span>
        ),
      },
      {
        id: 'subject',
        header: 'Subject',
        accessorFn: (r) => r.subject_name,
        cell: ({ row }) => (
          <Tag color={row.original.subject_color}>
            {row.original.subject_icon ? `${row.original.subject_icon} ` : ''}
            {row.original.subject_short_name || row.original.subject_name}
          </Tag>
        ),
      },
      {
        id: 'type',
        header: 'Type',
        accessorFn: (r) => r.assessment.assessment_type,
        cell: ({ row }) => (
          <Tag color={typeBadgeColor(row.original.assessment.assessment_type)}>
            {formatAssessmentType(row.original.assessment.assessment_type)}
          </Tag>
        ),
      },
      {
        id: 'company',
        header: 'Company',
        accessorFn: (r) => r.company_name ?? '',
        cell: ({ row }) =>
          row.original.company_name ? (
            <Tag color={row.original.company_color ?? 'gray'}>{row.original.company_name}</Tag>
          ) : (
            <span className="text-[var(--text-tertiary)]">—</span>
          ),
      },
      {
        id: 'paper_year',
        header: 'Year',
        accessorFn: (r) => r.assessment.paper_year ?? 0,
        cell: ({ row }) =>
          row.original.assessment.paper_year ? (
            <span>{row.original.assessment.paper_year}</span>
          ) : (
            <span className="text-[var(--text-tertiary)]">—</span>
          ),
      },
      {
        id: 'date',
        header: 'Date',
        accessorFn: (r) => r.effective_date ?? '',
        cell: ({ row }) => (
          <span className="text-[var(--text-secondary)]">
            {formatShortDate(row.original.effective_date) || '—'}
          </span>
        ),
      },
      {
        id: 'parts',
        header: 'Parts',
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-[12.5px] text-[var(--text-secondary)] whitespace-nowrap">
            {row.original.parts.map((p) => formatMarks(p.marks, p.max_marks)).join(' · ') || '—'}
          </span>
        ),
      },
      {
        id: 'total_pct',
        header: 'Total %',
        accessorFn: (r) => r.total_pct ?? -1,
        cell: ({ row }) => (
          <span className="font-semibold text-[var(--text)]">
            {formatPct(row.original.total_pct)}
          </span>
        ),
      },
      {
        id: 'errors',
        header: 'Errors',
        accessorFn: (r) => r.errors_open,
        cell: ({ row }) =>
          row.original.errors_total > 0 ? (
            <span className="text-[12.5px] text-[var(--text-secondary)]">
              <span
                className={
                  row.original.errors_open > 0
                    ? 'text-[var(--danger)] font-medium'
                    : 'text-[var(--success)]'
                }
              >
                {row.original.errors_open}
              </span>
              /{row.original.errors_total}
            </span>
          ) : (
            <span className="text-[var(--text-tertiary)]">0</span>
          ),
      },
      {
        id: 'status',
        header: 'Status',
        accessorFn: (r) => r.assessment.status,
        cell: ({ row }) => (
          <Tag color={statusBadgeColor(row.original.assessment.status)}>
            {formatStatus(row.original.assessment.status)}
          </Tag>
        ),
      },
    ],
    [],
  );

  const table = useReactTable({
    data: filteredRows,
    columns,
    state: { sorting, columnVisibility, columnOrder },
    onSortingChange: (updater) => {
      const next = typeof updater === 'function' ? updater(sorting) : updater;
      setSorting(next);
      persistView({ sorting: next });
    },
    onColumnVisibilityChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnVisibility) : updater;
      setColumnVisibility(next);
      persistView({ columnVisibility: next });
    },
    onColumnOrderChange: (updater) => {
      const next = typeof updater === 'function' ? updater(columnOrder) : updater;
      setColumnOrder(next);
      persistView({ columnOrder: next });
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    enableMultiSort: true,
  });

  const sortedRows = table.getRowModel().rows;
  const scrollParentRef = useRef<HTMLDivElement | null>(null);
  const useVirtual = groupBy === 'none' && sortedRows.length > 100;

  const virtualizer = useVirtualizer({
    count: sortedRows.length,
    getScrollElement: () => scrollParentRef.current,
    estimateSize: () => 40,
    overscan: 15,
    enabled: useVirtual,
  });

  const grouped = useMemo(() => {
    if (groupBy === 'none') return null;
    const map = new Map<string, typeof sortedRows>();
    for (const r of sortedRows) {
      const orig = r.original;
      let key = 'Other';
      if (groupBy === 'subject') key = orig.subject_name;
      else if (groupBy === 'type') key = formatAssessmentType(orig.assessment.assessment_type);
      else if (groupBy === 'company') key = orig.company_name ?? 'No company';
      else if (groupBy === 'paper_year')
        key = orig.assessment.paper_year ? String(orig.assessment.paper_year) : 'No year';
      else if (groupBy === 'month') {
        key = orig.effective_date ? orig.effective_date.slice(0, 7) : 'Undated';
      }
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [groupBy, sortedRows]);

  const activeFilterCount = Object.entries(filters).filter(([k, v]) => {
    if (k === 'subjectId' && lockedSubjectId) return false;
    return Boolean(v);
  }).length;

  const moveColumn = (colId: string, dir: -1 | 1) => {
    const idx = columnOrder.indexOf(colId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= columnOrder.length) return;
    const next = [...columnOrder];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    setColumnOrder(next);
    persistView({ columnOrder: next });
  };

  const renderRow = (row: (typeof sortedRows)[number], style?: React.CSSProperties) => {
    const id = row.original.assessment.id;
    return (
      <ContextMenu
        key={row.id}
        items={
          <>
            <ContextMenuItem
              onSelect={() => navigate({ to: '/assessments/$id', params: { id } })}
            >
              <ExternalLink size={14} />
              Open
            </ContextMenuItem>
            <ContextMenuItem
              onSelect={async () => {
                await duplicateAssessment.mutateAsync(id);
              }}
            >
              <Copy size={14} />
              Duplicate
            </ContextMenuItem>
            <ContextMenuItem
              danger
              onSelect={async () => {
                const title = row.original.assessment.title || 'Assessment';
                await deleteAssessment.mutateAsync(id);
                pushToast({
                  message: `Moved "${title}" to Trash.`,
                  onUndo: () => restoreAssessment.mutateAsync(id).then(() => {}),
                });
              }}
            >
              <Trash2 size={14} />
              Delete
            </ContextMenuItem>
          </>
        }
      >
        <tr
          style={style}
          onClick={() => navigate({ to: '/assessments/$id', params: { id } })}
          className="border-b border-[var(--divider)] hover:bg-[var(--hover)]/65 cursor-pointer transition-colors duration-75"
        >
          {row.getVisibleCells().map((cell) => (
            <td key={cell.id} className="px-3 py-2 text-[13.5px] align-middle">
              {flexRender(cell.column.columnDef.cell, cell.getContext())}
            </td>
          ))}
        </tr>
      </ContextMenu>
    );
  };

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="relative">
            <Search
              size={14}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
            />
            <input
              type="text"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              placeholder="Filter assessments…"
              className="h-8 pl-8 pr-2.5 w-52 rounded-[5px] bg-[var(--bg)] border border-[var(--divider)] focus:border-[var(--accent)] text-[13px] outline-none"
            />
          </div>

          <Button
            size="sm"
            variant={showFilters || activeFilterCount > 0 ? 'primary' : 'secondary'}
            onClick={() => setShowFilters((s) => !s)}
          >
            <Filter size={13} />
            Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>

          <div className="inline-flex items-center gap-1.5 h-8 px-2 rounded-[5px] border border-[var(--divider)] text-[13px]">
            <Layers size={13} className="text-[var(--text-secondary)]" />
            <span className="text-[var(--text-secondary)]">Group:</span>
            <select
              value={groupBy}
              onChange={(e) => {
                const val = e.target.value as GroupByKey;
                setGroupBy(val);
                persistView({ groupBy: val });
              }}
              className="bg-transparent outline-none cursor-pointer text-[13px]"
            >
              <option value="none">None</option>
              {!lockedSubjectId && <option value="subject">Subject</option>}
              <option value="type">Type</option>
              <option value="company">Company</option>
              <option value="paper_year">Paper year</option>
              <option value="month">Month</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Popover
            align="end"
            trigger={
              <Button size="sm" variant="ghost">
                <Columns3 size={13} />
                Columns
              </Button>
            }
          >
            <div className="w-56 p-1 space-y-1">
              <div className="px-2 py-1 text-[11px] font-semibold uppercase text-[var(--text-tertiary)]">
                Show &amp; reorder columns
              </div>
              {columnOrder.map((colId, idx) => {
                const col = table.getColumn(colId);
                if (!col) return null;
                return (
                  <div
                    key={colId}
                    className="flex items-center justify-between px-2 py-1 rounded-[4px] hover:bg-[var(--hover)] text-[13px]"
                  >
                    <label className="flex items-center gap-2 cursor-pointer flex-1">
                      <input
                        type="checkbox"
                        checked={col.getIsVisible()}
                        onChange={col.getToggleVisibilityHandler()}
                      />
                      <span>{String(col.columnDef.header)}</span>
                    </label>
                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveColumn(colId, -1)}
                        className="p-0.5 text-[var(--text-tertiary)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronLeft size={12} />
                      </button>
                      <button
                        type="button"
                        disabled={idx === columnOrder.length - 1}
                        onClick={() => moveColumn(colId, 1)}
                        className="p-0.5 text-[var(--text-tertiary)] hover:text-[var(--text)] disabled:opacity-30 cursor-pointer"
                      >
                        <ChevronRight size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Popover>

          <Button
            size="sm"
            variant="primary"
            onClick={() =>
              openNewAssessment({
                subjectId: lockedSubjectId ?? (filters.subjectId || null),
              })
            }
          >
            <Plus size={13} />
            New
          </Button>
        </div>
      </div>

      {/* Expanded FilterBar */}
      {showFilters && (
        <div className="p-3 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/50 flex flex-wrap items-end gap-3 text-[12.5px]">
          {!lockedSubjectId && (
            <div>
              <label className="block text-[var(--text-secondary)] mb-1">Subject</label>
              <select
                value={filters.subjectId}
                onChange={(e) => setFilters((f) => ({ ...f, subjectId: e.target.value }))}
                className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
              >
                <option value="">All subjects</option>
                {subjects.map(({ subject }) => (
                  <option key={subject.id} value={subject.id}>
                    {subject.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">Type</label>
            <select
              value={filters.type}
              onChange={(e) => setFilters((f) => ({ ...f, type: e.target.value }))}
              className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
            >
              <option value="">All types</option>
              <option value="practice_exam">Practice Exam</option>
              <option value="practice_sac">Practice SAC</option>
              <option value="real_sac">Real SAC</option>
            </select>
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">Company</label>
            <select
              value={filters.companyId}
              onChange={(e) => setFilters((f) => ({ ...f, companyId: e.target.value }))}
              className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
            >
              <option value="">All companies</option>
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">Status</label>
            <select
              value={filters.status}
              onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
              className="h-7 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
            >
              <option value="">All</option>
              <option value="completed">Completed</option>
              <option value="in_progress">In progress</option>
              <option value="planned">Planned</option>
            </select>
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">Paper year</label>
            <YearSelect
              value={filters.paperYear ? parseInt(filters.paperYear, 10) : null}
              allowEmpty={true}
              emptyLabel="Any"
              className="h-7 text-[12.5px]"
              onChange={(yr) =>
                setFilters((f) => ({ ...f, paperYear: yr !== null ? String(yr) : '' }))
              }
            />
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">Date range</label>
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => setFilters((f) => ({ ...f, dateFrom: e.target.value }))}
                className="h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
              />
              <span>–</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => setFilters((f) => ({ ...f, dateTo: e.target.value }))}
                className="h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[var(--text-secondary)] mb-1">% range</label>
            <div className="flex items-center gap-1">
              <input
                type="number"
                value={filters.pctMin}
                onChange={(e) => setFilters((f) => ({ ...f, pctMin: e.target.value }))}
                placeholder="0"
                className="w-14 h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
              />
              <span>–</span>
              <input
                type="number"
                value={filters.pctMax}
                onChange={(e) => setFilters((f) => ({ ...f, pctMax: e.target.value }))}
                placeholder="100"
                className="w-14 h-7 px-1.5 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)]"
              />
            </div>
          </div>

          {activeFilterCount > 0 && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setFilters({ ...DEFAULT_FILTERS, subjectId: lockedSubjectId ?? '' })
              }
            >
              <X size={13} />
              Clear
            </Button>
          )}
        </div>
      )}

      {/* Table */}
      <div
        ref={scrollParentRef}
        className={`border border-[var(--divider)] rounded-[6px] overflow-x-auto ${
          useVirtual ? 'max-h-[68vh] overflow-y-auto' : ''
        }`}
      >
        <table className="w-full border-collapse text-left">
          <thead className="bg-[var(--bg-sidebar)]/70 border-b border-[var(--divider)] sticky top-0 z-10">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const canSort = header.column.getCanSort();
                  return (
                    <th
                      key={header.id}
                      onClick={canSort ? header.column.getToggleSortingHandler() : undefined}
                      className={`px-3 py-2 text-[12px] font-medium text-[var(--text-secondary)] whitespace-nowrap select-none ${
                        canSort ? 'cursor-pointer hover:text-[var(--text)]' : ''
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === 'asc' && <ArrowUp size={12} />}
                        {sorted === 'desc' && <ArrowDown size={12} />}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.getVisibleLeafColumns().length}
                  className="py-10 text-center text-[13.5px] text-[var(--text-secondary)]"
                >
                  No assessments match the current filters.
                </td>
              </tr>
            ) : grouped ? (
              grouped.map(([groupName, groupRows]) => (
                <FragmentGroup
                  key={groupName}
                  label={groupName}
                  count={groupRows.length}
                  colSpan={table.getVisibleLeafColumns().length}
                >
                  {groupRows.map((r) => renderRow(r))}
                </FragmentGroup>
              ))
            ) : useVirtual ? (
              <>
                {virtualizer.getVirtualItems().length > 0 &&
                  virtualizer.getVirtualItems()[0].start > 0 && (
                    <tr>
                      <td
                        colSpan={table.getVisibleLeafColumns().length}
                        style={{ height: virtualizer.getVirtualItems()[0].start }}
                      />
                    </tr>
                  )}
                {virtualizer.getVirtualItems().map((vRow) => renderRow(sortedRows[vRow.index]))}
                {virtualizer.getVirtualItems().length > 0 && (
                  <tr>
                    <td
                      colSpan={table.getVisibleLeafColumns().length}
                      style={{
                        height:
                          virtualizer.getTotalSize() -
                          (virtualizer.getVirtualItems().at(-1)?.end ?? 0),
                      }}
                    />
                  </tr>
                )}
              </>
            ) : (
              sortedRows.map((r) => renderRow(r))
            )}

            {/* + New row at bottom */}
            <tr>
              <td colSpan={table.getVisibleLeafColumns().length} className="p-0">
                <button
                  type="button"
                  onClick={() =>
                    openNewAssessment({
                      subjectId: lockedSubjectId ?? (filters.subjectId || null),
                    })
                  }
                  className="w-full flex items-center gap-2 px-3 py-2 text-[13.5px] text-[var(--text-tertiary)] hover:text-[var(--text)] hover:bg-[var(--hover)]/60 cursor-pointer transition-colors"
                >
                  <Plus size={14} />
                  New assessment
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FragmentGroup({
  label,
  count,
  colSpan,
  children,
}: {
  label: string;
  count: number;
  colSpan: number;
  children: React.ReactNode;
}) {
  return (
    <>
      <tr className="bg-[var(--bg-sidebar)]/40 border-b border-[var(--divider)]">
        <td colSpan={colSpan} className="px-3 py-1.5 text-[12.5px] font-semibold">
          {label}{' '}
          <span className="text-[var(--text-tertiary)] font-normal ml-1">{count}</span>
        </td>
      </tr>
      {children}
    </>
  );
}
