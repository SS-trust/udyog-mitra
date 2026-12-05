# Self-hosted ClamAV scanner deployment

Decision: SST has selected self-hosted ClamAV to avoid per-file or per-scan third-party fees.

## Licence and cost

ClamAV is open-source software under GPLv2 and has no ClamAV licence fee. Its official FreshClam utility downloads and updates the signature databases. Signature updates are part of the normal operating setup.

Free software does not mean zero infrastructure cost. ClamAV needs a Linux host/container with sufficient RAM, CPU, persistent storage for signatures, network access for updates, and an operator to patch and monitor it. Official ClamAV Docker guidance recommends 4 GiB RAM; it notes that 2 GiB may be insufficient and that signature loading can temporarily require more memory. See the official [ClamAV licence and overview](https://docs.clamav.net/) and [Docker deployment guidance](https://docs.clamav.net/manual/Installing/Docker.html).

## Lowest-cost deployment decision

1. First check whether SST already operates an always-on Linux server, VM, NAS or other host with spare capacity and an approved security boundary. Reuse it only if it can reliably provide approximately 4 GiB RAM to the scanner without affecting existing services.
2. If no suitable host exists, a separate VM/container host is required. Do not assume Cloudflare Workers, D1 or R2 provide a place to run the ClamAV daemon. Workers run short-lived isolated JavaScript execution with a 128 MiB memory limit; ClamAV's documented memory requirements exceed that.
3. Do not expose ClamD's unauthenticated TCP socket to the public internet. The official ClamAV scanning documentation explicitly warns that ClamD does not authenticate TCP traffic. Place it on a private network and put a small authenticated HTTPS adapter in front of it.
4. The adapter must accept only the expected internal scan request, enforce file-size/time limits, stream bytes to ClamD, and return a structured result containing `status`, `engine`, and `signature_version`. Only a clean result may release a resume from quarantine.
5. Keep the Cloudflare Worker integration fail-closed. If the scanner is unreachable, times out, returns an invalid result, or signatures are stale, leave the resume quarantined. Never approve manually as a substitute for the automated scan.
6. Do not persist resume contents or sensitive identifiers in scanner logs. Restrict scanner network access to the application integration, update ClamAV and signatures, monitor health, and test with the standard EICAR anti-malware test file in a controlled test environment.

## Integration status

The application currently expects a `RESUME_SCANNER` service binding and checks for a clean structured verdict with engine and signature version. This is only the application-side contract. No ClamAV daemon, adapter, Cloudflare binding, host, or scanner deployment has been provisioned or verified yet. Resume approval remains blocked until the complete scanner path is deployed and tested.

## Required infrastructure confirmation

Before provisioning, confirm whether SST has an existing always-on Linux host with 4 GiB of spare RAM and permission to run a private Docker service. If not, management must approve a small separate host or accept that resume approvals remain disabled until one is available. Do not silently create a paid resource.
