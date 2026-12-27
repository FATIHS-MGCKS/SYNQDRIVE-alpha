import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import {
  useCallback,
  useId,
  useRef,
  useState,
  type DragEvent,
  type KeyboardEvent,
} from 'react';
import { FormDialog, StatusChip } from '../../components/patterns';
import { useLanguage } from '../../i18n/LanguageContext';
import { api } from '../../lib/api';
import type { ProspectResearchCsvImportPreviewDto } from '../../lib/prospects.types';
import { PROSPECT_RESEARCH_CSV_TEMPLATE_FILENAME } from '../../lib/prospects.types';
import { toast } from 'sonner';

const INPUT =
  'w-full px-4 py-2.5 rounded-xl border border-border bg-muted/50 text-sm text-foreground transition-colors outline-none focus:border-[color:var(--brand)] placeholder:text-muted-foreground';
const PREVIEW_ROW_CAP = 40;

function formatIssues(
  issues: Array<{ code: string; message: string }>,
): string {
  if (issues.length === 0) return '—';
  return issues.map(i => (i.code ? `[${i.code}] ${i.message}` : i.message)).join('; ');
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export interface ProspectCsvImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ProspectCsvImportDialog({ open, onOpenChange }: ProspectCsvImportDialogProps) {
  const { t } = useLanguage();
  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProspectResearchCsvImportPreviewDto | null>(null);
  const [previewError, setPreviewError] = useState<string | undefined>();
  const [previewing, setPreviewing] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState(false);

  const resetState = useCallback(() => {
    setSelectedFile(null);
    setPreview(null);
    setPreviewError(undefined);
    setPreviewing(false);
    setDragActive(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  }, []);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) resetState();
      onOpenChange(next);
    },
    [onOpenChange, resetState],
  );

  const acceptCsvFile = useCallback((file: File | undefined) => {
    if (!file) return;
    const nameOk = file.name.toLowerCase().endsWith('.csv');
    const typeOk =
      !file.type ||
      file.type === 'text/csv' ||
      file.type === 'application/vnd.ms-excel';
    if (!nameOk && !typeOk) {
      toast.error(t('master.prospects.import.invalidFileType'));
      return;
    }
    setSelectedFile(file);
    setPreview(null);
    setPreviewError(undefined);
  }, [t]);

  const handleDownloadTemplate = useCallback(async () => {
    setDownloadingTemplate(true);
    try {
      const blob = await api.prospects.downloadResearchCsvTemplate();
      triggerBlobDownload(blob, PROSPECT_RESEARCH_CSV_TEMPLATE_FILENAME);
    } catch {
      toast.error(t('master.prospects.import.downloadTemplateError'));
    } finally {
      setDownloadingTemplate(false);
    }
  }, [t]);

  const handlePreview = useCallback(async () => {
    if (!selectedFile) {
      toast.error(t('master.prospects.import.noFile'));
      return;
    }
    setPreviewing(true);
    setPreviewError(undefined);
    setPreview(null);
    const result = await api.prospects.importResearchCsvPreview(selectedFile);
    setPreviewing(false);
    if (result.ok && result.data) {
      setPreview(result.data);
      return;
    }
    if (result.status === 403 && result.errorBody?.code === 'STEP_UP_REQUIRED') {
      setPreviewError(t('master.prospects.import.stepUpRequired'));
      return;
    }
    if (result.status === 403) {
      setPreviewError(result.errorMessage ?? t('master.prospects.import.unauthorized'));
      return;
    }
    setPreviewError(result.errorMessage ?? t('master.prospects.import.previewError'));
  }, [selectedFile, t]);

  const showPreview = preview != null;
  const invalidPreviewRows = preview?.rows.filter(r => !r.valid) ?? [];
  const visibleRows = invalidPreviewRows.slice(0, PREVIEW_ROW_CAP);

  return (
    <FormDialog
      open={open}
      onOpenChange={handleOpenChange}
      title={t('master.prospects.import.title')}
      maxWidthClassName="sm:max-w-2xl"
      footer={(
        <div className="flex w-full flex-wrap gap-3">
          {showPreview ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setPreview(null);
                  setPreviewError(undefined);
                }}
                className="sq-press flex-1 min-w-[120px] rounded-xl border border-border px-4 py-2.5 font-semibold"
              >
                {t('master.prospects.import.back')}
              </button>
              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="sq-cta flex-1 min-w-[120px] px-4 py-2.5 font-semibold"
              >
                {t('master.prospects.import.close')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => handleOpenChange(false)}
                className="sq-press flex-1 min-w-[120px] rounded-xl border border-border px-4 py-2.5 font-semibold"
              >
                {t('master.prospects.import.close')}
              </button>
              <button
                type="button"
                disabled={!selectedFile || previewing}
                onClick={() => void handlePreview()}
                className="sq-cta flex flex-1 min-w-[140px] items-center justify-center gap-2 px-4 py-2.5 font-semibold disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                {previewing
                  ? t('master.prospects.import.previewing')
                  : t('master.prospects.import.preview')}
              </button>
            </>
          )}
        </div>
      )}
    >
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">{t('master.prospects.import.description')}</p>

        <button
          type="button"
          disabled={downloadingTemplate}
          onClick={() => void handleDownloadTemplate()}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-muted/50 disabled:opacity-50"
        >
          <Download className="h-4 w-4" />
          {t('master.prospects.import.downloadTemplate')}
        </button>

        {!showPreview && (
          <>
            <input
              ref={fileInputRef}
              id={inputId}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={e => acceptCsvFile(e.target.files?.[0])}
            />
            <ImportDropzone
              dragActive={dragActive}
              onDragEnter={e => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={e => {
                e.preventDefault();
                setDragActive(false);
              }}
              onDragOver={e => e.preventDefault()}
              onDrop={e => {
                e.preventDefault();
                setDragActive(false);
                acceptCsvFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={e => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              hint={t('master.prospects.import.dropHint')}
              chooseLabel={t('master.prospects.import.chooseFile')}
              active={dragActive}
            />
            {selectedFile && (
              <p className={`text-sm font-medium text-foreground ${INPUT} !py-2`}>
                {t('master.prospects.import.selectedFile', { name: selectedFile.name })}
              </p>
            )}
            {previewError && (
              <p className="text-sm font-medium text-[color:var(--status-critical)]" role="alert">
                {previewError}
              </p>
            )}
          </>
        )}

        {showPreview && preview && (
          <ImportPreviewBody
            preview={preview}
            visibleRows={visibleRows}
            invalidCount={invalidPreviewRows.length}
            t={t}
            formatIssues={formatIssues}
          />
        )}
      </div>
    </FormDialog>
  );
}

function ImportDropzone(props: {
  dragActive: boolean;
  onDragEnter: (e: DragEvent) => void;
  onDragLeave: (e: DragEvent) => void;
  onDragOver: (e: DragEvent) => void;
  onDrop: (e: DragEvent) => void;
  onClick: () => void;
  onKeyDown: (e: KeyboardEvent) => void;
  hint: string;
  chooseLabel: string;
  active: boolean;
}) {
  const {
    dragActive,
    onDragEnter,
    onDragLeave,
    onDragOver,
    onDrop,
    onClick,
    onKeyDown,
    hint,
    chooseLabel,
    active,
  } = props;
  return (
    <div
      role="button"
      tabIndex={0}
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onClick={onClick}
      onKeyDown={onKeyDown}
      className={`flex cursor-pointer flex-col items-center gap-3 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
        active || dragActive
          ? 'border-[color:var(--brand)] bg-muted/60'
          : 'border-border bg-muted/30 hover:bg-muted/50'
      }`}
    >
      <Upload className="h-8 w-8 text-muted-foreground" />
      <p className="text-sm font-medium text-foreground">{hint}</p>
      <span className="text-xs font-semibold text-[color:var(--brand)]">{chooseLabel}</span>
    </div>
  );
}

function ImportPreviewBody(props: {
  preview: ProspectResearchCsvImportPreviewDto;
  visibleRows: ProspectResearchCsvImportPreviewDto['rows'];
  invalidCount: number;
  t: (key: string, vars?: Record<string, string | number>) => string;
  formatIssues: (issues: Array<{ code: string; message: string }>) => string;
}) {
  const { preview, visibleRows, invalidCount, t, formatIssues } = props;
  const { summary, header, batchErrors } = preview;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border p-4">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t('master.prospects.import.summaryTitle')}
        </p>
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-3">
          <SummaryItem label={t('master.prospects.import.summaryTotal')} value={summary.totalRows} />
          <SummaryItem label={t('master.prospects.import.summaryValid')} value={summary.validRows} tone="success" />
          <SummaryItem label={t('master.prospects.import.summaryInvalid')} value={summary.invalidRows} tone="critical" />
        </dl>
        {(header.errors.length > 0 || batchErrors.length > 0) && (
          <div className="mt-3 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {t('master.prospects.import.headerErrors')}
            </p>
            <p className="text-xs text-foreground">
              {formatIssues([...header.errors, ...batchErrors])}
            </p>
          </div>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          {t('master.prospects.import.previewId', { id: preview.previewId })}
        </p>
        <p className="mt-2 text-xs text-muted-foreground">{t('master.prospects.import.confirmDeferred')}</p>
      </div>

      {invalidCount > 0 && (
        <div className="max-h-64 overflow-auto rounded-xl border border-border">
          <p className="sticky top-0 border-b border-border bg-muted/80 px-3 py-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t('master.prospects.import.rowErrorsTitle')}
          </p>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-muted-foreground">
                <th className="px-3 py-2">#</th>
                <th className="px-3 py-2">{t('master.prospects.import.rowStatus')}</th>
                <th className="px-3 py-2">{t('master.prospects.import.rowIssues')}</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(row => (
                <tr key={row.rowNumber} className="border-b border-border last:border-b-0">
                  <td className="px-3 py-2 font-mono">{row.rowNumber}</td>
                  <td className="px-3 py-2">
                    <StatusChip tone={row.valid ? 'success' : 'critical'} className="!text-[10px]">
                      {row.valid
                        ? t('master.prospects.import.rowValid')
                        : t('master.prospects.import.rowInvalid')}
                    </StatusChip>
                  </td>
                  <td className="px-3 py-2 text-foreground">{formatIssues(row.errors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {invalidCount > PREVIEW_ROW_CAP && (
            <p className="px-3 py-2 text-xs text-muted-foreground">
              {t('master.prospects.import.rowErrorsTruncated', {
                shown: PREVIEW_ROW_CAP,
                total: invalidCount,
              })}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function SummaryItem(props: {
  label: string;
  value: number;
  tone?: 'success' | 'critical';
}) {
  const { label, value, tone } = props;
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd
        className={`text-lg font-semibold ${
          tone === 'critical'
            ? 'text-[color:var(--status-critical)]'
            : tone === 'success'
              ? 'text-[color:var(--status-success)]'
              : 'text-foreground'
        }`}
      >
        {value}
      </dd>
    </div>
  );
}