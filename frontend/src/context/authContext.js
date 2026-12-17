import { createContext } from 'react';

// Value: { user, status: 'loading' | 'authenticated' | 'guest', login, logout }
export const AuthContext = createContext(null);
