import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SubjectEditor } from './SubjectEditor';
import { useUiStore } from '@/stores/uiStore';

vi.mock('@/lib/ipc', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/ipc')>();
  return {
    ...actual,
    ipc: {
      ...actual.ipc,
      subjectCreate: vi.fn().mockResolvedValue({
        subject: { id: 's1', name: 'Maths' },
        components: [],
        calibration_points: [],
      }),
    },
  };
});

describe('SubjectEditor', () => {
  beforeEach(() => {
    useUiStore.setState({ appMode: 'simple' });
  });

  it('shows VCE subject picker, hides advanced fields in simple mode, and fills papers on click', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <SubjectEditor />
      </QueryClientProvider>,
    );

    expect(screen.queryByText(/Target score/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Final exam date/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Study score calibration/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Specialist Mathematics/i }));

    const nameInput = screen.getByPlaceholderText(/Mathematics, Biology/i) as HTMLInputElement;
    expect(nameInput.value).toBe('Specialist Mathematics');
    expect(screen.getAllByLabelText('Component name')).toHaveLength(2);
    expect((screen.getAllByLabelText('Max marks')[0] as HTMLInputElement).value).toBe('40');
    expect((screen.getAllByLabelText('Max marks')[1] as HTMLInputElement).value).toBe('80');
  });

  it('reveals weights, target score, exam date, and calibration in advanced mode', () => {
    useUiStore.setState({ appMode: 'advanced' });
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <SubjectEditor />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Target score/i)).toBeInTheDocument();
    expect(screen.getByText(/Final exam date/i)).toBeInTheDocument();
    expect(screen.getByText(/Study score calibration/i)).toBeInTheDocument();
    expect(screen.getByText(/Weights:/i)).toBeInTheDocument();
  });
});
