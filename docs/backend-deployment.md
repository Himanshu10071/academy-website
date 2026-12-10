# Backend deployment

GitHub Actions validates relevant pull requests into `main`, pushes to `main`, and manually dispatched runs. The checks use Node.js 22 and the root npm lockfile. They build shared code, type-check the backend, run the existing tests against disposable PostgreSQL with the project migrations, and build the backend for production. The tests mock Supabase Auth, S3, and Razorpay. A validated push to `main` deploys its commit through SSM. A manual Actions run validates the selected ref. Frontend source changes continue through Vercel. Changes to `frontend/package.json` can trigger backend CI/CD because it participates in the root workspace lockfile.

GitHub allows one active production deployment job in the concurrency group. A newer queued job can replace a waiting job. EC2 also takes an exclusive lock during installation, cutover, and rollback. The server fetches the commit from its existing Git remote, confirms it is reachable from `origin/main`, and runs the deployment script from that exact commit. It refuses to deploy an older or divergent commit over an active managed release.

Each build goes into its own directory under `/home/ubuntu/.academy-backend/releases`. The first successful cutover preserves the original checkout under `/home/ubuntu/.academy-backend/legacy`. `/home/ubuntu/academy-website` becomes a link to the active release, keeping the existing PM2 working path. The original checkout remains the source Git clone. Its `backend/.env` is the single production environment file, linked into each new release after the build. Edit it through the active `backend/.env` or the legacy path. Edit file contents in place if the editor can replace a symlink with a file. The CA stays at `/home/ubuntu/.local/supabase-root-ca.crt`, and PM2 receives `NODE_EXTRA_CA_CERTS` on restart. Nginx continues serving HTTPS and forwarding to port 4000. Production migrations remain a separate operation.

## GitHub and AWS setup

Set these repository variables in **Settings → Secrets and variables → Actions → Variables**.

| Variable | Value |
| --- | --- |
| `BACKEND_AWS_REGION` | `ap-northeast-2` |
| `BACKEND_EC2_INSTANCE_ID` | `i-0b924a21242118d68` |
| `BACKEND_AWS_DEPLOY_ROLE_ARN` | `arn:aws:iam::886993844306:role/academy-backend-github-deploy-role` |

- Confirm the role trusts GitHub OIDC with the audience `sts.amazonaws.com` and the exact subject `repo:Himanshu10071/academy-website:ref:refs/heads/main`. Keep `main` protected and require review of changes to the workflow and deployment script. The deploy job uses a branch-based OIDC subject. Adding a GitHub environment to the job would change that subject and require a matching trust policy.
- Confirm the role allows `ssm:SendCommand` against the AWS-owned `AWS-RunShellScript` document and this EC2 instance, and `ssm:GetCommandInvocation` for polling. `AWS-RunShellScript` runs the wrapper with elevated privileges on the instance. The wrapper drops to `ubuntu` before fetching or executing repository code.
- Confirm the instance is online in Systems Manager, with its instance profile and SSM Agent. Keep inbound SSH and port 4000 closed. Production database and Razorpay credentials stay on EC2.

## S3 credentials on EC2

