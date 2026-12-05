export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.PLAYBOOK_STATE_DIR) {
    const { startPlaybookRetention } = await import("./lib/server/playbook-retention");
    startPlaybookRetention();
  }
}
