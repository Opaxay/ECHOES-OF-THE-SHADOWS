# wav -> mp3 192k (écoute) + ogg q6 sans couture (jeu)
M=/tmp/claude-0/s/199910938364/scratchpad/audio/music; mkdir -p $M/out/boucles_ogg
for n in ${@:-1_le_puits 2_la_ville_figee 3_theatre_d_ombres 4_les_veilleurs 5_echo_du_passe 6_premier_ciel 7_menu 8_puits 9_lavoir 10_maison 11_poursuite 12_toits 13_cour 14_arche 15_dortoir 16_fonderie 17_lampes 18_generique 20_matin 21_salle 22_coulisses 23_dessous 24_grenier 25_atelier 26_porte 27_route 28_attelage}; do
 [ -f $M/wav/$n.wav ] || continue
 ffmpeg -y -loglevel error -i $M/wav/$n.wav -c:a libmp3lame -b:a 192k -ar 44100 -metadata title="$n" -metadata album="Echoes of the Shadows - propositions" -metadata comment="Echantillons CC0 (VSCO-2-CE, VCSL, Karoryfer x bigcat cello) et MIT (FluidR3)" $M/out/$n.mp3 &
 ffmpeg -y -loglevel error -i $M/wav/${n}_boucle.wav -af volume=-0.4dB -c:a libvorbis -q:a 6 $M/out/boucles_ogg/${n}_boucle.ogg &
 wait
done
for n in ${@:-1_le_puits 2_la_ville_figee 3_theatre_d_ombres 4_les_veilleurs 5_echo_du_passe 6_premier_ciel 7_menu 8_puits 9_lavoir 10_maison 11_poursuite 12_toits 13_cour 14_arche 15_dortoir 16_fonderie 17_lampes 18_generique 20_matin 21_salle 22_coulisses 23_dessous 24_grenier 25_atelier 26_porte 27_route 28_attelage}; do f=$M/out/$n.mp3; [ -f $f ] || continue; echo "$(basename $f) $(ffprobe -v error -show_entries format=duration,bit_rate -of csv=p=0 $f) $(ffmpeg -hide_banner -nostats -i $f -af ebur128=peak=true -f null - 2>&1 | grep -E ' I:|Peak:|LRA:' | tail -4 | tr -s ' \n' ' ')"; done
for n in "$@"; do f=$M/out/boucles_ogg/${n}_boucle.ogg; echo "boucle $n $(ffmpeg -hide_banner -nostats -i $f -af ebur128=peak=true -f null - 2>&1 | grep -E ' I:|Peak:' | tail -2 | tr -s ' \n' ' ')"; done
