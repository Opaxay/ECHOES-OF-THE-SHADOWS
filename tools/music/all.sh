cd "$(dirname "$0")"; for a in "$@"; do echo $a; done | xargs -P 2 -I{} sh -c 'python3 p{}.py > ../ana/p{}.log 2>&1'
for a in "$@"; do grep -E "^\[|Error|error" ../ana/p$a.log; done
