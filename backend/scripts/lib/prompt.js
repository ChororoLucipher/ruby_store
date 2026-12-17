import readline from 'node:readline';

// One terminal prompt session. ask(question, { hidden: true }) echoes nothing
// while typing, so passwords never appear on screen. Call close() when done.
export function createPrompt() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: Boolean(process.stdin.isTTY),
  });
  let muted = false;
  rl._writeToOutput = (text) => {
    if (!muted) rl.output.write(text);
    else if (text.includes('\n') || text.includes('\r')) rl.output.write('\n');
  };
  const lines = rl[Symbol.asyncIterator]();

  return {
    async ask(question, { hidden = false } = {}) {
      process.stdout.write(question);
      muted = hidden;
      const { value, done } = await lines.next();
      muted = false;
      if (hidden && !process.stdin.isTTY) process.stdout.write('\n');
      if (done) throw new Error('No input received.');
      return value;
    },
    close() {
      rl.close();
    },
  };
}
