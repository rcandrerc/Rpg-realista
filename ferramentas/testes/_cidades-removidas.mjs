// Para os testes da história (desligada e abandonada desde 2026-12-02): as cidades fixas saíram do mapa (André 2026-12-21,
// "acabe com as cidades do jogo todas") e com elas os NPCs que moravam lá. Os dados das missões ficam (nada some), mas as
// missões que falam com um desses NPCs não dá mais para jogar; os testes da história pulam essas e conferem o resto.
import { HISTORIA, MAPA_CLAREIRA } from '../../shared/dados.js';

export const NPCS_DAS_CIDADES = new Set(['v_anselmo', 'v_aurelio', 'v_bras', 'v_brenda', 'v_caetano', 'v_celeste', 'v_coral', 'v_elara', 'v_elara_paco',
  'v_heitor', 'v_hugo', 'v_iara', 'v_kael', 'v_lia', 'v_mural_guilda', 'v_mural_guilda_aurora', 'v_odete', 'v_olavo', 'v_otavio', 'v_rui', 'v_selene',
  'v_teo', 'v_ursula', 'v_valquiria', 'v_zelia']);
// o NPC saiu junto com a cidade dele (não existe mais no mapa)?
export const saiuComACidade = (id) => NPCS_DAS_CIDADES.has(id) && !MAPA_CLAREIRA.npcs.some((n) => n.id === id);
// a missão fala com algum desses NPCs (no pedido ou numa etapa)?
export const missaoDeCidade = (M) => [...JSON.stringify(M).matchAll(/"(?:npc|alvo)":"(?:npc:)?([a-z_0-9]+)"/g)].some((r) => saiuComACidade(r[1]));
// as missões da história que ainda dá para jogar
export const HISTORIA_JOGAVEL = HISTORIA.filter((M) => !missaoDeCidade(M));
