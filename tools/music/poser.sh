# pose un morceau rendu dans le jeu : ./poser.sh 18_generique generique  (ogg sans couture + mp3 de repli dont la queue reprend la première seconde)
M=/tmp/claude-0/s/199910938364/scratchpad/audio/music; P=/home/user/ECHOES-OF-THE-SHADOWS/public/audio/music; T=$(mktemp -d)
nice ffmpeg -y -loglevel error -i $M/wav/$1_boucle.wav -af volume=-0.4dB -c:a libvorbis -q:a 6 -map_metadata -1 $T/a.ogg
nice ffmpeg -y -loglevel error -i $T/a.ogg -filter_complex "[0:a]asplit[a][b];[b]atrim=0:1,asetpts=PTS-STARTPTS[c];[a][c]concat=n=2:v=0:a=1" -c:a libmp3lame -q:a 4 -map_metadata -1 $T/a.mp3
mv $T/a.ogg $P/$2.ogg; mv $T/a.mp3 $P/$2.mp3; rmdir $T
for f in $2.ogg $2.mp3; do echo "$f $(ffprobe -v error -show_entries format=duration,size -of csv=p=0 $P/$f) $(ffmpeg -hide_banner -nostats -i $P/$f -af ebur128=peak=true -f null - 2>&1 | grep -E ' I:|Peak:' | tail -2 | tr -s ' \n' ' ')"; done
