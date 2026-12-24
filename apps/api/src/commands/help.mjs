import { CHAT_COMMANDS, resolveCommandAccess } from './catalog.mjs';
import { chatCommandWord } from '../../../shared/panel/chat-command-words.mjs';

function isAllowed(entry, roles, policies, allowVipManagement) {
  return resolveCommandAccess({
    definition: entry,
    policies,
    roles,
    allowVipManagement,
  }).allowed;
}

const DEFAULT_PANEL_SUFFIX = 'Catálogo completo no painel.';

/** Cuts to the 500 characters of a chat message; the ending says, in the product language, where the rest is. */
function bounded(text, panelSuffix = DEFAULT_PANEL_SUFFIX) {
  if (text.length <= 500) return text;
  const suffix = `… ${panelSuffix}`;
  return `${text.slice(0, 500 - suffix.length - 1).trimEnd()} ${suffix}`;
}

const namePlaceholders = Object.freeze({ 'pt-BR': '<nome>', en: '<name>', es: '<nombre>' });

function localizedGlobalSyntax(entry, locale, translate) {
  const t = (key) => typeof translate === 'function' ? translate(`chat.${key}`) : chatCommandWord(key.slice('command.'.length), locale);
  const word = (key) => t(`command.${key}`);
  const root = word('root');
  const name = typeof translate === 'function' ? translate('chat.syntax.name') : namePlaceholders[locale] ?? namePlaceholders['pt-BR'];
  if (entry.key === 'global:queue:comandos') return `!${root} ${word('global.commands')}`;
  if (entry.key === 'global:queue:ping') return `!${root} ${word('global.ping')}`;
  if (entry.key === 'global:filas') return `!${root} ${word('global.queues')}`;
  if (entry.key === 'global:conta:read') return `!${root} ${word('global.account')}`;
  if (entry.key === 'global:conta:set') return `!${root} ${word('global.account')} ${name}`;
  if (entry.key === 'global:conta:reset') return `!${root} ${word('global.account')} ${word('global.account_reset')}`;
  return entry.syntax;
}

function localizedQueueSyntax(entry, queueSlug, translate, locale = 'pt-BR') {
  const t = (key, fallback) => typeof translate === 'function' ? translate(key) : fallback;
  const queueLabel = t('chat.syntax.queue', locale === 'en' ? '<queue>' : locale === 'es' ? '<cola>' : '<fila>');
  const command = entry.key.slice('queue:'.length);
  const verb = t(`chat.command.queue.${command}`, chatCommandWord(`queue.${command}`, locale));
  const user = t('chat.syntax.user', 'usuário');
  const position = t('chat.syntax.position', 'posição');
  const confirm = t('chat.command.queue.confirmar', chatCommandWord('queue.confirmar', locale));
  const suffix = {
    add: ` <${user}> [UID]`, remover: ` <${user}>`, proximo: ' [1-10]', atender: ` [${user}]`,
    concluir: ` [${user}]`, mover: ` <${user}> <${position}>`, limpar: ` [${confirm}]`,
  }[command] ?? '';
  return `!${queueSlug === '<queue>' || queueSlug === '<fila>' || queueSlug === '<cola>' ? queueLabel : queueSlug} ${verb}${suffix}`;
}

