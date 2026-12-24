// OPS-17: the closed list of chat command words, shared by the parser, chat help and the Commands page.
// Pure data and resolution (no I/O); community catalogs can only add words, never change these.

export const PROJECT_LOCALES = Object.freeze(['pt-BR', 'en', 'es']);

/** @param {string} id @param {'root'|'global'|'queue'|'confirm'} group @param {string} key suffix of the `chat.command.*` catalog key @param {string[]} words pt-BR, en, es */
function row(id, group, key, [ptBr, en, es]) {
  return Object.freeze({ id, group, key, action: key.slice(key.indexOf('.') + 1), words: Object.freeze({ 'pt-BR': ptBr, en, es }) });
}

/** In display order. */
export const CHAT_COMMAND_WORD_ROWS = Object.freeze([
  row('root', 'root', 'root', ['fila', 'queue', 'cola']),
  row('global_commands', 'global', 'global.commands', ['comandos', 'commands', 'comandos']),
  row('global_ping', 'global', 'global.ping', ['ping', 'ping', 'ping']),
  row('global_queues', 'global', 'global.queues', ['filas', 'queues', 'colas']),
  row('global_account', 'global', 'global.account', ['conta', 'account', 'cuenta']),
  row('global_account_reset', 'global', 'global.account_reset', ['reset', 'reset', 'restablecer']),
  row('queue_list', 'queue', 'queue.lista', ['lista', 'list', 'lista']),
  row('queue_commands', 'queue', 'queue.comandos', ['comandos', 'commands', 'comandos']),
  row('queue_position', 'queue', 'queue.posicao', ['posicao', 'position', 'posicion']),
  row('queue_leave', 'queue', 'queue.sair', ['sair', 'leave', 'salir']),
  row('queue_present', 'queue', 'queue.presente', ['presente', 'present', 'presente']),
  row('queue_add', 'queue', 'queue.add', ['add', 'add', 'agregar']),
  row('queue_remove', 'queue', 'queue.remover', ['remover', 'remove', 'quitar']),
  row('queue_next', 'queue', 'queue.proximo', ['proximo', 'next', 'siguiente']),
  row('queue_serve', 'queue', 'queue.atender', ['atender', 'serve', 'atender']),
  row('queue_complete', 'queue', 'queue.concluir', ['concluir', 'complete', 'completar']),
  row('queue_move', 'queue', 'queue.mover', ['mover', 'move', 'mover']),
  row('queue_open', 'queue', 'queue.abrir', ['abrir', 'open', 'abrir']),
  row('queue_close', 'queue', 'queue.fechar', ['fechar', 'close', 'cerrar']),
  row('queue_clear', 'queue', 'queue.limpar', ['limpar', 'clear', 'limpiar']),
  row('queue_confirm', 'confirm', 'queue.confirmar', ['confirmar', 'confirm', 'confirmar']),
]);

/** Case and accent insensitive form used for every word after the first one. @param {string} value */
export function normalizeCommandWord(value) {
  return value.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/** @param {string} key @param {string} locale */
export function chatCommandWord(key, locale) {
  const words = CHAT_COMMAND_WORD_ROWS.find((entry) => entry.key === key)?.words;
  return words?.[/** @type {'pt-BR'|'en'|'es'} */ (locale)] ?? words?.['pt-BR'];
}

// The root is compared with accents (it is also how a queue key is told apart); every other level ignores them.
const rootForm = (value) => value.toLocaleLowerCase('pt-BR');

/**
 * The project words of all three languages, plus the community words when the panel language is not a project one.
 * A community word already used by another action of the same level is ignored and reported by its key.
 * @param {{locale?:string,labels?:Record<string,string>}} [options] `labels` is keyed like `chat.command.*` without the prefix.
 */
export function resolveChatCommandWords({ locale = 'pt-BR', labels = {} } = {}) {
  const levels = { root: new Map(), global: new Map(), reset: new Map(), queue: new Map(), confirm: new Map() };
  const levelOf = (entry) => entry.key === 'global.account_reset' ? 'reset' : entry.group;
  for (const entry of CHAT_COMMAND_WORD_ROWS) {
    const level = levelOf(entry);
    const form = level === 'root' ? rootForm : normalizeCommandWord;
    for (const word of Object.values(entry.words)) levels[level].set(form(word), entry.action);
  }
  const ignored = [];
  if (!PROJECT_LOCALES.includes(locale)) {
    for (const entry of CHAT_COMMAND_WORD_ROWS) {
      if (!labels[entry.key]) continue;
      const level = levelOf(entry);
      const word = (level === 'root' ? rootForm : normalizeCommandWord)(String(labels[entry.key]));
      const owner = levels[level].get(word);
      if (owner === undefined) levels[level].set(word, entry.action);
      else if (owner !== entry.action) ignored.push(entry.key);
    }
  }
  return { ...levels, ignored };
}
