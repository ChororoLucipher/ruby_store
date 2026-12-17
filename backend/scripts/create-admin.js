// Creates the app's admin user in Supabase Auth from the terminal.
// Usage: npm run create-admin            (asks for the email)
//        npm run create-admin -- owner@example.com
// The password is always typed at a hidden prompt, never passed as an argument.
// If the email already belongs to a Supabase user, that user keeps their
// password and is given the admin role.
import { createAdminUser, findUserByEmail, grantAdminRole, isAdmin } from './lib/adminUsers.js';
import { createPrompt } from './lib/prompt.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 72;

async function main(prompt) {
  const email = (process.argv[2] ?? (await prompt.ask('Admin email: '))).trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new Error(`"${email}" is not a valid email address.`);

  const existing = await findUserByEmail(email);
  if (existing) {
    if (isAdmin(existing)) {
      console.log(`${email} already exists and is already an admin. Nothing changed.`);
      return;
    }
    await grantAdminRole(existing);
    console.log(`${email} already existed. Kept their password and gave them the admin role.`);
    return;
  }

  const password = await prompt.ask(`Password (min ${MIN_PASSWORD_LENGTH} characters, hidden): `, {
    hidden: true,
  });
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`The password must have at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    throw new Error(`The password must have at most ${MAX_PASSWORD_LENGTH} characters.`);
  }
  const confirm = await prompt.ask('Confirm password: ', { hidden: true });
  if (confirm !== password) throw new Error("The passwords don't match.");

  await createAdminUser(email, password);
  console.log(`Admin user ${email} created. You can log in to the app now.`);
}

const prompt = createPrompt();
try {
  await main(prompt);
} catch (error) {
  console.error(`\n${error.message} No admin user was created.`);
  // Set the exit code instead of calling process.exit(), which can crash Node
  // on Windows while network connections are still closing.
  process.exitCode = 1;
} finally {
  prompt.close();
}
