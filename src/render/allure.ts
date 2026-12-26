/**
 * TENIR L'ALLURE. Personne ne sait sur quelle carte le jeu tournera : si les images tardent durablement, le rendu s'allège d'un palier, sans rien dire ;
 * il remonte rarement. Aucun palier ne touche au dessin d'une ombre : seulement à sa pénombre, aux reflets, à la brume. Le calcul des énigmes n'en sait rien.
 */
export const PALIERS = 3;
/** Au-delà, on ne tient plus 60 images par seconde, ms. En deçà, sur la carte, il y a de quoi remonter. */
const TARD = 19.5, CARTE = 15, LARGE = 7.5;
/** Un relevé : tant d'images. Une image plus longue que TROU est un chargement ou un onglet caché, pas une lenteur. */
const BLOC = 30, TROU = 250;
/** Secondes de retard avant d'alléger ; de calme avant d'essayer de remonter (doublé à chaque échec) ; pendant lesquelles un retour en arrière compte comme un échec. */
const PATIENCE = 1.5, CALME = 40, ESSAI = 12, RAREMENT = 900;

export class Allure {
  palier = 0;
  /** derniers temps moyens, ms : entre deux images, et passé par la carte (0 : inconnu) */
  image = 0; carte = 0;
  private bloc: number[] = []; private late = 0; private calm = 0; private wait = CALME; private since = Infinity;
  /** temps d'image au moment où l'on a commencé à alléger ; au-dessus de `vain`, alléger n'a déjà servi à rien */
  private depart = 0; private vain = 0; private utile = false;

  /** Une image de plus, `ms` après la précédente ; `carte` : ce que la carte y a passé, si on le sait. */
  pas(ms: number, carte = 0) {
    if (carte > 0) this.carte = this.carte ? this.carte + (carte - this.carte) * .2 : carte;
    if (!(ms > 0) || ms > TROU) { this.bloc.length = 0; this.late = 0; return; }
    if (this.bloc.push(ms) < BLOC) return;
    const l = this.bloc.sort((a, b) => a - b).slice(0, BLOC - 3), all = this.bloc.reduce((a, b) => a + b, 0) / 1000; this.bloc = []; // trois hoquets sur trente ne sont pas une allure
    this.image = l.reduce((a, b) => a + b, 0) / l.length; this.since += all;
    if (this.palier === PALIERS && this.image < this.depart * .9) this.utile = true;
    if (this.image > TARD) { this.calm = 0; if ((this.late += all) >= PATIENCE) { this.late = 0; this.moins(); } return; }
    this.late = 0; this.calm += all; if (this.calm >= CALME) this.vain = 0;
    if (this.palier > 0 && this.calm >= this.wait && (!this.carte || this.carte < LARGE)) this.vers(this.palier - 1, 0);
  }
  private moins() {
    if (this.carte > 0 && this.carte < CARTE * .5) return; // la carte se repose : le retard vient d'ailleurs
    if (this.since < ESSAI) this.wait = Math.min(RAREMENT, this.wait * 2); // on venait de remonter, c'était trop tôt
    if (this.vain && this.image < this.vain) return;
    if (this.palier === 0) { this.depart = this.image; this.utile = false; }
    if (this.palier < PALIERS) { this.vers(this.palier + 1, Infinity); return; }
    if (!this.utile) { this.vain = this.depart * 1.3; this.vers(0, Infinity); } // un écran à 30 ou 50 Hz, une économie d'énergie : autant rendre l'image entière
  }
  /** Au lancement, `ms` que la carte met à finir une image entière : on descend tout de suite jusqu'au palier qui tient. `encore` mesure celui où l'on est. */
  partir(ms: number, encore: () => number) { this.depart = Math.max(ms, TARD); while (ms > CARTE && this.palier < PALIERS) { this.vers(this.palier + 1, Infinity); ms = encore(); } this.utile = this.palier > 0; } // c'est bien la carte qui peine, pas l'écran qui est lent : inutile d'en douter plus tard
  private vers(palier: number, since: number) { this.palier = palier; this.since = since; this.late = this.calm = 0; this.carte = 0; }
}

interface Chrono { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
/** Temps passé par la carte sur une image, là où le navigateur accepte de le dire. Une image sur douze : mesurer a aussi un prix. */
export class Montre {
  private readonly ext: Chrono | null; private q: WebGLQuery | null = null; private open = false; private n = 0; private lu = 0;
  constructor(private gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as Chrono | null; }
  debut() {
    const { gl, ext } = this; if (!ext) return;
    if (this.q && !this.open && gl.getQueryParameter(this.q, gl.QUERY_RESULT_AVAILABLE)) { if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.lu = gl.getQueryParameter(this.q, gl.QUERY_RESULT) as number / 1e6; gl.deleteQuery(this.q); this.q = null; }
    if (this.q || this.n++ % 12) return; this.q = gl.createQuery(); if (this.q) { gl.beginQuery(ext.TIME_ELAPSED_EXT, this.q); this.open = true; }
  }
  fin() { if (this.open) { this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT); this.open = false; } }
  /** Dernière mesure, ms, une seule fois ; 0 : rien de neuf. */
  prendre() { const v = this.lu; this.lu = 0; return v; }
}
