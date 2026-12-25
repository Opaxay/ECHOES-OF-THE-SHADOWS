#!/bin/bash
# rend l'un après l'autre
for n in "$@"; do nice -n 15 python3 $n.py > ../ana/$n.log 2>&1; echo fini >> ../ana/$n.log; done
