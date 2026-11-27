import { useState } from 'react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { Upload } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatIpcError, ipc, type CsvPreview } from '@/lib/ipc';
import { useCsvImport } from '@/lib/queries';

export function CsvImportWizard({ onDone }: { onDone?: () => void }) {
  const csvImport = useCsvImport();

  const [filePath, setFilePath] = useState<string | null>(null);
  const [preview, setPreview] = useState<CsvPreview | null>(null);
  const [subjectCol, setSubjectCol] = useState('');
  const [titleCol, setTitleCol] = useState('');
  const [typeCol, setTypeCol] = useState('');
  const [companyCol, setCompanyCol] = useState('');
  const [yearCol, setYearCol] = useState('');
  const [dateCol, setDateCol] = useState('');
  const [marksCol, setMarksCol] = useState('');
  const [maxMarksCol, setMaxMarksCol] = useState('');
  const [statusCol, setStatusCol] = useState('');
  const [notesCol, setNotesCol] = useState('');
  const [defaultSubjectName, setDefaultSubjectName] = useState('');
  const [resultMsg, setResultMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const pickFile = async () => {
    setErrorMsg(null);
    setResultMsg(null);
    const selected = await openDialog({
      multiple: false,
      filters: [{ name: 'CSV files', extensions: ['csv'] }],
    });
    if (!selected || typeof selected !== 'string') return;
    try {
      const p = await ipc.csvPreview(selected);
      setFilePath(selected);
      setPreview(p);
      // Auto-guess common column names from Notion exports
      const guess = (needles: string[]) =>
        p.headers.find((h) => needles.some((n) => h.toLowerCase().includes(n))) ?? '';
      setSubjectCol(guess(['subject']));
      setTitleCol(guess(['title', 'name', 'paper']));
      setTypeCol(guess(['type', 'kind', 'category']));
      setCompanyCol(guess(['company', 'source', 'publisher']));
      setYearCol(guess(['year']));
      setDateCol(guess(['date']));
      setMarksCol(guess(['mark', 'score']));
      setMaxMarksCol(guess(['max', 'total', 'out of']));
      setStatusCol(guess(['status', 'done']));
      setNotesCol(guess(['note', 'error', 'reflection']));
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  const handleImport = async () => {
    if (!filePath) return;
    setErrorMsg(null);
    try {
      const res = await csvImport.mutateAsync({
        path: filePath,
        mapping: {
          subject_col: subjectCol || null,
          title_col: titleCol || null,
          type_col: typeCol || null,
          company_col: companyCol || null,
          paper_year_col: yearCol || null,
          date_col: dateCol || null,
          marks_col: marksCol || null,
          max_marks_col: maxMarksCol || null,
          status_col: statusCol || null,
          notes_col: notesCol || null,
          default_subject_name: defaultSubjectName.trim() || null,
        },
      });
      setResultMsg(
        `Imported ${res.imported_assessments} assessments (created ${res.created_subjects} subjects, ${res.created_companies} companies, skipped ${res.skipped_rows} rows).`,
      );
      onDone?.();
    } catch (err) {
      setErrorMsg(formatIpcError(err));
    }
  };

  const colSelect = (label: string, val: string, onChange: (v: string) => void) => (
    <div>
      <label className="block text-[12px] text-[var(--text-secondary)] mb-1">{label}</label>
      <select
        value={val}
        onChange={(e) => onChange(e.target.value)}
        className="w-full h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
      >
        <option value="">— Ignore —</option>
        {preview?.headers.map((h) => (
          <option key={h} value={h}>
            {h}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div className="p-4 rounded-[6px] border border-[var(--divider)] bg-[var(--bg-sidebar)]/40 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="text-[14px] font-semibold">Import from Notion / CSV</h4>
          <p className="text-[12.5px] text-[var(--text-secondary)]">
            Map columns from a Notion CSV export. Missing subjects or companies are created automatically.
          </p>
        </div>
        <Button size="sm" onClick={pickFile}>
          <Upload size={13} />
          Choose CSV…
        </Button>
      </div>

      {preview && (
        <div className="space-y-4">
          <div className="text-[12.5px] text-[var(--text-secondary)]">
            Found <strong>{preview.total_rows}</strong> rows and{' '}
            <strong>{preview.headers.length}</strong> columns.
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {colSelect('Subject', subjectCol, setSubjectCol)}
            {colSelect('Title / Name', titleCol, setTitleCol)}
            {colSelect('Type (Exam / SAC)', typeCol, setTypeCol)}
            {colSelect('Company', companyCol, setCompanyCol)}
            {colSelect('Paper year', yearCol, setYearCol)}
            {colSelect('Date', dateCol, setDateCol)}
            {colSelect('Marks', marksCol, setMarksCol)}
            {colSelect('Max marks', maxMarksCol, setMaxMarksCol)}
            {colSelect('Status', statusCol, setStatusCol)}
            {colSelect('Notes', notesCol, setNotesCol)}
            <div>
              <label className="block text-[12px] text-[var(--text-secondary)] mb-1">
                Fallback subject (if unmapped)
              </label>
              <input
                type="text"
                value={defaultSubjectName}
                onChange={(e) => setDefaultSubjectName(e.target.value)}
                placeholder="Optional subject name"
                className="w-full h-8 px-2 rounded-[4px] bg-[var(--bg)] border border-[var(--border-strong)] text-[13px]"
              />
            </div>
          </div>

          {preview.sample_rows.length > 0 && (
            <div className="overflow-x-auto border border-[var(--divider)] rounded-[4px]">
              <table className="w-full text-[12px] text-left border-collapse">
                <thead className="bg-[var(--bg-sidebar)] border-b border-[var(--divider)]">
                  <tr>
                    {preview.headers.map((h) => (
                      <th key={h} className="px-2 py-1 font-medium">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {preview.sample_rows.slice(0, 3).map((row, idx) => (
                    <tr key={idx} className="border-b border-[var(--divider)] last:border-b-0">
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-2 py-1 truncate max-w-[160px]">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="flex justify-end">
            <Button variant="primary" onClick={handleImport} disabled={csvImport.isPending}>
              {csvImport.isPending ? 'Importing…' : `Import ${preview.total_rows} rows`}
            </Button>
          </div>
        </div>
      )}

      {resultMsg && (
        <div className="p-2.5 rounded-[4px] bg-[var(--success-soft)] text-[var(--success)] text-[13px]">
          {resultMsg}
        </div>
      )}
      {errorMsg && (
        <div className="p-2.5 rounded-[4px] bg-[var(--danger-soft)] text-[var(--danger)] text-[13px]">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
