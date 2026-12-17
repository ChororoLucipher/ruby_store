// Gives an existing Supabase Auth user the "admin" role so they can log in to the app.
// Create the user first in the Supabase dashboard (Authentication > Users > Add user).
// Usage: npm run make-admin -- owner@example.com
import { db } from '../src/models/db.js';

const email = process.argv[2]?.trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make-admin -- <email>');
  process.exit(1);
}

async function findUserByEmail(address) {
  const supabase = db();
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === address);
    if (match) return match;
    if (data.users.length < 200) return null;
  }
}

const user = await findUserByEmail(email);
if (!user) {
  console.error(`No Supabase user with email ${email}. Create it in the dashboard first.`);
  process.exit(1);
}

const { error } = await db().auth.admin.updateUserById(user.id, {
  app_metadata: { ...user.app_metadata, role: 'admin' },
});
if (error) {
  console.error(`Could not update the user: ${error.message}`);
  process.exit(1);
}

console.log(`${email} is now an admin.`);
