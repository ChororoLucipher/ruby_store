import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import RefreshBar from '../components/ui/RefreshBar.jsx';
import useLoader from './useLoader.js';

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('useLoader', () => {
  it('shows cached data at once on the next visit and refreshes it', async () => {
    const first = vi.fn(() => Promise.resolve({ total: 1 }));
    const visit1 = renderHook(() => useLoader(first, 0, 'report:a'));
    await waitFor(() => expect(visit1.result.current.status).toBe('ready'));
    visit1.unmount();

    const fresh = deferred();
    const second = vi.fn(() => fresh.promise);
    const visit2 = renderHook(() => useLoader(second, 0, 'report:a'));

    expect(visit2.result.current).toMatchObject({
      status: 'ready',
      data: { total: 1 },
      refreshing: true,
    });
    await act(async () => fresh.resolve({ total: 2 }));
    expect(visit2.result.current).toMatchObject({ data: { total: 2 }, refreshing: false });
  });

  it('shows loading, not the old data, when the key changes to one never loaded', async () => {
    const pending = deferred();
    const loads = { a: () => Promise.resolve('A'), b: () => pending.promise };
    const { result, rerender } = renderHook(({ key }) => useLoader(loads[key], 0, key), {
      initialProps: { key: 'a' },
    });
    await waitFor(() => expect(result.current.data).toBe('A'));

    rerender({ key: 'b' });
    expect(result.current).toMatchObject({ status: 'loading', data: null, refreshing: false });

    await act(async () => pending.resolve('B'));
    expect(result.current).toMatchObject({ status: 'ready', data: 'B' });
  });

  it('reports errors and goes back to loading on reload', async () => {
    let attempt = 0;
    const load = vi.fn(() =>
      ++attempt === 1 ? Promise.reject(new Error('offline')) : Promise.resolve('ok'),
    );
    const { result } = renderHook(() => useLoader(load, 0, 'flaky'));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.error.message).toBe('offline');

    act(() => result.current.reload());
    expect(result.current.status).toBe('loading');
    await waitFor(() => expect(result.current).toMatchObject({ status: 'ready', data: 'ok' }));
  });

  it('shows the refresh bar only while data on screen is being refreshed', async () => {
    const fresh = deferred();
    let calls = 0;
    const load = () => (++calls === 1 ? Promise.resolve('old') : fresh.promise);
    function Screen() {
      const { data } = useLoader(load, 0, 'bar-check');
      return (
        <>
          <RefreshBar />
          <p>{data}</p>
        </>
      );
    }

    const first = render(<Screen />);
    await screen.findByText('old');
    expect(screen.queryByTestId('refresh-bar')).not.toBeInTheDocument();
    first.unmount();

    render(<Screen />);
    expect(screen.getByText('old')).toBeInTheDocument();
    expect(screen.getByTestId('refresh-bar')).toBeInTheDocument();
    await act(async () => fresh.resolve('new'));
    expect(screen.getByText('new')).toBeInTheDocument();
    expect(screen.queryByTestId('refresh-bar')).not.toBeInTheDocument();
  });
});
