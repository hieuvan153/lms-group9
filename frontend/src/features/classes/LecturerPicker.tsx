import React, { useState } from 'react';
import { LecturerOption, useLecturerSearch } from './api';
import { FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface LecturerPickerProps {
  selected: LecturerOption | null;
  onSelect: (lecturer: LecturerOption | null) => void;
}

function optionLabel(lecturer: LecturerOption): string {
  return `${lecturer.fullName} (${lecturer.staffCode ?? lecturer.email})`;
}

/**
 * Search field plus a select of active users with the Lecturer role. The chosen lecturer stays
 * in the list while another search is typed, so the choice is never lost silently.
 */
export function LecturerPicker({ selected, onSelect }: LecturerPickerProps) {
  const [search, setSearch] = useState('');
  const { data: results = [], isLoading, error } = useLecturerSearch(search.trim());

  const options =
    selected && !results.some((l) => l.id === selected.id) ? [selected, ...results] : results;

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onSelect(options.find((l) => l.id === e.target.value) ?? null);
  };

  return (
    <>
      <FormField label="Search lecturer" hint="Name, e-mail or staff code.">
        <input
          aria-label="Search lecturer"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="e.g. Lecturer Two"
          style={{ width: '100%' }}
        />
      </FormField>

      <FormField
        label="Lecturer"
        hint={error ? getErrorMessage(error, 'Could not load lecturers.') : undefined}
      >
        <select
          aria-label="Lecturer"
          value={selected?.id ?? ''}
          onChange={handleChange}
          style={{ width: '100%' }}
        >
          <option value="">{isLoading ? 'Loading lecturers...' : 'Choose a lecturer'}</option>
          {options.map((l) => (
            <option key={l.id} value={l.id}>
              {optionLabel(l)}
            </option>
          ))}
        </select>
      </FormField>
      {!isLoading && !error && options.length === 0 && (
        <p className="text-[11px] text-gray-500 -mt-2 mb-3">No lecturer matches the search.</p>
      )}
    </>
  );
}
