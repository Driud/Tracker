import { AssessmentsTable } from './AssessmentsTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { useAssessments, useSubjects } from '@/lib/queries';
import { useUiStore } from '@/stores/uiStore';
import { Link } from '@tanstack/react-router';
import { Plus } from 'lucide-react';

export function AllAssessmentsPage() {
  const { data: subjects = [] } = useSubjects(false);
  const { data: rows = [], isLoading } = useAssessments({});
  const openNewAssessment = useUiStore((s) => s.openNewAssessment);

  return (
    <div className="notion-page full-width">
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-[32px] font-bold tracking-tight">All assessments</h1>
          <p className="text-[14px] text-[var(--text-secondary)]">
            Every practice exam, practice SAC, and real SAC across your subjects.
          </p>
        </div>
      </div>

      {subjects.length === 0 ? (
        <EmptyState
          title="No subjects configured"
          description="Add a subject in Settings first before logging your practice exams or SACs."
          action={
            <Link to="/settings" search={{ tab: 'subjects', add: '1' }}>
              <Button variant="primary">
                <Plus size={14} />
                Add subject
              </Button>
            </Link>
          }
        />
      ) : isLoading ? (
        <div className="text-[14px] text-[var(--text-secondary)] py-10">Loading assessments…</div>
      ) : rows.length === 0 ? (
        <EmptyState
          title="No assessments logged yet"
          description="Log your first practice exam or SAC. Score rows pre-fill from your subject's components."
          action={
            <Button variant="primary" onClick={() => openNewAssessment()}>
              <Plus size={14} />
              Log first assessment
            </Button>
          }
        />
      ) : (
        <AssessmentsTable rows={rows} syncUrl={true} />
      )}
    </div>
  );
}
