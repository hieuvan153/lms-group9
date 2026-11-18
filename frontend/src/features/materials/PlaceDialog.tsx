import React, { useEffect, useState } from 'react';
import {
  Material,
  Publication,
  UnitType,
  usePlaceMaterial,
  useUpdatePublication,
} from './api';
import { Dialog } from '../../shared/ui/Dialog';
import { DialogActions, ErrorBanner, FormField } from '../../shared/ui/FormField';
import { getErrorMessage } from '../../shared/ui/format';

interface PlaceDialogProps {
  classId?: string;
  target: {
    material: Material;
    existingPub?: Publication;
  } | null;
  onClose: () => void;
}

/**
 * UC-7 / Feature 004 T040: Place a material in a chapter or week as a draft entry,
 * or move an existing entry's chapter, week or order (available to any lecturer of the class).
 */
export const PlaceDialog: React.FC<PlaceDialogProps> = ({ classId, target, onClose }) => {
  const placeMutation = usePlaceMaterial(classId);
  const updatePublicationMutation = useUpdatePublication(classId);

  const [unitType, setUnitType] = useState<UnitType>('week');
  const [unitNo, setUnitNo] = useState<number>(1);
  const [sortOrder, setSortOrder] = useState<number>(1);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setUnitType(target.existingPub?.unitType ?? 'week');
      setUnitNo(target.existingPub?.unitNo ?? 1);
      setSortOrder(target.existingPub?.sortOrder ?? 1);
      setError(null);
    }
  }, [target]);

  if (!target) {
    return null;
  }

  const { material, existingPub } = target;
  const isMove = Boolean(existingPub);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    try {
      if (isMove && existingPub) {
        await updatePublicationMutation.mutateAsync({
          publicationId: existingPub.id,
          unitType,
          unitNo: Number(unitNo),
          sortOrder: Number(sortOrder),
        });
      } else {
        await placeMutation.mutateAsync({
          materialId: material.id,
          unitType,
          unitNo: Number(unitNo),
          sortOrder: Number(sortOrder),
        });
      }
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Could not place material in class.'));
    }
  };

  return (
    <Dialog
      open={Boolean(target)}
      title={isMove ? 'Move material placement' : 'Place as draft in class'}
      onClose={onClose}
      width={440}
    >
      <form onSubmit={handleSubmit}>
        <ErrorBanner message={error} />

        <div className="mb-4 pb-3 border-b border-gray-100">
          <div className="text-sm font-bold text-gray-900">{material.title}</div>
          <div className="text-xs text-gray-500 mt-0.5">
            {isMove
              ? 'Change the chapter, week or order of this material in the class.'
              : 'Places the newest version in a chapter or week as a draft entry. Students do not see draft entries until published by the responsible lecturer.'}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <FormField label="Chapter / week">
            <div className="flex gap-1.5">
              <select
                aria-label="Unit type"
                value={unitType}
                onChange={(e) => setUnitType(e.target.value as UnitType)}
                style={{ width: '58%' }}
              >
                <option value="week">Week</option>
                <option value="chapter">Chapter</option>
              </select>
              <input
                aria-label="Unit number"
                type="number"
                min={1}
                max={99}
                value={unitNo}
                onChange={(e) => setUnitNo(Number(e.target.value))}
                style={{ width: '42%' }}
              />
            </div>
          </FormField>

          <FormField label="Order in unit">
            <input
              aria-label="Order in unit"
              type="number"
              min={0}
              max={999}
              value={sortOrder}
              onChange={(e) => setSortOrder(Number(e.target.value))}
              style={{ width: '100%' }}
            />
          </FormField>
        </div>

        <DialogActions
          onCancel={onClose}
          submitLabel={isMove ? 'Save placement' : 'Place draft'}
          submitDisabled={placeMutation.isPending || updatePublicationMutation.isPending}
        />
      </form>
    </Dialog>
  );
};