Keep `AWS_REGION` and `S3_BUCKET` in the backend `.env`. Add the existing scoped S3 permissions to the role attached to the EC2 instance profile and keep its SSM permissions. The GitHub deployment role only handles deployment. The SDK gets temporary S3 credentials from EC2 instance metadata. [AWS SDK credential chain](https://docs.aws.amazon.com/sdk-for-javascript/v3/developer-guide/setting-credentials-node.html)

After the new backend is deployed, remove `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, and any `AWS_SESSION_TOKEN` from the EC2 backend `.env` and from any saved PM2 or systemd environment that supplies them. Check that the runtime has no AWS profile overriding the instance profile and that IMDSv2 is reachable. Restart PM2, verify an admin upload and playback against an authorized course using a test object, and save the verified PM2 configuration. The database health endpoint alone cannot verify S3. Local developers can keep their existing environment credentials. CI uses test credentials and loopback fixtures.

An older release that requires static AWS credentials needs them restored before rollback. Keep that in mind while you verify the role-backed release and before retiring the old keys.
- If branch protection requires the `Backend checks` status on *all* pull requests, account for GitHub leaving path-filtered checks pending when a workflow is skipped. This workflow runs on backend-relevant changes.

## First deployment

1. Before merging or pushing the workflow to `main`, use Session Manager to check that the existing backend is healthy. The first eligible push can deploy immediately.
2. As `ubuntu`, confirm that `/home/ubuntu/academy-website` is the original Git checkout with the correct `origin` and that it can fetch `main` in a noninteractive shell. For a private repo, retain the checkout's existing read-only authentication. The deploy job does not transfer GitHub credentials to EC2.
3. Check that `git`, `curl`, `tar`, `flock`, `timeout`, and `jq` are installed. Install `jq` with `sudo apt-get install jq` if needed. Confirm `nvm use 22` selects Node.js 22.13.0 or newer in the 22.x line with PM2 installed, `systemctl is-active pm2-ubuntu` reports `active`, and `academy-backend` is the single PM2 entry with working directory `/home/ubuntu/academy-website/backend`. Keep the Node.js version referenced by the PM2 service and application installed.
4. Verify the existing `backend/.env` is a regular file readable by `ubuntu` with mode `600`. Verify that the Supabase CA is readable at the documented path. Both `curl -fsS http://127.0.0.1:4000/api/v1/health` and `curl -fsS https://academy-backend-api.duckdns.org/api/v1/health` must work from EC2 and return `{"status":"ok","database":"reachable"}`. Confirm there is room on the same filesystem for the original checkout, the new release, and future builds.
5. After review, merge or push the pipeline to `main`. Watch the Actions run and confirm it reports the expected SHA, a successful SSM result, and both health checks. The backend may briefly be unavailable during PM2 restart.

## Manual deployment

Use **Actions → Backend CI/CD → Run workflow** for manual CI. For a manual production deployment, confirm the full commit SHA has already passed CI on `main`, then open a Session Manager shell and run the following as `ubuntu`. This uses the same deployment lock and health gates as Actions.

```bash
sudo -iu ubuntu
set -euo pipefail
cd /home/ubuntu
sha=REPLACE_WITH_FULL_CI_VALIDATED_COMMIT_SHA
[[ "$sha" =~ ^[0-9a-f]{40}$ ]]
source_repo=/home/ubuntu/.academy-backend/legacy
[[ -d "$source_repo/.git" ]] || source_repo=/home/ubuntu/academy-website
GIT_TERMINAL_PROMPT=0 git -C "$source_repo" fetch origin \
  +refs/heads/main:refs/remotes/origin/main
git -C "$source_repo" merge-base --is-ancestor "$sha" refs/remotes/origin/main
deploy_script=$(mktemp)
trap 'rm -f -- "$deploy_script"' EXIT
git -C "$source_repo" show "$sha:scripts/deploy-backend.sh" > "$deploy_script"
bash "$deploy_script" "$sha"
```

## Rollback

An install or build failure leaves the existing service running. After a failed cutover, the script restores the last successful release, restarts PM2, and checks local and public database health again. Actions reports the attempted deployment as failed even when rollback succeeds. The state file `/home/ubuntu/.academy-backend/last-successful` records the active and previous releases. The next deployment or rollback reconciles the link with that record if an earlier run was interrupted before saving it.

To restore the previous known-good release after a successful deployment, first make sure no deploy is pending, then run as `ubuntu` via Session Manager:

```bash
cd /home/ubuntu
bash /home/ubuntu/academy-website/scripts/deploy-backend.sh --rollback
```

This verifies health and saves PM2 before recording the rollback. If the active release link is unavailable or points to the original checkout, extract the script from a known, CI-validated `main` commit using the manual deployment procedure and pass `--rollback` instead of `"$sha"`. Application data remains in Supabase and S3. Coordinate any separately applied schema migration with the version you are restoring.

## Troubleshooting

| Symptom | Checks |
| --- | --- |
| OIDC or SSM access denied | Verify the repository variables, exact OIDC subject and audience, and IAM policy for the SSM document, instance, and invocation lookup. |
| SSM command delayed, cancelled, or timed out | Look up the command ID in Systems Manager Run Command and check its terminal status before retrying. GitHub cancellation can leave an SSM command running until it finishes or times out. |
| Fetch or commit verification failed | Check the source clone's origin and unattended access to GitHub. Verify `main` still contains the requested SHA. |
| Install or build failed | Inspect the private log path printed in Actions from a Session Manager shell. Check disk space, Node version, npm registry access, and the root lockfile. Keep build logs and application logs on EC2 unless redacted. |
| PM2 or health failure | Check `systemctl status pm2-ubuntu` and `pm2 status` as `ubuntu`. Inspect application logs on EC2. If loopback health fails, check the environment file, Supabase CA, and outbound database access. If only HTTPS fails, check Nginx, the certificate, DNS, and whether EC2 can reach its public endpoint. |
| `SELF_SIGNED_CERT_IN_CHAIN` | Check that the CA is readable and PM2 uses `NODE_EXTRA_CA_CERTS` at process start. If the database URL also specifies `sslrootcert`, verify that it uses a readable absolute path. |
| Low disk space | Retain the legacy checkout and the two directories recorded in `last-successful`. During a quiet deployment window, remove only unreferenced release directories and old restricted logs after checking the active symlink. |
