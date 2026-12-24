// FT-59 (UX plan in docs/stories/FT-59): no pt-BR catalog value uses the English word "reward"; keys are not translated text.
import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

const root = new URL('../../apps/shared/localization/catalogs/', import.meta.url);

async function catalog(module) {
  const text = await readFile(new URL(`${module}/pt-BR.tsv`, root), 'utf8');
  return new Map(text.split('\n').filter(Boolean).map((line) => { const i = line.indexOf('\t'); return [line.slice(0, i), line.slice(i + 1)]; }));
}

describe('FT-59 term rule (pt-BR)', () => {
  it('no value of any pt-BR catalog contains the English word reward', async () => {
    const offenders = [];
    for (const module of await readdir(root)) {
      for (const [key, value] of await catalog(module)) if (/\brewards?\b/i.test(value)) offenders.push(`${module}:${key}`);
    }
    expect(offenders).toEqual([]);
  });

  it('pins the reviewed texts', async () => {
    const panel = await catalog('panel');
    expect(Object.fromEntries(Object.keys(EXPECTED).map((key) => [key, panel.get(key)]))).toEqual(EXPECTED);
  });
});

const EXPECTED = {
  'panel.queue.action_blocked.queue_mode_transition_pending': 'As chamadas e os controles da fila ficam pausados até a Twitch confirmar que a recompensa está pausada. A inclusão manual continua disponível enquanto a alteração não é resolvida.',
  'panel.reward_settings.eyebrow': 'RECOMPENSA PERSONALIZADA DA FILA',
  'panel.queue.confirm.manual_mode_retry': 'Repetir a solicitação segura para pausar esta recompensa da Twitch? A fila continua vinculada à recompensa até a Twitch confirmar a pausa; os registros de resgate e os pedidos de devolução de pontos existentes serão preservados.',
  'panel.queue.mode_transition.failed': 'A Twitch não confirmou a pausa. Revise a conexão e tente novamente; a fila continua vinculada à recompensa até a confirmação.',
  'panel.queue.mode.converted': 'Convertida de uma recompensa da Twitch · a recompensa histórica continua pausada',
  'panel.form.section_reward': 'Recompensa de Pontos do Canal',
  'panel.form.mode_channel_points_hint': 'O público resgata uma recompensa da Twitch para entrar. O bot cria e gerencia essa recompensa.',
  'panel.form.twitch_setup_required': 'A Twitch não está conectada. A fila manual funciona localmente; conecte a Twitch para criar uma recompensa de Pontos do Canal.',
};
