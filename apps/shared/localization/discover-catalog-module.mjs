import { readdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseCatalogBytes } from './parse-catalog-bytes.mjs';
import { catalogKeyShape, validateCatalogSet } from './validate-catalog-set.mjs';

const DEFAULT_REQUIRED_LOCALES = Object.freeze(['pt-BR', 'en', 'es']);
const MODULE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const MODULE_PLACEHOLDERS = Object.freeze({
  chat: Object.freeze({
    'chat.account.current': Object.freeze(['label']),
    'chat.ping.response': Object.freeze(['version', 'latency']),
    'chat.ping.error': Object.freeze(['version', 'code']),
    'chat.queue.position': Object.freeze(['user', 'position']),
    'chat.queue.viewer_called': Object.freeze(['user']),
    'chat.queue.presence_confirmed': Object.freeze(['user']),
    'chat.queue.viewer_in_progress': Object.freeze(['user']),
    'chat.queue.more': Object.freeze(['count']),
    'chat.queue.called_many': Object.freeze(['count']),
    'chat.queue.added': Object.freeze(['user']),
    'chat.queue.clear_confirm': Object.freeze(['queue', 'clear_command', 'confirm_command', 'count', 'refunds']),
    'chat.queue.clear_done': Object.freeze(['count', 'refunds']),
    // OPS-31 P2 chat notices (placeholders mirror apps/api/src/domain/chat-notice-composer.mjs).
    'chat.notice.joined': Object.freeze(['user', 'queue', 'position']),
    'chat.notice.joined_many': Object.freeze(['count', 'queue']),
    'chat.notice.refused.queue_closed': Object.freeze(['user', 'queue']),
    'chat.notice.refused.duplicate_entry': Object.freeze(['user', 'queue']),
    'chat.notice.refused.unavailable': Object.freeze(['user', 'queue']),
    'chat.notice.refused.invalid_uid': Object.freeze(['user', 'queue']),
    'chat.notice.queue_closed': Object.freeze(['queue']),
    'chat.notice.queue_reopened': Object.freeze(['queue']),
    'chat.notice.service_started': Object.freeze(['user', 'queue']),
    'chat.notice.service_ended': Object.freeze(['user', 'queue']),
    'chat.notice.cleared': Object.freeze(['queue', 'count']),
    // OPS-31 P3 (AC 6, 7): absent, skipped, restored and reordered notices.
    'chat.notice.no_show': Object.freeze(['user', 'queue']),
    'chat.notice.skipped': Object.freeze(['user', 'queue', 'position']),
    'chat.notice.restored': Object.freeze(['user', 'queue', 'position']),
    'chat.notice.reordered': Object.freeze(['queue']),
    'chat.notice.reordered_list': Object.freeze(['queue', 'names']),
  }),
  // OPS-31 P4: the widget "next" text has one {name} slot, filled by apps/shared/panel/overlay-renderer.mjs.
  overlay: Object.freeze({
    'overlay.widget.next': Object.freeze(['name']),
  }),
  setup: Object.freeze({
    'setup.callback.success_message': Object.freeze(['channel']),
    'setup.callback.return_message': Object.freeze(['seconds']),
  }),
  lifecycle: Object.freeze({
    'lifecycle.uninstall.confirm_prompt': Object.freeze(['word']),
  }),
  panel: Object.freeze({
    'panel.overview.last_updated': Object.freeze(['time']),
    'panel.overview.needs_review': Object.freeze(['count']),
    'panel.health.ping_ms': Object.freeze(['ms']),
    'panel.command.audience.everyone_includes': Object.freeze(['roles']),
    'panel.command.audience.proposed': Object.freeze(['roles']),
    'panel.commands.revision': Object.freeze(['version']),
    'panel.commands.words.examples': Object.freeze(['mixed', 'queue']),
    'panel.queue_settings.call_placeholders': Object.freeze(['user', 'queue', 'position', 'uid', 'account']),
    'panel.queue.confirm.delete_local': Object.freeze(['title', 'count']),
    'panel.queue.confirm.delete_converted': Object.freeze(['title', 'count']),
    'panel.queue.confirm.retry_delete_converted': Object.freeze([]),
    'panel.entry.action.call_aria': Object.freeze(['user']),
    'panel.entry.call.expired_announcement': Object.freeze(['user']),
    'panel.entry.action.attend_aria': Object.freeze(['user']),
    'panel.entry.action.complete_aria': Object.freeze(['user']),
    'panel.entry.action.resend_aria': Object.freeze(['user']),
    'panel.entry.action.remove_aria': Object.freeze(['user']),
    'panel.entry.action.postpone_aria': Object.freeze(['user']),
    'panel.queue.entry_action_result.postponed': Object.freeze(['user', 'position']),
    'panel.entry.action.restore_aria': Object.freeze(['user']),
    'panel.queue.entry_action_result.restored': Object.freeze(['user', 'position']),
    'panel.error.entry_restore_intent_recorded': Object.freeze(['user']),
    'panel.error.entry_restore_other_active': Object.freeze(['user']),
    'panel.queue.absent.limited': Object.freeze(['shown', 'total']),
    'panel.queue.absent.count': Object.freeze(['count']),
    'panel.entry.add.refresh_failed': Object.freeze(['user', 'position']),
    'panel.entry.error.already_active': Object.freeze(['user']),
    'panel.entry.error.twitch_user_not_found': Object.freeze(['user']),
    'panel.refund_list.count': Object.freeze(['count', 'max']),
    'panel.refund_list.added_on': Object.freeze(['date']),
    'panel.refund_list.remove_aria': Object.freeze(['label']),
    'panel.refund_list.removed': Object.freeze(['label']),
    'panel.refund_list.clear_confirm': Object.freeze(['count']),
    'panel.refund_list.error.limit': Object.freeze(['max']),
    'panel.queue_settings.call_message_default': Object.freeze(['user', 'command']),
    'panel.queue_settings.call_message_presence_command': Object.freeze(['command']),
    'panel.operation.attempts': Object.freeze(['count']),
    'panel.operation.blocks_deletion': Object.freeze(['title']),
    'panel.operation.conflict.detail': Object.freeze(['intent', 'remote']),
    'panel.operation.confirm.resolve_conflict': Object.freeze(['status']),
    'panel.reconciliation.complete': Object.freeze(['count']),
    'panel.reconciliation.issues': Object.freeze(['count']),
    'panel.queue.confirm.delete': Object.freeze(['title', 'count']),
    'panel.queue.confirm.cancel_delete': Object.freeze(['title']),
    'panel.queue.dialog.title.delete': Object.freeze(['title']),
    'panel.queue.dialog.title.cancel_delete': Object.freeze(['title']),
    'panel.queue.deletion.blocked': Object.freeze(['count']),
    'panel.queue.confirm.archive_local_uncertain_final': Object.freeze(['title']),
    'panel.queue.clear.confirm': Object.freeze(['title', 'count', 'refunds']),
    'panel.queue.clear.changed': Object.freeze(['count']),
    'panel.queue.clear.done': Object.freeze(['count', 'refunds']),
    'panel.widget.card_details': Object.freeze(['queue', 'width', 'height', 'id']),
    'panel.widget.action.named': Object.freeze(['action', 'label', 'id']),
    'panel.widget.confirm.target': Object.freeze(['label', 'id']),
    'panel.widget.identity.with_queue': Object.freeze(['source', 'queue']),
    'panel.widget.height_hint': Object.freeze(['min']),
    'panel.widget.height_below_min': Object.freeze(['min']),
    'panel.widget.recommended_height': Object.freeze(['height']),
    'panel.widget.notice.reference': Object.freeze(['id']),
    'panel.widget.notice.refresh_failed': Object.freeze(['action']),
    'panel.widget.notice.conflict_refreshed': Object.freeze([]),
    'panel.widget.notice.conflict_missing': Object.freeze([]),
    'panel.widget.link.done': Object.freeze([]),
    'panel.widget.link.show': Object.freeze([]),
    'panel.widget.link.hide': Object.freeze([]),
    'panel.widget.link.hidden_label': Object.freeze([]),
    'panel.widget.link.copy_fallback': Object.freeze([]),
    'panel.widget.link.confirm_close.title': Object.freeze([]),
    'panel.widget.link.confirm_close.body': Object.freeze([]),
    'panel.widget.link.confirm_close.back': Object.freeze([]),
    'panel.widget.link.confirm_close.confirm': Object.freeze([]),
    'panel.widget.notice.link_closed_uncopied': Object.freeze([]),
    'panel.entry.call.remaining': Object.freeze(['time']),
    'panel.error.reference': Object.freeze(['id']),
    'panel.error.reference_copy': Object.freeze([]),
    'panel.error.reference_copied': Object.freeze([]),
    'panel.error.reference_copy_failed': Object.freeze([]),
    'panel.error.wrong_host': Object.freeze(['host']),
    'panel.error.wrong_host_action': Object.freeze(['url']),
    'panel.queue.call_next.reference': Object.freeze(['id']),
    'panel.reward.candidate_counts': Object.freeze(['compatible', 'total']),
    'panel.reward.mismatch_summary': Object.freeze(['reasons']),
    'panel.reward.mismatch.title': Object.freeze(['count']),
    'panel.reward.mismatch.cost': Object.freeze(['count']),
    'panel.reward.mismatch.prompt': Object.freeze(['count']),
    'panel.reward.mismatch.uid': Object.freeze(['count']),
    'panel.reward.mismatch.stream_limit': Object.freeze(['count']),
    'panel.reward.mismatch.viewer_limit': Object.freeze(['count']),
    'panel.reward.mismatch.cooldown': Object.freeze(['count']),
    'panel.reward.mismatch.auto_fulfill': Object.freeze(['count']),
    'panel.reward.mismatch.skip_queue': Object.freeze(['count']),
    'panel.reward.mismatch.disabled': Object.freeze(['count']),
    'panel.reward.mismatch.not_paused': Object.freeze(['count']),
  }),
});

