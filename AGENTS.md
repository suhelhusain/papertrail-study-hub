<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Uploaded files

- PDFs live in the private `study-files` storage bucket under `cycle/subject/section/filename`, listed in the `study_files` table; the browser never writes to either directly. Uploads use a one-time signed ticket from a server function, downloads a short-lived signed link. Why: no storage policies to maintain, and access can be tightened in one place.
- Every server function that writes files checks the admin passcode (`UPLOAD_PASSCODE` secret) itself via `requirePasscode`; the passcode screen on `/upload` is only a convenience. Why: server functions are callable directly, so the page alone protects nothing.
- Keep the public study-files policy and `isPublicStudyFile` aligned with supported subject/cycle pairs and categories; download lookups use the public client before signing storage links. Why: privileged link creation must not bypass catalog visibility.
