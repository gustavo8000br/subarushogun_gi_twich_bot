'use client';

import {
  getDefaultQueueCallMessage, getQueuePresenceCommand, isLegacyQueueCallMessage,
} from '../../../shared/panel/queue-call-message.mjs';

const TOKENS = Object.freeze(['user', 'queue', 'position', 'uid', 'account']);
const TOKEN_VALUES = Object.freeze(Object.fromEntries(TOKENS.map((token) => [token, `{${token}}`])));

/** Ids of the guidance blocks, in the order the textarea description reads them (UX U-4). */
export function callMessageGuidanceIds(idPrefix, value) {
  return [
    isLegacyQueueCallMessage(value) ? `${idPrefix}-note` : null,
    isLegacyQueueCallMessage(value) ? `${idPrefix}-effective` : null,
    `${idPrefix}-tokens`,
    `${idPrefix}-command`,
  ].filter(Boolean);
}

/** OPS-14 (AC 6): guidance below the call-message textarea, outside its label. */
export default function CallMessageGuidance({ t, idPrefix, value, slug, noteKey }) {
  return (
    <>
      {isLegacyQueueCallMessage(value) ? <>
        <p className="form-hint" id={`${idPrefix}-note`}>{t(noteKey)}</p>
        <div className="call-message-preview" id={`${idPrefix}-effective`}>
          <strong>{t('panel.queue_settings.call_message_effective_label')}</strong>
          <span>{getDefaultQueueCallMessage(t, slug).replace('{user}', `@${t('panel.form.call_preview_user')}`)}</span>
        </div>
      </> : null}
      <div className="call-message-tokens" role="group" aria-labelledby={`${idPrefix}-accepted`}>
        <p className="form-hint" id={`${idPrefix}-accepted`}>{t('panel.queue_settings.call_placeholders', { values: TOKEN_VALUES })}</p>
        <dl id={`${idPrefix}-tokens`}>
          {TOKENS.map((token) => <div key={token}><dt><code>{`{${token}}`}</code></dt><dd>{t(`panel.queue_settings.call_token.${token}`)}</dd></div>)}
        </dl>
      </div>
      <p className="form-hint" id={`${idPrefix}-command`}>{t('panel.queue_settings.call_message_presence_command', { values: { command: getQueuePresenceCommand(t, slug) } })}</p>
    </>
  );
}
