/**
 * LES SONS en mots simples, avec leur côté et leur force, sans aucun nom du jeu.
 * Mode d'emploi : `decrire(sons, boucles)` ; chaque son est { genre, id, t, dx, dy (px depuis le héros), gain }.
 * La force suit à peu près l'oreille du jeu (src/audio/voices.ts, `hear`).
 */
const MOTS = {
  step_stone: 'pas sur la pierre', step_water: 'pas dans l\'eau', step_wood: 'pas sur le bois', step_cloth: 'pas sur du tissu', step_dirt: 'pas sur la terre', step_shadow: 'pas étouffés',
  lantern_light: 'une flamme s\'allume', lantern_put: 'métal et verre posés au sol', lantern_take: 'métal et verre soulevés', lantern_veil: 'étoffe rabattue, une flamme étouffée', lantern_snuff: 'une flamme qu\'on éteint', lantern_raise: 'anse qui grince vers le haut', lantern_lower: 'anse qui redescend', lantern_swing: 'anse qui balance',
  bell: 'une clochette', bell_cracked: 'une cloche fêlée', echo_in: 'un long souffle qui enfle, les autres sons s\'éloignent', echo_out: 'le long souffle retombe, les autres sons reviennent', item_take: 'on ramasse quelque chose', item_put: 'on pose quelque chose', item_rotate: 'petit cran qui tourne', item_flip: 'on retourne quelque chose', item_refuse: 'petit coup sourd', item_drop: 'quelque chose tombe', bag_full: 'petit coup d\'étoffe', bag_open: 'étoffe qu\'on ouvre', bag_close: 'étoffe qu\'on referme',
  journal_open: 'un livre qu\'on ouvre', journal_close: 'un livre qu\'on ferme', journal_page: 'une page', journal_sketch: 'un crayon sur du papier', belief_rise: 'une note qui monte', belief_lock: 'un accord ample et grave', belief_break: 'une cassure sèche', shadow_solid: 'un coup mat, comme du bois qui prend sa place',
  dog_whine: 'un chien gémit', dog_bark: 'un chien aboie', dog_happy: 'un chien jappe', dog_growl: 'un chien grogne', child_laugh: 'un rire d\'enfant', child_cough: 'une toux d\'enfant', child_sob: 'un sanglot d\'enfant', child_call: 'un enfant appelle', child_two: 'une petite voix chante deux notes', knock: 'on frappe sur du bois', knock_loud: 'on cogne fort sur du bois',
  mother_voice: 'une voix de femme, sans mots', mother_sob: 'une femme pleure', mother_scream: 'une femme crie', mother_breath: 'un souffle de femme', mother_hum: 'une femme fredonne', dying_murmur: 'un murmure faible', dying_terror: 'une voix terrifiée', dying_relief: 'un long soupir',
  watcher_step: 'un pas très lourd', watcher_toll: 'un gros coup de cloche', watcher_alert: 'un grondement grave', watcher_slam: 'un énorme choc', capture_ecrase: 'un énorme froissement de métal', crow: 'corbeau', crow_wings: 'battements d\'ailes', splash: 'plouf', drip: 'goutte', wheel: 'roue qui tourne', chain: 'chaîne', gate: 'grille', shutter: 'volet', shutters: 'des volets claquent', shutter_open: 'un volet s\'ouvre', door_open: 'porte qui s\'ouvre', brazier_light: 'feu qui prend', brazier_out: 'feu qui s\'éteint',
  choice_low: 'une note grave', ui_move: 'clic de menu', ui_ok: 'validation', ui_back: 'retour', title_hit: 'un grand coup grave', touch: 'une main sur du bois', grip: 'une main sur un barreau', kneel: 'genou à terre', rise: 'on se relève', land: 'deux pieds retombent', cape: 'un manteau froisse',
  spoon: 'cuillère contre un bol', sheet_on: 'drap tendu', sheet_off: 'drap décroché', rope: 'corde qui file', blow_out: 'on souffle une flamme', beam: 'une poutre grince', poutre: 'une poutre grince', fond_craque: 'du bois craque, au fond', vane: 'girouette', pebbles: 'petites pierres', gasp: 'beaucoup de gens retiennent leur souffle', old_voice: 'voix de vieille femme', old_joy: 'une exclamation de vieille femme', man_call: 'un homme appelle', washer_scream: 'un cri de femme',
  boy_breath: 'souffle de garçon', boy_laugh: 'rire étouffé', boy_cry: 'cri de garçon', sufferer_breath: 'un souffle pénible', sufferer_moan: 'une plainte', sufferer_relief: 'un long soupir', elder_cough: 'toux de vieux', elder_grunt: 'grognement de vieux', breath_giant: 'une énorme respiration lente',
  helm_on: 'du métal se referme, tout devient sourd', helm_off: 'le métal s\'enlève, les sons reviennent', ping: 'un tintement, et son écho sur la pierre', hour: 'une grande cloche', coals: 'braises', bronze_push: 'porte de métal poussée', iron_bend: 'fer qu\'on tord', lamp_tick: 'un petit tic', heart: 'un coeur bat', sleep_breath: 'une respiration de dormeur', bronze_slide: 'métal qui glisse', great_bell: 'une cloche immense', breaths_out: 'plusieurs souffles', bells_down: 'des cloches touchent le sol', dawn_bird: 'oiseau', crumple: 'un tissu s\'affaisse',
  applause: 'des applaudissements', applause_end: 'les applaudissements finissent', applause_below: 'des applaudissements, étouffés', clap: 'des mains claquent', audience: 'un murmure de salle pleine', audience_cough: 'une toux dans l\'assistance', seat_up: 'siège qui se relève', curtain_fall: 'rideau qui tombe', curtain_rise: 'rideau qui monte', prompter_breath: 'quelqu\'un chuchote',
  grelot: 'un petit grelot', air_conte: 'un air de boîte à musique', note_finale: 'une dernière note, longue et douce', souffle_manches: 'du tissu qui s\'affaisse', chapeau_roule: 'quelque chose de léger roule sur du bois',
  marteau: 'marteau', plank_fall: 'planche qui tombe', forge: 'marteau sur une enclume', rails_loin: 'du fer roule au loin', mille_volets: 'des volets claquent, très nombreux', grille_claque: 'grille qui claque', craie: 'craie', ombres_plongent: 'un souffle grave', mains_prises: 'un froissement léger', door_push: 'une poussée contre du bois',
  coeur_bronze: 'battement sourd dans du métal', souffle_bronze: 'souffle dans du métal', chaines_tendues: 'chaînes tendues', masse_glisse: 'lourde masse qui glisse', masse_arrete: 'la masse s\'arrête', masse_retenue: 'la masse bute', foule_pas: 'beaucoup de pas', foule_souffle: 'beaucoup de souffles', foule_ombres: 'un murmure très bas de beaucoup de gens', chiffon: 'toile qui claque', sun_pale: 'sifflement clair', sun_fade: 'un crépitement très fin qui s\'éteint', sun_wake: 'une grande inspiration',
  plume_trait: 'trait de plume', plume_trempe: 'une plume dans l\'encrier', plume_goutte: 'goutte d\'encre', plume_gratte: 'plume qui gratte', plume_tombe: 'une plume tombe', page_dechire: 'page déchirée', page_tourne: 'page tournée', livre_leve: 'livre soulevé',
  fire: 'feu qui crépite', water: 'eau', wind: 'vent', hum: 'bourdonnement', crowd: 'foule', note: 'note tenue', bronze_loin: 'une cloche, au loin', battant: 'battement', battant_fort: 'battement fort',
};
const cote = dx => { const p = .8 * Math.tanh(dx / 150); return p < -.25 ? 'à gauche' : p > .25 ? 'à droite' : 'au milieu'; };
const force = s => { const k = s.gain / (1 + (Math.hypot(s.dx, s.dy * 1.25) / 150) ** 1.7); return k > .55 ? 'fort' : k > .2 ? 'moyen' : 'faible'; };
const mot = id => MOTS[id] || 'un bruit';

