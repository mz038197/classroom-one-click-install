# Router Lane uses the Authorization Page

Status: accepted. Supersedes ADR 0003 and ADR 0013. See `vans_coding_router` ADR 0100. Amended by `vans_coding_router` ADR 0109 (VC-177): the scope is now `openid student key`.

The Router Lane had an Invite Code field, a Classroom Nickname field, and a secondary Google button with Sign-in Handoff and a paste code. It now has one「連線」button. The button opens the router's Authorization Page as the public OAuth Client `vans-classroom-extension`, with PKCE and the scope `openid classroom`. The redirect URI is `vscode://vans-coding.vans-classroom-install/oauth/callback`. The student types the Invite Code there and picks Nickname Redeem or Google. The extension exchanges the code for the Classroom API Key and a Student ID Token, then runs BYOK Setup as before.

## Decisions

- While the extension waits, the student can cancel. After 10 minutes the wait ends. A denied or cancelled login shows「連線已取消」.
- If the browser does not return to VS Code, the student can paste the browser's URL into the Router Lane. This is safe: the code is single-use, and only this extension holds the PKCE verifier.
- The extension reads the Display Name, Class Label, Class Session, and login method from the Student ID Token once, and stores those fields. It does not store the token itself, and it does not check the token's signature, because it got the token directly from the router over HTTPS. It does not store the refresh token.
- No `cursor://` redirect URI. Cursor stays without automatic BYOK.
- The router registers only the `vscode://` redirect URI, so other builds such as VS Code Insiders use the paste fallback.
- There is no migration of old stored connections. No student has installed a version that stored one.

## Consequences

- The Sign-in Handoff code, the paste-code UI, and the calls to `/extension/sessions/*` are removed.
- The Pegasi Branded Distribution uses `pegasi_router`, which keeps Sign-in Handoff. Pegasi must not merge this change from upstream as it is. It keeps its own Router Lane.
