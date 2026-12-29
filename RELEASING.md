# Releasing

`@revenium/revvy` is built and published only from the public repo, `revenium/revenium-revvy-cli`, by `.github/workflows/publish.yml`. Do not run `npm publish` from a laptop: it skips the malware scan.

1. Merge the release PR on the public repo. It carries the version in `package.json` and in `src/constants/version.ts`, which `revvy --version` prints, and its `CHANGELOG.md` section.
2. Wait for CI to pass on that merge commit. The publish workflow runs no tests of its own.
3. Push the tag `v<version>` on that commit in the public repo.

The workflow builds and packs the package, scans the packed file for malware, checks both the locked dependencies and the ones a customer gets today for known malicious packages, publishes that same file to npm, then creates the GitHub release with the scan report attached. It stops if the tag does not match both versions, if the tagged commit is not on `main`, or if the scan finds something or cannot run. npm trusts the workflow itself, so no token is needed.

## Rehearsing

Run it by hand: Actions, "Publish", "Run workflow". A manual run builds and scans and never publishes, and so does a pull request that changes the workflow. Tick `inject_eicar` to pack the EICAR anti-virus test file and see the scan refuse it.

## Settings outside this repository

A rehearsal passes without these, because it never reaches the upload:

- **npmjs.com**, package `@revenium/revvy`, Settings, Trusted Publisher: GitHub Actions, organization `revenium`, repository `revenium-revvy-cli`, workflow `publish.yml`, environment `npm`. Under Publishing access, require two-factor authentication and disallow tokens. Renaming the workflow file or the environment breaks the upload until this entry changes too.
- **Public repo, `npm` environment**, with required reviewers and deployments limited to tags `v*`. GitHub creates a missing environment by itself, with no protection, so check that it exists.
- **Public repo, a tag ruleset** that limits who can create, move or delete `v*`. A tag push runs the workflow file of the tagged commit, so this ruleset and the environment's reviewers are what stop a release that skips the scan; the checks inside the workflow guard against mistakes only.
