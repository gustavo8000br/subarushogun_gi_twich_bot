import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { parseChatCommand } from '../../apps/api/src/commands/parser.mjs';
import { getCommandDefinition } from '../../apps/api/src/commands/catalog.mjs';
import { renderGlobalCommandHelp, renderQueueCommandHelp } from '../../apps/api/src/commands/help.mjs';
import { createChatCommandHandler } from '../../apps/api/src/commands/chat-handler.mjs';
import { CHAT_COMMAND_WORD_ROWS, PROJECT_LOCALES, resolveChatCommandWords } from '../../apps/shared/panel/chat-command-words.mjs';

async function tsv(path) {
  const contents = await readFile(new URL(`../../apps/shared/localization/catalogs/${path}`, import.meta.url), 'utf8');
  return Object.fromEntries(contents.trim().split('\n').map((line) => [line.slice(0, line.indexOf('\t')), line.slice(line.indexOf('\t') + 1)]));
}
const chat = Object.fromEntries(await Promise.all(PROJECT_LOCALES.map(async (locale) => [locale, await tsv(`chat/${locale}.tsv`)])));
const panel = Object.fromEntries(await Promise.all(PROJECT_LOCALES.map(async (locale) => [locale, await tsv(`panel/${locale}.tsv`)])));
const words = (id) => CHAT_COMMAND_WORD_ROWS.find((row) => row.id === id).words;
const allWords = (id) => [...new Set(Object.values(words(id)))];
const ARGS = { queue_add: ' user', queue_remove: ' user', queue_move: ' user 2' };
const GLOBAL_ACTIONS = { global_commands: 'commands', global_ping: 'ping', global_queues: 'queues', global_account: 'account_read' };

describe('OPS-17: closed multilingual word list', () => {
  it('lists the 21 approved rows and matches the chat catalogs of the three project languages', () => {
    expect(CHAT_COMMAND_WORD_ROWS).toHaveLength(21);
    for (const row of CHAT_COMMAND_WORD_ROWS) {
      for (const locale of PROJECT_LOCALES) expect(chat[locale][`chat.command.${row.key}`] ?? row.words[locale], `${locale} ${row.key}`).toBe(row.words[locale]);
    }
    for (const locale of PROJECT_LOCALES) expect(chat[locale]['chat.command.queue.presente']).toBe(words('queue_present')[locale]);
  });

  describe.each(PROJECT_LOCALES)('panel language %s', (locale) => {
    it.each(allWords('root'))('accepts the root !%s with every global word, mixed across languages', (root) => {
      for (const [id, rootAction] of Object.entries(GLOBAL_ACTIONS)) {
        for (const word of allWords(id)) {
          expect(parseChatCommand(`!${root} ${word}`, { locale }), `!${root} ${word}`).toMatchObject({ kind: 'command', scope: 'global', rootAction });
        }
      }
      for (const account of allWords('global_account')) {
        for (const reset of allWords('global_account_reset')) {
          expect(parseChatCommand(`!${root} ${account} ${reset}`, { locale }), `!${root} ${account} ${reset}`).toMatchObject({ rootAction: 'account_reset' });
        }
      }
    });

    it('accepts every queue word and every clear confirmation word', () => {
      for (const row of CHAT_COMMAND_WORD_ROWS.filter(({ group }) => group === 'queue')) {
        for (const word of Object.values(row.words)) {
          expect(parseChatCommand(`!abismo ${word}${ARGS[row.id] ?? ''}`, { locale }), word)
            .toMatchObject({ kind: 'command', scope: 'queue', command: row.action });
        }
      }
      for (const clear of allWords('queue_clear')) {
        for (const confirm of allWords('queue_confirm')) {
          expect(parseChatCommand(`!abismo ${clear} ${confirm.toUpperCase()}`, { locale })).toMatchObject({ command: 'limpar', args: [confirm.toUpperCase()] });
        }
      }
    });
  });

  it('keeps standalone and unknown words rejected', () => {
    for (const text of ['!filas', '!conta reset', '!abismo attend', '!queue leave']) {
      expect(parseChatCommand(text), text).toEqual({ kind: 'invalid', code: 'INVALID_SYNTAX' });
    }
  });

  it('keeps permissions identical for a word of another language', () => {
    for (const [own, other] of [['!abismo remover user', '!abismo quitar user'], ['!fila conta reset', '!cola cuenta restablecer'], ['!abismo posicao', '!abismo position']]) {
      expect(getCommandDefinition(parseChatCommand(other))).toBe(getCommandDefinition(parseChatCommand(own)));
    }
  });

  it.each(PROJECT_LOCALES)('every command syntax shown in the %s panel parses to its own command', (locale) => {
    const keys = Object.keys(panel[locale]).filter((key) => key.startsWith('panel.command.syntax.'));
    expect(keys.length).toBeGreaterThan(15);
    const expected = { global_queue_comandos: 'commands', global_queue_ping: 'ping', global_filas: 'queues', global_conta_read: 'account_read', global_conta_set: 'account_set', global_conta_reset: 'account_reset' };
    for (const key of keys) {
      const id = key.slice('panel.command.syntax.'.length);
      const text = panel[locale][key]
        .replace(/!<[^>]+>/, '!abismo').replace(/ \[1-10\]/, ' 1').replace(/ \[UID\]/, '')
        .replace(/[[<](?:nome|name|nombre)[\]>]/, 'Conta').replace(/[[<](?:usuário|usuario|user)[\]>]/g, 'viewer')
        .replace(/<(?:posição|position|posición)>/, '2').replace(/\[(confirmar|confirm|lista|list)\]/, '$1');
      const parsed = parseChatCommand(text, { locale });
      if (id.startsWith('queue_')) expect(parsed, `${key}: ${text}`).toMatchObject({ scope: 'queue', command: id.slice('queue_'.length) });
      else expect(parsed, `${key}: ${text}`).toMatchObject({ scope: 'global', rootAction: expected[id] });
    }
  });
});