/** @param {{roles:string[],locale?:string,policies?:Record<string,string[]>,allowVipManagement?:boolean,translate?:(key:string)=>string}} input */
export function renderGlobalCommandHelp({ roles, locale = 'pt-BR', policies = {}, allowVipManagement = false, translate }) {
  const t = (key, fallback) => typeof translate === 'function' ? translate(key) : fallback;
  if (roles.includes('streamer')) return t('chat.help.streamer', 'Streamer, consulte o catálogo completo e configure os comandos na página “Comandos” do painel local.');
  const allowed = CHAT_COMMANDS.filter((entry) => isAllowed(entry, roles, policies, allowVipManagement));
  const global = allowed.filter(({ scope }) => scope === 'global').map((entry) => localizedGlobalSyntax(entry, locale, translate));
  const queue = allowed.filter(({ scope }) => scope === 'queue').map((entry) => localizedQueueSyntax(entry, '<queue>', translate, locale));
  if (!global.length && !queue.length) return t('chat.help.none', 'Não há comandos disponíveis para seu cargo. Consulte o streamer.');
  const sections = [];
  if (global.length) sections.push(`${t('chat.help.global_heading', 'Gerais')}: ${global.join(', ')}`);
  if (queue.length) sections.push(`${t('chat.help.queue_heading', 'Em cada fila')}: ${queue.join(', ')}`);
  const panelSuffix = t('chat.help.panel_suffix', DEFAULT_PANEL_SUFFIX);
  return bounded(`${sections.join(' · ')} · ${panelSuffix}`, panelSuffix);
}

/** @param {{queueSlug:string,roles:string[],policies?:Record<string,string[]>,allowVipManagement?:boolean,locale?:string,translate?:(key:string)=>string}} input */
export function renderQueueCommandHelp({ queueSlug, roles, policies = {}, allowVipManagement = false, locale = 'pt-BR', translate }) {
  const t = (key, fallback) => typeof translate === 'function' ? translate(key) : fallback;
  if (roles.includes('streamer')) return t('chat.help.streamer', 'Streamer, consulte e configure o catálogo completo na página “Comandos” do painel local.');
  const available = CHAT_COMMANDS
    .filter((entry) => entry.scope === 'queue' && isAllowed(entry, roles, policies, allowVipManagement))
    .map((entry) => localizedQueueSyntax(entry, queueSlug, translate, locale));
  if (!available.length) return t('chat.help.queue_none', 'Não há comandos disponíveis para seu cargo nesta fila.');
  return bounded(`${t('chat.help.queue_for', 'Comandos de')} ${queueSlug}: ${available.join(', ')}.`, t('chat.help.panel_suffix', DEFAULT_PANEL_SUFFIX));
}

// Same shape as the product VERSION validated by `validate:version` (apps/infra/src/version-files.mjs): `v<semver>-<commit7>-<stage>`.
const PRODUCT_VERSION_PATTERN = /^v(.+)-([0-9a-f]{7})-(alpha|beta|rc|stable)$/;

/** Owner format (D-8, AC-D8-4): the commit segment is dropped from chat; an unrecognized value is returned as is and never throws. */
export function formatPingVersion(productVersion) {
  if (typeof productVersion !== 'string' || !productVersion) return 'unknown';
  const match = PRODUCT_VERSION_PATTERN.exec(productVersion);
  return match ? `v${match[1]}-${match[3]}` : productVersion;
}

/** @param {{productVersion:string,ping?:{state?:string,ms?:number,code?:string}|null,translate?:(key:string,values?:Record<string,string>)=>string}} input */
export function renderPingResponse({ productVersion, ping, translate }) {
  const version = formatPingVersion(productVersion);
  const measured = ping?.state === 'ok' && Number.isFinite(ping.ms) && ping.ms >= 0;
  // The code is one of two fixed strings; anything else collapses to the failure code so no raw text reaches the chat.
  const code = ping?.code === 'TWITCH_NOT_CONNECTED' ? 'TWITCH_NOT_CONNECTED' : 'TWITCH_PROBE_FAILED';
  if (typeof translate !== 'function') {
    return bounded(measured ? `Pong 🏓 - ${version} - ${Math.round(ping.ms)}ms.` : `Pong 🏓 - ${version} - sem medição da Twitch (${code}).`);
  }
  return bounded(measured
    ? translate('chat.ping.response', { version, latency: String(Math.round(ping.ms)) })
    : translate('chat.ping.error', { version, code }), translate('chat.help.panel_suffix'));
}
