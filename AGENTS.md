<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep navigation eligibility in `src/lib/stepGating.tsx` shared by route guards and the progress header, so both enforce the same prerequisites.
- Preserve empty-map compatibility in archival and downstream data handling; enforce entry prerequisites through the shared step-gating logic so header navigation cannot bypass them.
- Use opt-in display label fitting in the shared SelfGraph for participant value maps; preserve original labels in stored research data and other graph views.
- Keep Step 1 map selection and label wrapping opt-in through SelfGraph's voiceMap prop and local UI state, so research data and other graph views remain unchanged.
- Keep participant drafts, final submissions, and researcher materials behind code/password-verified database functions, and never place resume codes in research payloads; static GitHub Pages has no server boundary and direct table reads stay disabled.
- Keep the sociodemographic answers in the standalone `sociodemographic_data` object of the session payload and send non-legacy draft steps through `cloudStepFor`/`resumeStep` in `src/lib/draft.ts`, because the draft database function only accepts the original step paths and must not be migrated.
- Gate cloud draft sync and step unlocking on the store's confirmed `draftParticipantId` (set only by the Info Sessione confirm or a cloud resume, never stored in payloads), because the database has no draft rename/delete for participants and every distinct ID saved becomes its own draft row.
