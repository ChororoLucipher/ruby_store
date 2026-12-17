import { db } from '../../src/models/db.js';

const PAGE_SIZE = 200;

export async function findUserByEmail(email) {
  const supabase = db();
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: PAGE_SIZE });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === email);
    if (match) return match;
    if (data.users.length < PAGE_SIZE) return null;
  }
}

export function isAdmin(user) {
  return user?.app_metadata?.role === 'admin';
}

export async function grantAdminRole(user) {
  const { error } = await db().auth.admin.updateUserById(user.id, {
    app_metadata: { ...user.app_metadata, role: 'admin' },
  });
  if (error) throw error;
}

export async function createAdminUser(email, password) {
  const { error } = await db().auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { role: 'admin' },
  });
  if (error) throw error;
}
