// Runs before `npm run dev` / `npm start`: makes sure the SQLite driver matches this Node.js version,
// and explains the fix instead of letting every page crash later.
try {
  const Database = require("better-sqlite3");
  new Database(":memory:").close(); // loads the compiled driver
} catch (e) {
  if (/NODE_MODULE_VERSION|was compiled against a different Node\.js version/.test(String(e && e.message))) {
    console.error(
      "\n✖ The database driver was built for a different Node.js version than the one running now (" + process.version + ").\n" +
        "  Fix it with ONE of these:\n" +
        "    • nvm use            (switches to the Node version in .nvmrc — recommended)\n" +
        "    • npm rebuild better-sqlite3   (rebuilds the driver for " + process.version + ")\n"
    );
    process.exit(1);
  }
  throw e;
}
