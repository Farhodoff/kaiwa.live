import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { AdminImportValidatorModal } from '../AdminImportValidatorModal';
import { ContentValidationReport } from '../../../services/ContentImportValidatorService';

describe('AdminImportValidatorModal', () => {
  const sampleReport: ContentValidationReport = {
    kind: 'kanji',
    totalParsed: 3,
    validCount: 1,
    duplicateCount: 1,
    errorCount: 1,
    canProceed: true,
    results: [
      {
        item: { kanji: '火', level: 'N5', meaningUz: 'Olov' },
        index: 0,
        status: 'valid',
        identifier: '火',
        errors: [],
        warnings: [],
      },
      {
        item: { kanji: '水', level: 'N5', meaningUz: 'Suv' },
        index: 1,
        status: 'duplicate',
        identifier: '水',
        duplicateReason: 'Bazada allaqachon mavjud',
        errors: [],
        warnings: [],
      },
      {
        item: { kanji: '', level: 'N5', meaningUz: 'Xato' },
        index: 2,
        status: 'error',
        identifier: 'Kanji #3',
        errors: ['Kanji belgisi kiritilmagan.'],
        warnings: [],
      },
    ],
  };

  it('renders summary tiles with accurate counts', () => {
    render(
      <AdminImportValidatorModal
        isOpen={true}
        onClose={vi.fn()}
        report={sampleReport}
        onConfirmImport={vi.fn()}
      />,
    );

    expect(screen.getByText('3 ta')).toBeInTheDocument(); // Jami
    expect(screen.getByText('1 ta elementni bazaga yozish')).toBeInTheDocument();
    expect(screen.getByText('Import Oldidan Sifat va Takroriylik Nazorati')).toBeInTheDocument();
  });

  it('allows switching duplicate overwrite option and calls onConfirmImport with chosen workflow status', async () => {
    const onConfirmImport = vi.fn();
    render(
      <AdminImportValidatorModal
        isOpen={true}
        onClose={vi.fn()}
        report={sampleReport}
        onConfirmImport={onConfirmImport}
      />,
    );

    // Toggle overwrite duplicates
    const overwriteCheckbox = screen.getByRole('checkbox');
    expect(overwriteCheckbox).not.toBeChecked();
    fireEvent.click(overwriteCheckbox);
    expect(overwriteCheckbox).toBeChecked();

    // Importable count should increase from 1 to 2
    expect(screen.getByText('2 ta elementni bazaga yozish')).toBeInTheDocument();

    // Change status to published
    const statusSelect = screen.getByRole('combobox');
    fireEvent.change(statusSelect, { target: { value: 'published' } });

    // Click confirm button
    const submitBtn = screen.getByText('2 ta elementni bazaga yozish');
    fireEvent.click(submitBtn);

    expect(onConfirmImport).toHaveBeenCalledWith(
      [
        { kanji: '火', level: 'N5', meaningUz: 'Olov' },
        { kanji: '水', level: 'N5', meaningUz: 'Suv' },
      ],
      {
        overwriteExisting: true,
        defaultStatus: 'published',
      },
    );
  });

  it('filters results list when clicking filter tabs', () => {
    render(
      <AdminImportValidatorModal
        isOpen={true}
        onClose={vi.fn()}
        report={sampleReport}
        onConfirmImport={vi.fn()}
      />,
    );

    expect(screen.getByText('火')).toBeInTheDocument();
    expect(screen.getByText('水')).toBeInTheDocument();
    expect(screen.getByText('Kanji #3')).toBeInTheDocument();

    // Click "Xatolar" tab
    const errorsTab = screen.getByText(/Xatolar \(1\)/);
    fireEvent.click(errorsTab);

    expect(screen.queryByText('火')).not.toBeInTheDocument();
    expect(screen.queryByText('水')).not.toBeInTheDocument();
    expect(screen.getByText('Kanji #3')).toBeInTheDocument();
  });
});