function decrire(sons, boucles) {
  const lignes = [];
  for (const s of sons) {
    if (s.genre === 'musique') { lignes.push({ cle: 'm' + s.t, texte: s.id === 'silence' ? 'la musique se tait' : 'la musique change', de: s.t, a: s.t, n: 1 }); continue; }
    if (s.genre === 'silence') { lignes.push({ cle: 's' + s.t, texte: s.id === 'oui' ? 'tous les sons du monde s\'étouffent' : 'les sons du monde reviennent', de: s.t, a: s.t, n: 1 }); continue; }
    const texte = `${mot(s.id)} (${cote(s.dx)}, ${force(s)})`, q = lignes.findLast(l => l.cle === texte);
    if (q && s.t - q.a < 1.5) { q.a = s.t; q.n++; } else lignes.push({ cle: texte, texte, de: s.t, a: s.t, n: 1 });
  }
  return {
    sons: lignes.sort((a, b) => a.de - b.de).map(l => `${l.de.toFixed(1)} s : ${l.texte}${l.n > 1 ? ` ×${l.n} jusqu'à ${l.a.toFixed(1)} s` : ''}`),
    enContinu: [...new Set(boucles.filter(b => b.gain > .05).map(b => `${mot(b.id)} (${cote(b.dx)}, ${force(b)})`))],
  };
}
/** De l'eau, du vent : ce qui ne fait pas de bruit à soi seul ; ses propres pas se disent une fois par planche. */
const PAS = /^step_/, TU = /^(ui_|lantern_swing$|cape$)/;
/**
 * Pour le film (film.cjs) : ce qu'on entend de la planche, image par image. `images` : [{ n, t }], `depuis` : l'instant où finit la planche d'avant.
 * Seulement l'oreille : ni nom du jeu, ni explication, et un son qui revient n'est dit qu'une fois par intervalle.
 */
function raconter(sons, continus, images, depuis) {
  const place = s => { const k = force(s); return `${mot(s.id)}${k === 'faible' ? ', au loin' : ''}${cote(s.dx) === 'au milieu' ? '' : `, ${cote(s.dx)}`}`; }, l = [];
  if (continus.length) l.push(`Tout du long : ${[...new Set(continus.map(mot))].join(' ; ')}.`);
  const pas = [...new Set(sons.filter(s => PAS.test(s.id)).map(s => mot(s.id)))]; if (pas.length) l.push(`Ses pas : ${pas.join(' ; ')}.`);
  let de = depuis;
  for (const [i, im] of images.entries()) {
    const dits = new Map(); for (const s of sons) {
      if (s.t <= de || s.t > im.t || PAS.test(s.id) || TU.test(s.id)) continue;
      const q = s.genre === 'musique' ? (s.id === 'silence' ? 'la musique se tait' : 'une musique commence') : s.genre === 'silence' ? (s.id === 'oui' ? 'tous les bruits s\'étouffent' : 'les bruits reviennent') : place(s); dits.set(q, (dits.get(q) ?? 0) + 1);
    }
    if (dits.size) l.push(`${i ? `Entre les images ${images[i - 1].n} et ${im.n}` : `Juste avant l'image ${im.n}`} : ${[...dits].map(([q, n]) => n > 2 ? `${q} (plusieurs fois)` : n === 2 ? `${q} (deux fois)` : q).join(' ; ')}.`);
    de = im.t;
  }
  return l.length ? l.join('\n') : 'Aucun bruit particulier.';
}
module.exports = { decrire, raconter, MOTS };
