// OPS-14 (A-1): the localized default call message, composed from the `panel` catalog so the text has a single copy.
import { translateCatalog } from '../../../shared/browser/translate-catalog.mjs';
import { PANEL_PLACEHOLDERS } from '../../../shared/panel/panel-catalog.mjs';
import { LEGACY_QUEUE_CALL_MESSAGE, getDefaultQueueCallMessage } from '../../../shared/panel/queue-call-message.mjs';

const KEYS = Object.freeze(['panel.queue_settings.call_message_default', 'panel.command.syntax.queue_presente']);

/**
 * Default text in the stored product locale with the queue slug. When the locale or the catalog cannot be read, the legacy
 * phrase is returned; the call worker translates it at send time.
 * @param {{repository: any, getPanelCatalogs: () => Promise<Record<string, Record<string, string>>>, slug?: string}} input
 */
export async function composeDefaultCallMessage({ repository, getPanelCatalogs, slug }) {
  try {
    const { locale } = await repository.getProductLocale();
    const catalogs = await getPanelCatalogs();
    if (!slug || !KEYS.every((key) => typeof catalogs?.[locale]?.[key] === 'string')) return LEGACY_QUEUE_CALL_MESSAGE;
    return getDefaultQueueCallMessage((key, options) => translateCatalog(catalogs, locale, key, { ...options, placeholders: PANEL_PLACEHOLDERS }), slug);
  } catch {
    return LEGACY_QUEUE_CALL_MESSAGE;
  }
}
