# Local recovery test tooling

Run with Node 22.23.2: `node scripts/recovery/install-test-tools.mjs`.
The installer fetches only the official [age v1.2.1 release](https://github.com/FiloSottile/age/releases/tag/v1.2.1), checks the pinned archive and executable SHA-256 values, and writes under `/tmp/ieee-recovery-tools`. No system package or application dependency changes. The pins record the official release bytes fetched for the synthetic local rehearsal; this is not an independently verified upstream signature or a production tool-approval claim.

Only X25519 age recipients are used. Keys generated during tests remain in a private disposable directory outside backup/journal artifacts. Live key custody, current version/security approval, private GitHub repository protections and an independent operations host remain G-R5 gates. The monitor service/timer files are provisioning templates, not installed services.
