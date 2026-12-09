import Image from "next/image";
import { PlaybookGate } from "./playbook-gate";
import styles from "./playbook-page.module.css";

export function PlaybookPage({ polish = false }: { polish?: boolean }) {
  return <main id="main-content" tabIndex={-1} className={styles.page}>
    <section className={styles.frame} aria-labelledby="playbook-heading">
      <Image src="/images/playbook-cover-v7b-decf4f59.png" alt={polish ? "Okładka Sovereign Human Playbook" : "Sovereign Human Playbook cover"} width={360} height={540} priority />
      <div>
        <h1 id="playbook-heading">Sovereign Human Playbook</h1>
        <div className={styles.description}>
          <p>{polish ? "Poznaj sposoby określania zakresu testów bezpieczeństwa." : "Learn how to scope bounded security tests."}</p>
          <p>{polish ? "Dowiedz się, jak oceniać dowody i opisywać wyniki." : "Explore how to assess evidence and report findings."}</p>
          <p>{polish ? "Bezpłatny PDF w języku angielskim zawiera 18 rozdziałów." : "The free PDF contains eighteen chapters."}</p>
        </div>
        <PlaybookGate polish={polish} />
      </div>
    </section>
  </main>;
}
