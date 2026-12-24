# Crédits et licences


## Musiques composées pour le jeu (`public/audio/music/`)

Six morceaux originaux, écrits par code (`tools/music/`). Aucune mélodie existante n'est reprise.

| Banque d'instruments | Auteur | Licence | Utilisée pour |
|---|---|---|---|
| [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE) | Versilian Studios | CC0 1.0 | cordes, vents, cor, trombone, percussions |
| [Versilian Community Sample Library](https://github.com/sgossner/VCSL) | Versilian Studios | CC0 1.0 | harpe, pianos, cloches, glockenspiel, vibraphone, gong |
| Karoryfer x bigcat cello | Karoryfer Samples, bigcat Instruments | CC0 1.0 | violoncelle solo |
| FluidR3 GM | © 2000-2002, 2008 Frank Wen, © 2008 Toby Smithe | MIT | choeurs |

Pour régénérer les morceaux, il faut retélécharger ces banques (environ 5 Go), adapter le chemin `M` en tête de `engine.py`, `bank.py` et `export.sh`, préparer les instruments avec `bank.py`, puis lancer `all.sh` et `export.sh`.

## Musiques d'origine (`public/audio/legacy/`)

Cinq mp3 du premier projet, récupérés en ligne par ses auteurs. Leur licence n'est pas connue : ils conviennent à un usage privé entre amis et doivent être remplacés avant toute publication.