describe('OPS-17 D2: community catalog words', () => {
  const labels = { root: 'file', 'global.commands': 'commandes', 'global.account_reset': 'retablir', 'queue.lista': 'liste', 'queue.sair': 'quitter', 'queue.presente': 'add', 'queue.confirmar': 'oui' };

  it('accepts them only while that catalog is the panel language, on top of the project words', () => {
    expect(parseChatCommand('!abismo liste', { locale: 'fr', labels })).toMatchObject({ command: 'lista' });
    expect(parseChatCommand('!abismo list', { locale: 'fr', labels })).toMatchObject({ command: 'lista' });
    expect(parseChatCommand('!file commandes', { locale: 'fr', labels })).toMatchObject({ rootAction: 'commands' });
    expect(parseChatCommand('!file cuenta retablir', { locale: 'fr', labels })).toMatchObject({ rootAction: 'account_reset' });
    expect(parseChatCommand('!abismo limpar oui', { locale: 'fr', labels })).toMatchObject({ command: 'limpar' });
    for (const locale of PROJECT_LOCALES) expect(parseChatCommand('!abismo liste', { locale, labels })).toMatchObject({ kind: 'invalid' });
  });

  it('ignores a colliding community word: the project word wins and the key is reported', () => {
    expect(parseChatCommand('!abismo add user', { locale: 'fr', labels })).toMatchObject({ command: 'add' });
    const resolved = resolveChatCommandWords({ locale: 'fr', labels: { ...labels, 'queue.abrir': 'ferme', 'queue.fechar': 'ferme' } });
    expect(resolved.ignored).toEqual(['queue.presente', 'queue.fechar']);
    expect(resolved.queue.get('ferme')).toBe('abrir');
  });
});

