/** Seuls mots du jeu. Ils ne sortent jamais des menus. */
import type { Lang } from './options';

const FR = {
  continue: 'Continuer', new: 'Nouvelle partie', chapters: 'Chapitres', options: 'Options', credits: 'Crédits', quit: 'Quitter', begin: 'Appuyez pour commencer', ring: 'Appuyez sur {}', space: 'Espace',
  overwrite: 'Une partie est en cours. La recommencer ?', midway: 'Ce chapitre est déjà commencé.', whereLeft: 'Reprendre en route', fromStart: 'Depuis le début', unseen: 'Pas encore atteint. L’ouvrir ?', yes: 'Oui', no: 'Non',
  pause: 'Pause', resume: 'Reprendre', toTitle: 'Écran titre',
  lang: 'Langue', langName: 'Français', master: 'Volume', music: 'Musique', sfx: 'Sons', fullscreen: 'Plein écran', scale: 'Taille d’affichage', bright: 'Luminosité', auto: 'Automatique',
  rumble: 'Vibration', shake: 'Réduire les secousses', flash: 'Réduire les flashs', latch: 'Gestes maintenus', keep: 'Tenir', once: 'Un appui', pad: 'Boutons affichés', keys: 'Touches', back: 'Retour',
  up: 'Haut', down: 'Bas', left: 'Gauche', right: 'Droite', use: 'Prendre, poser', quick1: 'Premier outil', quick2: 'Second outil', lantern: 'Lanterne', helmet: 'Cloche', bell: 'Clochette', veil: 'Voiler{}', raise: 'Lever{}', hold: ' (tenir)',
  sprint: 'Courir (tenir)', rotR: 'Tourner', flip: 'Retourner', journal: 'Sac et carnet', bag: 'Sac', notebook: 'Carnet', tools: 'Outils', items: 'Objets', press: 'Appuyez sur une touche…', reset: 'Rétablir les touches',
  idea: 'Idée originale', people: 'Tom', from: 'D’après son projet de NSI, en Python', made: 'Code, dessins et lettres', madeBy: 'Réalisés avec Claude', thanks: 'Merci d’avoir porté la lanterne',
  end: 'Fin du {} épisode', soon: 'À suivre', next: 'Continuer', game: 'Echoes of the Shadows',
};
export type Key = keyof typeof FR;
const EN: Record<Key, string> = {
  continue: 'Continue', new: 'New game', chapters: 'Chapters', options: 'Options', credits: 'Credits', quit: 'Quit', begin: 'Press to begin', ring: 'Press {}', space: 'Space',
  overwrite: 'A game is in progress. Start over?', midway: 'This chapter is already under way.', whereLeft: 'Pick up where I left', fromStart: 'From the beginning', unseen: 'Not reached yet. Open it?', yes: 'Yes', no: 'No',
  pause: 'Paused', resume: 'Resume', toTitle: 'Title screen',
  lang: 'Language', langName: 'English', master: 'Volume', music: 'Music', sfx: 'Sounds', fullscreen: 'Full screen', scale: 'Display size', bright: 'Brightness', auto: 'Automatic',
  rumble: 'Vibration', shake: 'Reduce screen shake', flash: 'Reduce flashes', latch: 'Held gestures', keep: 'Hold', once: 'Press once', pad: 'Button icons', keys: 'Controls', back: 'Back',
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', use: 'Take, put down', quick1: 'First tool', quick2: 'Second tool', lantern: 'Lantern', helmet: 'Great bell', bell: 'Hand bell', veil: 'Veil{}', raise: 'Raise{}', hold: ' (hold)',
  sprint: 'Run (hold)', rotR: 'Turn', flip: 'Flip over', journal: 'Bag and notebook', bag: 'Bag', notebook: 'Notebook', tools: 'Tools', items: 'Items', press: 'Press a key…', reset: 'Reset controls',
  idea: 'Original idea', people: 'Tom', from: 'After a school project, in Python', made: 'Code, drawings and lettering', madeBy: 'Made with Claude', thanks: 'Thank you for carrying the lantern',
  end: 'End of episode {}', soon: 'To be continued', next: 'Continue', game: 'Echoes of the Shadows',
};
export const tr = (lang: Lang, k: Key) => (lang === 'fr' ? FR : EN)[k];
const RANG = { fr: ['premier', 'deuxième', 'troisième', 'quatrième', 'cinquième', 'sixième', 'septième', 'huitième'], en: ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'] };
/** « Fin du deuxième épisode » : `n` = 1, 2… */
export const endOf = (lang: Lang, n: number) => tr(lang, 'end').replace('{}', RANG[lang][n - 1] ?? String(n));
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
/** Les noms des chapitres. Ils se lisent dans les passages (src/ui/passages) et au menu, une fois le chapitre atteint. */
const NOMS: Record<Lang, readonly string[]> = { fr: ['Éveil', 'Barricades', 'Infiltration', 'Illusion', 'Vestiges', 'Traversée', 'Échos'], en: ['Awakening', 'Barricades', 'Infiltration', 'Illusion', 'Vestiges', 'Crossing', 'Echoes'] };
export const nomDe = (lang: Lang, n: number) => NOMS[lang][n] ?? '';
