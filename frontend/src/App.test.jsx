import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import AuthProvider from './context/AuthProvider.jsx';

const ADMIN = { id: 'u1', email: 'owner@ruby.test' };

function jsonResponse(status, body) {
  return Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });
}

// routes: { 'GET /auth/me': [status, body], ... }
function mockApi(routes) {
  const fetchMock = vi.fn((url, options = {}) => {
    const key = `${options.method ?? 'GET'} ${url.replace('/api', '')}`;
    const [status, body] = routes[key] ?? [404, { error: { message: 'not mocked' } }];
    return jsonResponse(status, body);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const UNAUTHENTICATED = [
  401,
  { error: { message: 'Log in to continue.', code: 'UNAUTHENTICATED' } },
];

function renderAt(path) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('login', () => {
  it('sends guests to the login page', async () => {
    mockApi({ 'GET /auth/me': UNAUTHENTICATED });
    renderAt('/');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /create account/i })).not.toBeInTheDocument();
  });

  it('shows field errors without calling the API', async () => {
    const fetchMock = mockApi({ 'GET /auth/me': UNAUTHENTICATED });
    renderAt('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Log in' }));

    expect(screen.getByText('Enter your email address')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('logs in and opens the dashboard', async () => {
    const fetchMock = mockApi({
      'GET /auth/me': UNAUTHENTICATED,
      'POST /auth/login': [200, { data: { user: ADMIN } }],
      'GET /health': [200, { data: { status: 'ok', database: 'connected' } }],
    });
    renderAt('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'owner@ruby.test');
    await userEvent.type(screen.getByLabelText('Password'), 'secret123');
    await userEvent.click(screen.getByLabelText('Remember me'));
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('owner@ruby.test')).toBeInTheDocument();
    const loginCall = fetchMock.mock.calls.find(([url]) => url.endsWith('/auth/login'));
    expect(JSON.parse(loginCall[1].body)).toEqual({
      email: 'owner@ruby.test',
      password: 'secret123',
      remember: true,
    });
  });

  it('shows the server error for wrong credentials', async () => {
    mockApi({
      'GET /auth/me': UNAUTHENTICATED,
      'POST /auth/login': [401, { error: { message: 'Wrong email or password. Try again.' } }],
    });
    renderAt('/login');

    await userEvent.type(await screen.findByLabelText('Email'), 'owner@ruby.test');
    await userEvent.type(screen.getByLabelText('Password'), 'nope');
    await userEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password');
  });

  it('toggles password visibility', async () => {
    mockApi({ 'GET /auth/me': UNAUTHENTICATED });
    renderAt('/login');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
  });
});

describe('password reset', () => {
  it('confirms a reset request', async () => {
    mockApi({
      'GET /auth/me': UNAUTHENTICATED,
      'POST /auth/forgot-password': [200, { data: { sent: true } }],
    });
    renderAt('/forgot-password');

    await userEvent.type(await screen.findByLabelText('Email'), 'owner@ruby.test');
    await userEvent.click(screen.getByRole('button', { name: 'Send reset link' }));

    expect(await screen.findByRole('status')).toHaveTextContent('a reset link is on its way');
  });

  it('explains when the reset page is opened without a link token', async () => {
    mockApi({ 'GET /auth/me': UNAUTHENTICATED });
    renderAt('/reset-password');
    expect(await screen.findByRole('alert')).toHaveTextContent('password reset email');
  });
});

describe('logged-in admin', () => {
  it('shows the not-found page for unknown routes', async () => {
    mockApi({ 'GET /auth/me': [200, { data: { user: ADMIN } }] });
    renderAt('/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });
});