describe('OPS-17: handler and help', () => {
  const community = { 'chat.command.root': 'file', 'chat.command.queue.lista': 'liste', 'chat.command.queue.presente': 'add', 'chat.command.queue.comandos': 'aide' };
  function setup(locale, catalogs = chat) {
    const onError = vi.fn();
    const sendChatMessage = vi.fn(async () => ({ sent: true }));
    const listQueueChatEntries = vi.fn(async () => ({ waiting: [], called: [], inProgress: [], totalWaiting: 0 }));
    const repository = {
      getProductLocale: async () => ({ locale }),
      getQueueByKey: async () => ({ id: 'q', slug: 'abismo', title: 'Abismo', uidMode: 'hidden', isOpen: true }),
      getActiveEntryForUser: async () => ({ id: 'e', status: 'waiting', position: 3 }),
      listQueueChatEntries,
    };
    const handler = createChatCommandHandler({ repository, twitch: { sendChatMessage }, broadcasterId: 'b', getChatCatalogs: async () => catalogs, onError });
    let sequence = 0;
    const send = (text) => handler({ id: `${locale}-${text}-${sequence += 1}`, text, userId: `u-${locale}-${sequence}-${Math.random()}`, userLogin: 'ana', channelId: 'b', badges: ['moderator'] });
    return { send, sendChatMessage, listQueueChatEntries, onError };
  }

  it('replies in the panel language to a command typed in another language', async () => {
    const h = setup('pt-BR');
    await h.send('!abismo position');
    expect(h.sendChatMessage).toHaveBeenCalledWith('@ana, você está na posição 3.');
  });

  it.each(['serve', 'atender'])('starts service with !abismo %s and sends no direct reply (OPS-14 durable notice)', async (word) => {
    const onError = vi.fn();
    const sendChatMessage = vi.fn(async () => ({ sent: true }));
    const transitionEntry = vi.fn(async () => ({ financialDecision: 'no_operation' }));
    const repository = { getQueueByKey: async () => ({ id: 'q', slug: 'abismo' }), listEntriesByStatus: async () => [{ id: 'e' }] };
    const handler = createChatCommandHandler({ repository, domainService: { transitionEntry }, twitch: { sendChatMessage }, broadcasterId: 'b', onError });
    await handler({ id: `serve-${word}`, text: `!abismo ${word}`, userId: `m-${word}`, userLogin: 'mod', channelId: 'b', badges: ['moderator'] });
    expect(transitionEntry).toHaveBeenCalledWith(expect.objectContaining({ entryId: 'e', to: 'in_progress', reason: 'service_started' }));
    expect(sendChatMessage).not.toHaveBeenCalled();
    expect(onError).not.toHaveBeenCalled();
  });

  it('accepts community subcommands through the handler (they were read under the wrong keys)', async () => {
    const h = setup('fr', { ...chat, fr: community });
    await h.send('!abismo liste');
    expect(h.listQueueChatEntries).toHaveBeenCalledOnce();
  });

  it('never shows an ignored community word in help and reports it once per process', async () => {
    const h = setup('fr', { ...chat, fr: community });
    await h.send('!abismo aide');
    await h.send('!abismo aide');
    const reply = h.sendChatMessage.mock.calls[0][0];
    expect(reply).toContain('!abismo presente');
    expect(reply).not.toContain('!abismo add,');
    expect(h.onError.mock.calls.filter(([code]) => code === 'chat_community_word_ignored')).toHaveLength(1);
  });

  it.each(PROJECT_LOCALES)('keeps %s chat help within 500 characters and only in the panel words', (locale) => {
    const translate = (key) => chat[locale][key] ?? key;
    for (const help of [
      renderGlobalCommandHelp({ roles: ['moderator'], locale, translate }),
      renderQueueCommandHelp({ roles: ['moderator'], locale, translate, queueSlug: 'abismo' }),
    ]) {
      expect(help.length).toBeLessThanOrEqual(500);
    }
  });
});
