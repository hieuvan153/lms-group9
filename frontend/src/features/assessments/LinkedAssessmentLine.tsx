import React from 'react';
import { Link } from 'react-router-dom';
import { useAssessment } from './api';

interface LinkedAssessmentLineProps {
  /** "Replaces" on the replacement draft, "Replaced by" on the original. */
  label: 'Replaces' | 'Replaced by';
  assessmentId: string;
  /** The title when the caller already holds it (a row of the class list); nothing is read then. */
  knownTitle?: string;
  className?: string;
}

/**
 * The line "Replaces: <title>" or "Replaced by: <title>" with a link to the other assessment
 * (plan 006 D10). The API gives only the id, so the title is read with `GET /api/assessments/:id`
 * (`useAssessment`, decided 5 Dec 2026, G22) unless the caller already has it.
 */
export function LinkedAssessmentLine({
  label,
  assessmentId,
  knownTitle,
  className = 'm-0 text-xs text-gray-600',
}: LinkedAssessmentLineProps) {
  const linked = useAssessment(knownTitle === undefined ? assessmentId : undefined);
  const title =
    knownTitle ?? linked.data?.title ?? (linked.isError ? 'another assessment' : 'Loading…');

  return (
    <p className={className}>
      {`${label}: `}
      <Link
        to={`/assessments/${assessmentId}/edit`}
        className="font-semibold text-[#79152E] hover:underline"
      >
        {title}
      </Link>
    </p>
  );
}
