import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { clearLoaderCache } from '../hooks/useLoader.js';

// Each test starts with no data kept from the one before.
afterEach(() => clearLoaderCache());
