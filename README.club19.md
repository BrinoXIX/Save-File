# CLUB 19

This deployment uses the existing origin, Supabase auth project and private media bucket. Only the Lounge, Vault, Poster Wall and founder Guest List ship. Older collection code and rows are retained for rollback. Do not run the original founder-room migrations again on this database.

## Access

The founder approves an email in Guest List and sends the invite link separately. Existing members sign in with their approved address. New members register with that address and confirm email. Removing an invite blocks future server access, but cannot recall downloaded copies or content already open in a browser. Age at registration is self-reported.

Every member has a distinct AES-GCM media key. The account-bound wrapper is protected by Supabase Vault. This is server-assisted encryption, so privileged infrastructure operators and anyone using an active session are in the trust boundary. Secure email, devices and administrator accounts accordingly. Sign out on shared devices.

The founder enters the original room passphrase once in the app to rewrap the original key locally. Original files, authenticated context and the prior envelope are preserved. Never send this code to anyone. If unavailable, retain the old encrypted files and envelope. Never replace the key. Backups must include the private bucket, database, secrets and Vault recovery material appropriate to the host.

## Running

Use Node 22.12 or newer and npm ci. Configure VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY for the existing project. Never include privileged keys in the browser. npm run dev starts Vite. npm run build produces dist. Run node --test tests/club19.test.mjs tests/room.test.mjs tests/videoPreview.test.mjs to check access, rewrapping and media handling.

The 1 GB per-file limit uses encrypted 5 MB chunks. Actual capacity depends on available storage, network, browser and device resources. Unencrypted copies saved with Download remain on the device.
