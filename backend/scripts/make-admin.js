// Gives an existing Supabase Auth user the "admin" role so they can log in to the app.
// To create a new admin user from the terminal, use `npm run create-admin` instead.
// Usage: npm run make-admin -- owner@example.com
import { findUserByEmail, grantAdminRole } from './lib/adminUsers.js';

const email = process.argv[2]?.trim().toLowerCase();

try {
  if (!email) throw new Error('Usage: npm run make-admin -- <email>');
  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error(
      `No Supabase user with email ${email}. Run "npm run create-admin" to create one.`,
    );
  }
  await grantAdminRole(user);
  console.log(`${email} is now an admin.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
