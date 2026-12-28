/**
 * LES SONS en mots simples, avec leur côté et leur force, sans aucun nom du jeu.
 * Mode d'emploi : `decrire(sons, boucles)` ; chaque son est { genre, id, t, dx, dy (px depuis le héros), gain }.
 * La force suit à peu près l'oreille du jeu (src/audio/voices.ts, `hear`).
 */
const MOTS = {
  step_stone: 'pas sur la pierre', step_water: 'pas dans l\'eau', step_wood: 'pas sur le bois', step_cloth: 'pas sur du tissu', step_dirt: 'pas sur la terre', step_shadow: 'pas étouffé, étrange',
  lantern_light: 'une flamme s\'allume', lantern_put: 'lanterne posée', lantern_take: 'lanterne reprise', lantern_veil: 'lanterne voilée', lantern_snuff: 'une flamme qu\'on éteint', lantern_raise: 'lanterne levée', lantern_lower: 'lanterne baissée', lantern_swing: 'anse qui balance',
  bell: 'petite cloche', bell_cracked: 'cloche fêlée', echo_in: 'le temps bascule', echo_out: 'le présent revient', item_take: 'objet pris', item_put: 'objet posé', item_rotate: 'objet tourné', item_flip: 'objet retourné', item_refuse: 'refus', item_drop: 'objet qui tombe', bag_full: 'sac plein', bag_open: 'sac ouvert', bag_close: 'sac fermé',
  journal_open: 'livre ouvert', journal_close: 'livre fermé', journal_page: 'page', journal_sketch: 'crayon sur le papier', belief_rise: 'note qui monte', belief_lock: 'grand accord', belief_break: 'quelque chose se rompt', shadow_solid: 'quelque chose devient solide',
  dog_whine: 'chien qui gémit', dog_bark: 'aboiement', dog_happy: 'chien content', dog_growl: 'grognement de chien', child_laugh: 'rire d\'enfant', child_cough: 'toux d\'enfant', child_sob: 'sanglot d\'enfant', child_call: 'un enfant appelle', child_two: 'un enfant chante deux notes', knock: 'on frappe sur du bois', knock_loud: 'on cogne fort sur du bois',
  mother_voice: 'voix de femme', mother_sob: 'une femme pleure', mother_scream: 'une femme crie', mother_breath: 'souffle de femme', mother_hum: 'une femme fredonne', dying_murmur: 'murmure faible', dying_terror: 'voix terrifiée', dying_relief: 'soupir de soulagement',
  watcher_step: 'pas très lourd', watcher_toll: 'gros coup de cloche', watcher_alert: 'alerte grave', watcher_slam: 'énorme choc', capture_ecrase: 'écrasement', crow: 'corbeau', crow_wings: 'battements d\'ailes', splash: 'plouf', drip: 'goutte', wheel: 'roue qui tourne', chain: 'chaîne', gate: 'grille', shutter: 'volet', shutters: 'des volets claquent', shutter_open: 'un volet s\'ouvre', door_open: 'porte qui s\'ouvre', brazier_light: 'feu qui prend', brazier_out: 'feu qui s\'éteint',
  choice_low: 'note grave', ui_move: 'clic de menu', ui_ok: 'validation', ui_back: 'retour', title_hit: 'coup solennel', touch: 'main posée', grip: 'prise d\'un barreau', kneel: 'genou à terre', rise: 'on se relève', land: 'réception d\'un saut', cape: 'manteau qui froisse',
  spoon: 'cuillère contre un bol', sheet_on: 'drap tendu', sheet_off: 'drap décroché', rope: 'corde qui file', blow_out: 'on souffle une flamme', beam: 'poutre', vane: 'girouette', pebbles: 'petites pierres', gasp: 'une foule retient son souffle', old_voice: 'voix de vieille femme', old_joy: 'vieille femme joyeuse', man_call: 'un homme appelle', washer_scream: 'un cri de femme',
  boy_breath: 'souffle de garçon', boy_laugh: 'rire étouffé', boy_cry: 'cri de garçon', sufferer_breath: 'souffle pénible', sufferer_moan: 'plainte', sufferer_relief: 'soulagement', elder_cough: 'toux de vieux', elder_grunt: 'grognement de vieux', breath_giant: 'énorme respiration endormie',
  helm_on: 'cloche mise sur la tête', helm_off: 'cloche ôtée', ping: 'tintement qui revient de la pierre', hour: 'grande cloche de l\'heure', coals: 'braises', bronze_push: 'porte de métal poussée', iron_bend: 'fer qu\'on tord', lamp_tick: 'petit tic de lampe', heart: 'coeur qui bat', sleep_breath: 'respiration de dormeur', bronze_slide: 'métal qui glisse', great_bell: 'cloche immense', breaths_out: 'souffles', bells_down: 'cloches qu\'on pose', dawn_bird: 'oiseau', crumple: 'tissu qui s\'affaisse',
  applause: 'applaudissements', applause_end: 'applaudissements qui finissent', applause_below: 'applaudissements sous le plancher', clap: 'des mains claquent', audience: 'murmure d\'une salle', audience_cough: 'toux dans la salle', seat_up: 'siège qui se relève', curtain_fall: 'rideau qui tombe', curtain_rise: 'rideau qui monte', prompter_breath: 'quelqu\'un souffle un texte',
  marteau: 'marteau', plank_fall: 'planche qui tombe', forge: 'marteau sur une enclume', rails_loin: 'fer qui roule au loin', mille_volets: 'toute une ville de volets', grille_claque: 'grille qui claque', craie: 'craie', ombres_plongent: 'souffle sombre', mains_prises: 'deux mains qui se prennent', door_push: 'quelqu\'un pousse contre une porte',
  coeur_bronze: 'battement sourd dans du métal', souffle_bronze: 'souffle dans du métal', chaines_tendues: 'chaînes tendues', masse_glisse: 'lourde masse qui glisse', masse_arrete: 'la masse s\'arrête', masse_retenue: 'la masse bute', foule_pas: 'beaucoup de pas', foule_souffle: 'beaucoup de souffles', foule_ombres: 'une foule presque muette', chiffon: 'toile qui claque', sun_pale: 'sifflement clair', sun_fade: 'quelque chose part en cendre', sun_wake: 'retour à la vie',
  plume_trait: 'trait de plume', plume_trempe: 'encrier', plume_goutte: 'goutte d\'encre', plume_gratte: 'plume qui gratte', plume_tombe: 'une plume tombe', page_dechire: 'page déchirée', page_tourne: 'page tournée', livre_leve: 'livre soulevé',
  fire: 'feu qui crépite', water: 'eau', wind: 'vent', hum: 'bourdonnement', crowd: 'foule', note: 'note tenue', bronze_loin: 'cloche au loin', battant: 'battement', battant_fort: 'battement fort',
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
module.exports = { decrire, MOTS };
