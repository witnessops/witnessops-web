import "server-only";
import { purgeExpiredPlaybookState } from "./playbook-access";
import { checkedPlaybookStorage } from "./playbook-storage";

let timer: ReturnType<typeof setInterval> | undefined;

export function startPlaybookRetention() {
  if (timer) return;
  const sweep = () => {
    try {
      purgeExpiredPlaybookState(checkedPlaybookStorage().database);
    } catch {
      console.error("Playbook retention sweep unavailable");
    }
  };
  sweep();
  timer = setInterval(sweep, 60 * 60 * 1000);
  timer.unref();
}
