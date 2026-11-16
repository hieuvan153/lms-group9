import React from 'react';
import { ImportSummary } from './api';

interface ImportSummaryPanelProps {
  summary: ImportSummary | null;
  errorMessage: string | null;
  fileName?: string;
  onClose: () => void;
  onImportAgain?: () => void;
}

export const ImportSummaryPanel: React.FC<ImportSummaryPanelProps> = ({
  summary,
  errorMessage,
  fileName,
  onClose,
  onImportAgain,
}) => {
  if (!summary && !errorMessage) {
    return null;
  }

  return (
    <div className="summary-box" role="region" aria-label="Import from Excel - result">
      <div className="summary-header">
        <span>Import result{fileName ? ` — ${fileName}` : ''}</span>
        <button type="button" className="dialog-close" onClick={onClose} aria-label="Close summary">
          ×
        </button>
      </div>

      <div style={{ padding: '18px 20px' }}>
        {errorMessage ? (
          <div className="error-banner" role="alert">
            {errorMessage}
          </div>
        ) : (
          summary && (
            <>
              <div className="summary-grid">
                <div className="stat-card">
                  <strong>{summary.enrolled}</strong>
                  <span>Enrolled</span>
                </div>
                <div className="stat-card">
                  <strong>{summary.created}</strong>
                  <span>Accounts created</span>
                </div>
                <div className="stat-card">
                  <strong>{summary.skipped}</strong>
                  <span>Skipped</span>
                </div>
                <div className="stat-card">
                  <strong>{summary.rejected}</strong>
                  <span>Rejected</span>
                </div>
              </div>

              {summary.details.length > 0 && (
                <table>
                  <thead>
                    <tr>
                      <th>Row</th>
                      <th>Student code</th>
                      <th>Result</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.details.map((item) => (
                      <tr key={`${item.row}-${item.studentCode}`}>
                        <td>{item.row}</td>
                        <td>{item.studentCode || '—'}</td>
                        <td>{item.outcome === 'skipped' ? 'Skipped' : 'Rejected'}</td>
                        <td>{item.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </>
          )
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '16px' }}>
          {onImportAgain && (
            <button type="button" className="btn-secondary" onClick={onImportAgain}>
              Import again
            </button>
          )}
          <button type="button" className="btn-primary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
