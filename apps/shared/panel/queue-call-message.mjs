/** OPS-14: the old default text; stored as is and replaced by the localized default at send time. */
export const LEGACY_QUEUE_CALL_MESSAGE = '{user}, sua vez!';

/** True when the stored text (empty or exactly the old default) is replaced at send time. */
export function isLegacyQueueCallMessage(value) {
  return !value || value === LEGACY_QUEUE_CALL_MESSAGE;
}

/** The presence command of a queue in the panel locale; without a slug the placeholder of the syntax stays. */
export function getQueuePresenceCommand(t, queueSlug = '') {
  const syntax = String(t('panel.command.syntax.queue_presente'));
  return queueSlug ? syntax.replace(/<[^>]+>/, String(queueSlug)) : syntax;
}

/** Build the localized default queue call copy with this queue's presence command. */
export function getDefaultQueueCallMessage(t, queueSlug = '') {
  const command = getQueuePresenceCommand(t, queueSlug);
  const localizedMessage = t('panel.queue_settings.call_message_default', {
    values: { user: '{user}', command },
  });
  return localizedMessage.replace(command, `“${command}”`);
}
