# Private Playbook storage

## Before enabling the homepage

The infrastructure owner must verify the attached encrypted data volume, its filesystem UUID, expected host mountpoint, and distinct device from the system volume. Use a single application writer on the node holding that disk. Record the volume identity privately. Ensure the node and pod start only after that filesystem is mounted. On the underlying system disk the two source directories must be absent. Container mount records can confirm a shared block device and directory bind roots. Only the host and cloud preflight establish encryption and volume provenance.

Pre-create these directories at the **filesystem root** of the encrypted ext4 or XFS disk. Preserve the filesystem-relative names when selecting Kubernetes host paths. The container runs as UID/GID 1001. Under private-books, place a root-owned read-only .playbook-disk-id containing the verified lowercase filesystem UUID. The expected First Edition PDF is sovereign-human-playbook/volume-i-first-edition-v7b-70686546/reader.pdf with SHA-256 `706865464a858a5a9ba5af2aa23521a0f6b1415270a9b8c1bf14538f584895bc`. Provision it through authorized private custody. Give the app read/traverse permission. Under playbook-access, pre-create an empty access.sqlite for a new installation. The app owns the directory (0700) and database (0600). Existing live state must survive ordinary image replacement. Do not truncate it.

This fragment illustrates a future pod spec. Replace the illustrative host mountpoint and UUID with owner-verified values. Apply it separately to each intended deployment, using isolated staging state and a synthetic artifact for offline acceptance.

```yaml
volumes:
  - name: private-books
    hostPath:
      path: /mnt/playbook-disk/private-books
      type: Directory
  - name: playbook-access
    hostPath:
      path: /mnt/playbook-disk/playbook-access
      type: Directory
containers:
  - name: witnessops-web
    volumeMounts:
      - {name: private-books, mountPath: /data/private-books, readOnly: true}
      - {name: playbook-access, mountPath: /data/playbook-access, readOnly: false}
    env:
      - {name: PLAYBOOK_PRIVATE_PDF, value: /data/private-books/sovereign-human-playbook/volume-i-first-edition-v7b-70686546/reader.pdf}
      - {name: PLAYBOOK_STATE_DIR, value: /data/playbook-access}
      - {name: PLAYBOOK_DISK_ID, value: "<verified filesystem UUID>"}
```

Mount the pre-existing subdirectories directly. No DirectoryOrCreate, whole-disk container mount, writable PDF mount, emptyDir or automatic database creation. Confirm in the running pod that /proc/self/mountinfo shows roots /private-books and /playbook-access on the same device, with ro and rw respectively. A missing dependency returns a generic service-unavailable response before issuing a code. Direct anonymous downloads return 403. The release host adapter's JSON patch replaces only the observed container image. Mounts and environment must already be present. Recheck both before and after deployment and rollback. The protected publish workflow builds its dispatched main SHA. Compare that whole tree to the last production source immediately before proposing a release.

## Privacy and recovery

The transaction sends an eight-digit code through the configured transactional provider. Browser challenges last ten minutes and allow five wrong attempts. Download grants last 24 hours. The SQLite database retains digests and expiry/attempt counters. Sending a code creates no marketing subscription. Source, recipient and aggregate abuse counters live in each server process and reset on restart. Retain the existing trusted-proxy header handling. Multiple replicas require separate review of aggregate limits and shared SQLite locking.

Each database operation deletes expired rows with SQLite secure deletion enabled. Each configured Node server also sweeps the verified storage at startup and hourly while running. Monitor the generic sweep-failure log. Under normal operation, challenge records are removed within 70 minutes of issue and grant records within 25 hours. Offline or inaccessible storage cannot be swept until restored. Require a documented finite retention period for provider messages, delivery traces and backups. Suppress request bodies, cookies, verification codes and recipient addresses in proxy, application and provider diagnostic logs. The local file mailbox is for synthetic tests only.

Keep a custody-controlled encrypted backup of the approved PDF and verify its pinned digest on restore. Exclude ephemeral grants, mailboxes and SQLite journals from file backups. If taking whole-volume snapshots, authorize encryption, access and expiry first. Restore PDF and marker only after re-verifying disk identity. Reinitialize empty grant state after disaster recovery so restored codes and sessions cannot be replayed. Readers can request new codes. Normal restarts reuse the intact live database.

For a failed rollout, stop new exposure using the protected image rollback process with the previously observed digest and a fresh expected-current digest check. Keep disk custody and defined mounts intact. Invalidate state separately if integrity or confidentiality is in question. Verify the English and Polish homepages, the prior image, mount identity and anonymous denial (or absence of the route on an older image). A missing or corrupt volume is a readiness failure. Restarting on the system disk cannot recover it.

## Reproduce locally

From a clean release clone with Node 22 and pnpm 9.15.4, install locked dependencies and run `pnpm health`. Run `python3 tests/playbook/prepare-fixture.py` and save its printed temporary directory as FIXTURE. In "$FIXTURE/web", install the same locked dependencies and run `pnpm --filter witnessops-web build`. This disposable copy changes only the compiled-in storage paths, mountinfo input and PDF digest. The release has no test switch. Source "$FIXTURE/env" **only for fixture acceptance**. Run `CI=1 pnpm exec playwright test tests/ui-proof/playbook-home.spec.ts --project=chromium --workers=1` from the fixture checkout with loopback port 3001 free. From the clean release checkout run `python3 tests/playbook/lifecycle.py "$FIXTURE"` with port 3134 free. That check uses both builds, starts and stops its own loopback servers, and temporarily removes only synthetic files. These checks model mount records and disk loss. Physical encrypted volume attachment and container mount propagation require operator acceptance.
