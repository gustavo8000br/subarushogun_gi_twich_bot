import { CHAT_COMMANDS } from './catalog.mjs';
import { normalizeCommandWord, resolveChatCommandWords } from '../../../shared/panel/chat-command-words.mjs';

/** @typedef {{kind: 'invalid', code: string}|{kind: 'command', scope: string, queueKey: string|null, command: string, args: string[], rootAction?: string}} ParsedCommand */

const queueCommands = new Set(CHAT_COMMANDS.filter(({ scope }) => scope === 'queue').map(({ command }) => command));
const queueKeyPattern = /^[a-z0-9-]{2,24}$/;

function isValidArity(command, args, confirmWords) {
  const count = args.length;
  switch (command) {
    case 'add': return count === 1 || count === 2;
    case 'remover': return count === 1;
    case 'proximo': return count <= 1;
    case 'atender':
    case 'concluir': return count <= 1;
    case 'mover': return count === 2;
    case 'limpar': return count === 0 || (count === 1 && confirmWords.has(normalizeCommandWord(args[0])));
    default: return count === 0;
  }
}

/** @param {unknown} input @param {{locale?:string,labels?:Record<string,string>}} [options] @returns {ParsedCommand} */
export function parseChatCommand(input, { locale = 'pt-BR', labels = {} } = {}) {
  if (typeof input !== 'string' || input.length > 2_000) return { kind: 'invalid', code: 'INVALID_SYNTAX' };
  const tokens = input.trim().split(/\s+/u);
  if (!tokens[0]?.startsWith('!')) return { kind: 'invalid', code: 'INVALID_SYNTAX' };

  const first = tokens[0].slice(1).toLocaleLowerCase('pt-BR');
  const words = resolveChatCommandWords({ locale, labels });
  if (words.root.has(first)) {
    const args = tokens.slice(1);
    const action = args.length > 0 ? words.global.get(normalizeCommandWord(args[0])) : undefined;
    if (!action) return { kind: 'invalid', code: 'INVALID_SYNTAX' };
    const actionArgs = tokens.slice(2);
    if (action !== 'account' && actionArgs.length) return { kind: 'invalid', code: 'INVALID_SYNTAX' };
    if (action === 'account' && actionArgs.length === 1 && words.reset.has(normalizeCommandWord(actionArgs[0]))) {
      return { kind: 'command', scope: 'global', queueKey: null, command: 'queue', args: actionArgs, rootAction: 'account_reset' };
    }
    const rootAction = action === 'account' ? actionArgs.length ? 'account_set' : 'account_read' : action;
    return { kind: 'command', scope: 'global', queueKey: null, command: 'queue', args: actionArgs, rootAction };
  }
  if (['filas', 'conta'].includes(first) || !queueKeyPattern.test(first)) return { kind: 'invalid', code: 'INVALID_SYNTAX' };

  const rawSubcommand = tokens[1];
  const command = rawSubcommand ? words.queue.get(normalizeCommandWord(rawSubcommand)) : 'lista';
  if (!command || !queueCommands.has(command)) return { kind: 'invalid', code: 'INVALID_SYNTAX' };
  const args = tokens.slice(rawSubcommand ? 2 : 1);
  if (!isValidArity(command, args, words.confirm)) return { kind: 'invalid', code: 'INVALID_SYNTAX' };

  return { kind: 'command', scope: 'queue', queueKey: first, command, args };
}
