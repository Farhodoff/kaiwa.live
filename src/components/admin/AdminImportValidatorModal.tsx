import React, { useState } from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Upload, X, Layers, ArrowRight } from 'lucide-react';
import {
  ContentValidationReport,
  WorkflowStatus,
} from '../../services/ContentImportValidatorService';
import { Button } from '../ui/Button';

interface AdminImportValidatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  report: ContentValidationReport<any> | null;
  onConfirmImport: (
    items: any[],
    options: {
      overwriteExisting: boolean;
      defaultStatus: WorkflowStatus;
    },
  ) => Promise<void> | void;
  isImporting?: boolean;
}

export const AdminImportValidatorModal: React.FC<AdminImportValidatorModalProps> = ({
  isOpen,
  onClose,
  report,
  onConfirmImport,
  isImporting = false,
}) => {
  const [overwriteDuplicates, setOverwriteDuplicates] = useState(false);
  const [initialStatus, setInitialStatus] = useState<WorkflowStatus>('draft');
  const [filterTab, setFilterTab] = useState<'all' | 'valid' | 'duplicate' | 'error'>('all');

  if (!isOpen || !report) return null;

  const filteredResults = report.results.filter((res) => {
    if (filterTab === 'valid') return res.status === 'valid';
    if (filterTab === 'duplicate') return res.status === 'duplicate';
    if (filterTab === 'error') return res.status === 'error';
    return true;
  });

  const importableCount = overwriteDuplicates
    ? report.validCount + report.duplicateCount
    : report.validCount;

  const handleCommit = async () => {
    const importableItems = report.results
      .filter(
        (res) => res.status === 'valid' || (overwriteDuplicates && res.status === 'duplicate'),
      )
      .map((res) => res.item);

    await onConfirmImport(importableItems, {
      overwriteExisting: overwriteDuplicates,
      defaultStatus: initialStatus,
    });
  };

  return (
    <div
      className="backdrop-blur-xs fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-3xl border border-border bg-card shadow-2xl duration-200 animate-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border p-5 sm:p-6">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded-xl bg-primary/10 p-2 text-primary">
                <Upload size={20} />
              </span>
              <h2 className="text-xl font-black text-foreground">
                Import Oldidan Sifat va Takroriylik Nazorati
              </h2>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {report.kind.toUpperCase()} kontenti bazaga yozilishidan oldin to‘liq tekshirildi.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X size={20} />
          </button>
        </div>

        {/* 4 Stat Overview Tiles */}
        <div className="grid grid-cols-2 gap-3 border-b border-border bg-muted/20 p-5 sm:grid-cols-4 sm:p-6">
          {/* Total */}
          <div className="shadow-2xs rounded-2xl border border-border/80 bg-card p-3.5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-xs font-semibold">Jami Tahlil</span>
              <Layers size={16} />
            </div>
            <div className="mt-2 text-2xl font-black text-foreground">{report.totalParsed} ta</div>
            <span className="text-[11px] text-muted-foreground">Fayldan o‘qildi</span>
          </div>

          {/* Valid */}
          <div className="shadow-2xs rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3.5">
            <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
              <span className="text-xs font-semibold">Toza & Yangi</span>
              <CheckCircle2 size={16} />
            </div>
            <div className="mt-2 text-2xl font-black text-emerald-600 dark:text-emerald-400">
              {report.validCount} ta
            </div>
            <span className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
              Xatosiz, yangi element
            </span>
          </div>

          {/* Duplicate */}
          <div className="shadow-2xs rounded-2xl border border-amber-500/20 bg-amber-500/5 p-3.5">
            <div className="flex items-center justify-between text-amber-600 dark:text-amber-400">
              <span className="text-xs font-semibold">Takroriy (Dublikat)</span>
              <AlertTriangle size={16} />
            </div>
            <div className="mt-2 text-2xl font-black text-amber-600 dark:text-amber-400">
              {report.duplicateCount} ta
            </div>
            <span className="text-[11px] text-amber-700/80 dark:text-amber-300/80">
              Bazada allaqachon bor
            </span>
          </div>

          {/* Errors */}
          <div className="shadow-2xs rounded-2xl border border-rose-500/20 bg-rose-500/5 p-3.5">
            <div className="flex items-center justify-between text-rose-600 dark:text-rose-400">
              <span className="text-xs font-semibold">Xatoli Maydonlar</span>
              <XCircle size={16} />
            </div>
            <div className="mt-2 text-2xl font-black text-rose-600 dark:text-rose-400">
              {report.errorCount} ta
            </div>
            <span className="text-[11px] text-rose-700/80 dark:text-rose-300/80">
              Import qilinmaydi
            </span>
          </div>
        </div>

        {/* Tab Filters */}
        <div className="flex items-center justify-between border-b border-border px-5 py-2.5 sm:px-6">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-bold">
            <button
              onClick={() => setFilterTab('all')}
              className={`rounded-xl px-3 py-1.5 transition-all ${
                filterTab === 'all'
                  ? 'bg-foreground text-background'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              Barchasi ({report.totalParsed})
            </button>
            <button
              onClick={() => setFilterTab('valid')}
              className={`rounded-xl px-3 py-1.5 transition-all ${
                filterTab === 'valid'
                  ? 'bg-emerald-600 text-white'
                  : 'text-emerald-600 hover:bg-emerald-500/10'
              }`}
            >
              Yangi ({report.validCount})
            </button>
            <button
              onClick={() => setFilterTab('duplicate')}
              className={`rounded-xl px-3 py-1.5 transition-all ${
                filterTab === 'duplicate'
                  ? 'bg-amber-600 text-white'
                  : 'text-amber-600 hover:bg-amber-500/10'
              }`}
            >
              Takroriy ({report.duplicateCount})
            </button>
            {report.errorCount > 0 && (
              <button
                onClick={() => setFilterTab('error')}
                className={`rounded-xl px-3 py-1.5 transition-all ${
                  filterTab === 'error'
                    ? 'bg-rose-600 text-white'
                    : 'text-rose-600 hover:bg-rose-500/10'
                }`}
              >
                Xatolar ({report.errorCount})
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Items View */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6">
          <div className="space-y-2.5">
            {filteredResults.length === 0 ? (
              <div className="p-8 text-center text-xs text-muted-foreground">
                Ushbu filtr bo‘yicha elementlar mavjud emas.
              </div>
            ) : (
              filteredResults.map((res) => (
                <div
                  key={res.index}
                  className={`flex flex-col gap-2 rounded-2xl border p-3.5 transition-all sm:flex-row sm:items-center sm:justify-between ${
                    res.status === 'valid'
                      ? 'border-emerald-500/20 bg-emerald-500/5'
                      : res.status === 'duplicate'
                        ? 'border-amber-500/20 bg-amber-500/5'
                        : 'border-rose-500/20 bg-rose-500/5'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5">
                      {res.status === 'valid' && (
                        <CheckCircle2 size={18} className="text-emerald-500" />
                      )}
                      {res.status === 'duplicate' && (
                        <AlertTriangle size={18} className="text-amber-500" />
                      )}
                      {res.status === 'error' && <XCircle size={18} className="text-rose-500" />}
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-foreground">
                          {res.identifier}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-black uppercase ${
                            res.status === 'valid'
                              ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                              : res.status === 'duplicate'
                                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : 'bg-rose-500/20 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {res.status === 'valid'
                            ? 'Tayyor'
                            : res.status === 'duplicate'
                              ? 'Takroriy'
                              : 'Xatolik'}
                        </span>
                      </div>

                      {/* Error & Warning details */}
                      {res.errors.length > 0 && (
                        <p className="mt-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                          ❌ {res.errors.join('; ')}
                        </p>
                      )}
                      {res.duplicateReason && (
                        <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                          ⚠️ {res.duplicateReason}
                        </p>
                      )}
                      {res.warnings.length > 0 && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          ℹ️ {res.warnings.join('; ')}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Footer Options & Actions */}
        <div className="flex flex-col gap-4 border-t border-border bg-muted/10 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="space-y-2">
            {/* Overwrite Checkbox */}
            {report.duplicateCount > 0 && (
              <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-foreground">
                <input
                  type="checkbox"
                  checked={overwriteDuplicates}
                  onChange={(e) => setOverwriteDuplicates(e.target.checked)}
                  className="h-4 w-4 rounded-md border-border text-primary focus:ring-primary"
                />
                <span>Mavjud takroriy elementlarni yangilash (Overwrite)</span>
              </label>
            )}

            {/* Workflow Status Selector */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-muted-foreground">Boshlang‘ich holat:</span>
              <select
                value={initialStatus}
                onChange={(e) => setInitialStatus(e.target.value as WorkflowStatus)}
                className="rounded-xl border border-border bg-background px-3 py-1 font-bold text-foreground focus:border-primary"
              >
                <option value="draft">🟡 Qoralama (Draft - tavsiya etiladi)</option>
                <option value="review">🔵 Tekshiruvda (Review)</option>
                <option value="published">🟢 Darhol nashr qilish (Published)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Button variant="outline" onClick={onClose} disabled={isImporting}>
              Bekor qilish
            </Button>
            <Button
              variant="default"
              onClick={handleCommit}
              disabled={importableCount === 0 || isImporting}
              className="gap-2 font-bold shadow-lg shadow-primary/20"
            >
              <span>
                {isImporting ? 'Yuklanmoqda...' : `${importableCount} ta elementni bazaga yozish`}
              </span>
              <ArrowRight size={16} />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};