function isCanonicalLocale(locale) {
  if (typeof locale !== 'string') return false;
  try {
    return globalThis.Intl.getCanonicalLocales(locale)[0] === locale;
  } catch {
    return false;
  }
}

async function readCatalog(filePath, locale, required) {
  try {
    return parseCatalogBytes(await readFile(filePath));
  } catch {
    if (required) throw new Error(`Required catalog is invalid for locale ${locale}`);
    return null;
  }
}

/**
 * Discover catalog files for one module. New canonical locale filenames are
 * considered automatically; incomplete community catalogs are excluded.
 * @param {string} catalogRoot
 * @param {string} moduleName
 * @param {{requiredLocales?: readonly string[], placeholders?: Record<string, string[]>}} [options]
 * @returns {Promise<{catalogs: Readonly<Record<string, Record<string, string>>>, locales: readonly string[], rejectedLocales: ReadonlyArray<{locale: string, reason: string}>}>}
 */
export async function discoverCatalogModule(catalogRoot, moduleName, options = {}) {
  if (typeof moduleName !== 'string' || !MODULE_PATTERN.test(moduleName)) {
    throw new Error('Invalid catalog module identifier');
  }

  const requiredLocales = options.requiredLocales ?? DEFAULT_REQUIRED_LOCALES;
  const modulePath = resolve(catalogRoot, moduleName);
  let entries;
  try {
    entries = await readdir(modulePath, { withFileTypes: true });
  } catch {
    throw new Error('Catalog module directory is unavailable');
  }

  const localeFiles = new Map();
  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.endsWith('.tsv')) continue;
    const locale = entry.name.slice(0, -4);
    if (isCanonicalLocale(locale)) localeFiles.set(locale, join(modulePath, entry.name));
  }

  const catalogs = Object.create(null);
  for (const locale of requiredLocales) {
    if (!localeFiles.has(locale)) throw new Error(`Required catalog is missing for locale ${locale}`);
    catalogs[locale] = await readCatalog(localeFiles.get(locale), locale, true);
  }
  const placeholders = options.placeholders ?? MODULE_PLACEHOLDERS[moduleName] ?? {};
  validateCatalogSet(catalogs, { locales: requiredLocales, placeholders });

  const rejectedLocales = [];
  for (const locale of [...localeFiles.keys()].filter((item) => !requiredLocales.includes(item)).sort()) {
    const catalog = await readCatalog(localeFiles.get(locale), locale, false);
    if (!catalog) {
      rejectedLocales.push({ locale, reason: 'invalid-catalog' });
      continue;
    }

    try {
      validateCatalogSet({ ...catalogs, [locale]: catalog }, {
        locales: requiredLocales,
        placeholders,
      });
      catalogs[locale] = catalog;
    } catch {
      rejectedLocales.push({ locale, reason: 'invalid-catalog' });
    }
  }

  const orderedLocales = Object.keys(catalogs).sort();
  return Object.freeze({
    catalogs: Object.freeze(catalogs),
    locales: Object.freeze(orderedLocales),
    rejectedLocales: Object.freeze(rejectedLocales),
  });
}

