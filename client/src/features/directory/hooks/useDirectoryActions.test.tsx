import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useDirectoryActions } from './useDirectoryActions';

function QueryHarness() {
  const location = useLocation();
  const navigate = useNavigate();
  const directory = useDirectoryActions();

  return (
    <>
      <label htmlFor="search">Search</label>
      <input
        id="search"
        value={directory.searchDraft}
        onChange={(event) => directory.setSearchDraft(event.target.value)}
      />
      <button type="button" onClick={directory.clearSearch}>
        Clear
      </button>
      <button type="button" onClick={() => directory.setSort('age')}>
        Sort age
      </button>
      <button type="button" onClick={() => directory.setDirection('desc')}>
        Descending
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Back
      </button>
      <output aria-label="location">{location.search || '(empty)'}</output>
      <output aria-label="query">{JSON.stringify(directory.query)}</output>
    </>
  );
}

function renderHarness(initialEntries = ['/']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <QueryHarness />
    </MemoryRouter>,
  );
}

afterEach(() => {
  vi.useRealTimers();
});

describe('useDirectoryActions', () => {
  it('repairs a noncanonical location once with replace and retains valid fields', async () => {
    renderHarness(['/?q=%20alice%20&page=2&sort=bad&direction=desc']);

    expect(await screen.findByLabelText('location')).toHaveTextContent(
      '?q=alice&direction=desc',
    );
    expect(screen.getByLabelText('query')).toHaveTextContent('"q":"alice"');
  });

  it('debounces search into a replace navigation without splitting words', async () => {
    vi.useFakeTimers();
    renderHarness(['/previous', '/?q=old']);

    fireEvent.change(screen.getByLabelText('Search'), {
      target: { value: 'Anne Marie' },
    });
    expect(screen.getByLabelText('location')).toHaveTextContent('?q=old');

    await act(() => vi.advanceTimersByTimeAsync(299));
    expect(screen.getByLabelText('location')).toHaveTextContent('?q=old');

    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByLabelText('location')).toHaveTextContent(
      '?q=Anne+Marie',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('location')).toHaveTextContent('(empty)');
  });

  it('clears search immediately with replace', () => {
    vi.useFakeTimers();
    renderHarness(['/?q=alice&sort=age']);

    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

    expect(screen.getByLabelText('Search')).toHaveValue('');
    expect(screen.getByLabelText('location')).toHaveTextContent('?sort=age');
  });

  it('pushes sort actions and restores URL state plus draft on Back', async () => {
    renderHarness(['/?q=alice']);

    fireEvent.click(screen.getByRole('button', { name: 'Sort age' }));
    expect(screen.getByLabelText('location')).toHaveTextContent(
      '?q=alice&sort=age',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Descending' }));
    expect(screen.getByLabelText('location')).toHaveTextContent(
      '?q=alice&sort=age&direction=desc',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByLabelText('location')).toHaveTextContent(
      '?q=alice&sort=age',
    );
    expect(await screen.findByLabelText('Search')).toHaveValue('alice');
  });
});
