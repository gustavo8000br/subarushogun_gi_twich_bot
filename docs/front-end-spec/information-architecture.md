# Information architecture
[Português brasileiro](../pt-BR/front-end-spec/information-architecture.md)


1. **Setup and reconnection:** exact callback URL, Twitch developer-console guidance, Client ID/Secret replacement, validation state, connect/reconnect action, channel identity and eligibility.
2. **Overview:** local product/API/state versions, database/bot/chat/EventSub state, last reconciliation, reward-count warning, active financial issues.
3. **Queues:** open/closed/archived/deletion-pending state; queue settings; create/edit/open/close/delete with explicit confirmation; `unarchive` only for queues that are already archived (legacy) and local-only deletion (`archive-local`) when the Twitch sync is uncertain or failed. The reversible archive of a healthy queue no longer exists (FR-10, FT-41).
4. **Queue detail:** waiting order, called entries, in-progress service, terminal history; manual add, call, start, complete, remove, move, postpone a called entry, restore from the Absent group, and safe call retry.
5. **Points and recovery:** pending, confirmed, conflict, or unknown operations with retry/reconcile actions that cannot change the recorded intent.
6. **Commands:** chat command catalog and policies.
7. **Widgets:** create, style, and preview overlay widgets; generate, regenerate, and revoke their one-time OBS links.
8. **Settings:** product language (which also sets the chat language) and local preferences, such as the current/default account text labels and reset behavior, and the channel-wide own refund list (stored only; no queue uses it yet). The language picker sits in the top bar. Anything new in Settings needs its own story.
