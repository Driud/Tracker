import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { YearSelect, STANDARD_YEARS } from './YearSelect';

describe('YearSelect', () => {
  it('offers years from 2027 down to 2009 followed by Other…', () => {
    const onChange = vi.fn();
    render(<YearSelect value={2025} onChange={onChange} />);

    const select = screen.getByLabelText('Paper year') as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.textContent);

    expect(STANDARD_YEARS[0]).toBe(2027);
    expect(STANDARD_YEARS[STANDARD_YEARS.length - 1]).toBe(2009);
    expect(options[0]).toBe('2027');
    expect(options[options.length - 2]).toBe('2009');
    expect(options[options.length - 1]).toBe('Other…');
  });

  it('switches to custom year input when Other… is chosen', () => {
    const onChange = vi.fn();
    render(<YearSelect value={2025} onChange={onChange} />);

    const select = screen.getByLabelText('Paper year');
    fireEvent.change(select, { target: { value: '__other__' } });

    const input = screen.getByPlaceholderText(/Year \(e\.g\. 2006\)/i);
    expect(input).toBeInTheDocument();
    fireEvent.change(input, { target: { value: '2005' } });
    expect(onChange).toHaveBeenCalledWith(2005);
  });
});
