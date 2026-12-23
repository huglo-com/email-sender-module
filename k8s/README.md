# Kubernetes

Manifests live under `k8s/` (kustomize overlays for `staging` and `production`). Edit non-secret settings in each overlay’s `config.yaml`. Secrets are generated from local env files into `env.sealed.yaml` (Sealed Secrets).

**Hosts:** staging `https://email-sender-staging.foaf.sk`, production `https://email-sender.foaf.sk`.

1. Create local secret env files from the template:

   ```bash
   npm run k8s:example
   ```

2. Fill in `.env.staging.secrets` and `.env.production.secrets` (see `.env.k8s.secrets.example`).

3. Regenerate sealed secrets and commit:

   ```bash
   npm run k8s:seal
   ```

   Requires `kubeseal` on PATH; uses `k8s/sealed-secrets-public.pem`.

`MODULE_PRIVATE_KEY` is the PEM contents in the sealed env secret. Do not mount a key file and do not set `MODULE_PRIVATE_KEY_PATH`.

**Manual deploy** from a machine that is logged in to GHCR and has `kubectl` pointed at the cluster. The image tag is the short git SHA. `kubectl apply` resets the deployment image to `:latest` (that tag is not pushed), so the script sets the built tag afterwards:

```bash
bash scripts/k8s-deploy.sh staging
bash scripts/k8s-deploy.sh production
```
