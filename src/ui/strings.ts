/** Seuls mots du jeu. Ils ne sortent jamais des menus. */
import type { Lang } from './options';

const FR = {
  continue: 'Continuer', new: 'Nouvelle partie', options: 'Options', credits: 'Crédits', quit: 'Quitter', begin: 'Appuyez pour commencer',
  overwrite: 'Une partie est en cours. La recommencer ?', yes: 'Oui', no: 'Non',
  pause: 'Pause', resume: 'Reprendre', toTitle: 'Écran titre',
  lang: 'Langue', langName: 'Français', master: 'Volume', music: 'Musique', sfx: 'Sons', fullscreen: 'Plein écran', scale: 'Taille d’affichage', bright: 'Luminosité', auto: 'Automatique',
  rumble: 'Vibration', shake: 'Réduire les secousses', flash: 'Réduire les flashs', pad: 'Boutons affichés', keys: 'Touches', back: 'Retour',
  up: 'Haut', down: 'Bas', left: 'Gauche', right: 'Droite', use: 'Prendre, poser', lantern: 'Lanterne', bell: 'Cloche', veil: 'Voiler (tenir)', raise: 'Lever (tenir)',
  sprint: 'Courir (tenir)', rotR: 'Tourner', flip: 'Retourner', journal: 'Livre des souvenirs', press: 'Appuyez sur une touche…', reset: 'Rétablir les touches',
  idea: 'Idée originale', people: 'Tom et Théo', from: 'D’après leur projet de NSI, en Python', made: 'Code, dessins et lettres', madeBy: 'Réalisés avec Claude', thanks: 'Merci d’avoir porté la lanterne',
  end: 'Fin du premier épisode', soon: 'À suivre',
};
export type Key = keyof typeof FR;
const EN: Record<Key, string> = {
  continue: 'Continue', new: 'New game', options: 'Options', credits: 'Credits', quit: 'Quit', begin: 'Press to begin',
  overwrite: 'A game is in progress. Start over?', yes: 'Yes', no: 'No',
  pause: 'Paused', resume: 'Resume', toTitle: 'Title screen',
  lang: 'Language', langName: 'English', master: 'Volume', music: 'Music', sfx: 'Sounds', fullscreen: 'Full screen', scale: 'Display size', bright: 'Brightness', auto: 'Automatic',
  rumble: 'Vibration', shake: 'Reduce screen shake', flash: 'Reduce flashes', pad: 'Button icons', keys: 'Controls', back: 'Back',
  up: 'Up', down: 'Down', left: 'Left', right: 'Right', use: 'Take, put down', lantern: 'Lantern', bell: 'Bell', veil: 'Veil (hold)', raise: 'Raise (hold)',
  sprint: 'Run (hold)', rotR: 'Turn', flip: 'Flip over', journal: 'Book of memories', press: 'Press a key…', reset: 'Reset controls',
  idea: 'Original idea', people: 'Tom and Théo', from: 'After their school project, in Python', made: 'Code, drawings and lettering', madeBy: 'Made with Claude', thanks: 'Thank you for carrying the lantern',
  end: 'End of episode one', soon: 'To be continued',
};
export const tr = (lang: Lang, k: Key) => (lang === 'fr' ? FR : EN)[k];