/**
 * Merge complete host-managed locale catalogs into one first-party module.
 * First-party locales always win; community locales must match the exact key
 * and placeholder contract of the shipped module.
 * @param {string} catalogRoot
 * @param {string} communityCatalogRoot
 * @param {string} moduleName
 * @param {{requiredLocales?: readonly string[], placeholders?: Record<string, string[]>}} [options]
 */
export async function discoverCatalogModuleWithCommunity(catalogRoot, communityCatalogRoot, moduleName, options = {}) {
  const firstParty = await discoverCatalogModule(catalogRoot, moduleName, options);
  let communityEntries;
  try {
    communityEntries = await readdir(resolve(communityCatalogRoot, moduleName), { withFileTypes: true });
  } catch {
    return firstParty;
  }

  const requiredLocales = options.requiredLocales ?? DEFAULT_REQUIRED_LOCALES;
  const baseLocale = requiredLocales.includes('pt-BR') ? 'pt-BR' : requiredLocales[0];
  const firstPartyShape = catalogKeyShape(firstParty.catalogs[baseLocale]);
  const placeholders = options.placeholders ?? MODULE_PLACEHOLDERS[moduleName] ?? {};
  const catalogs = { ...firstParty.catalogs };
  const rejectedLocales = [...firstParty.rejectedLocales];

  for (const entry of communityEntries) {
    if (!entry.isFile() || !entry.name.endsWith('.tsv')) continue;
    const locale = entry.name.slice(0, -4);
    if (!isCanonicalLocale(locale) || Object.hasOwn(catalogs, locale)) continue;
    try {
      const catalog = parseCatalogBytes(await readFile(join(resolve(communityCatalogRoot, moduleName), entry.name)));
      const shape = catalogKeyShape(catalog);
      if (JSON.stringify(shape) !== JSON.stringify(firstPartyShape)) {
        throw new Error('Community catalog keys differ from first-party module');
      }
      validateCatalogSet({ [locale]: catalog }, { locales: [locale], placeholders });
      catalogs[locale] = catalog;
    } catch {
      rejectedLocales.push({ locale, reason: 'invalid-catalog' });
    }
  }

  const orderedLocales = Object.keys(catalogs).sort();
  return Object.freeze({
    catalogs: Object.freeze(catalogs),
    locales: Object.freeze(orderedLocales),
    rejectedLocales: Object.freeze(rejectedLocales),
  });
}
