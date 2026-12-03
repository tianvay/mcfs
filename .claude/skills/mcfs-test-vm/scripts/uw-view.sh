#!/bin/bash
# Put a player in front of a quarter of the clockwork city, standing on its square, looking at its middle (run on the dev PC).
#   uw-view.sh <player> <1-6> [blocks before the middle, default 20] [height, default 102]
# 1 Wetterwerk, 2 Giesserei, 3 Kanalviertel, 4 Glashaus-Garten, 5 Luftschiffhafen, 6 Erfinderviertel
set -e
P=$1; N=$2; D=${3:-20}; Y=${4:-102}
case $N in 1) X=260; Z=-450;; 2) X=520; Z=0;; 3) X=260; Z=450;; 4) X=-260; Z=450;; 5) X=-520; Z=0;; 6) X=-260; Z=-450;; *) echo "1-6"; exit 1;; esac
read -r PX PZ YAW <<<"$(awk -v x=$X -v z=$Z -v d=$D 'BEGIN{l=sqrt(x*x+z*z); f=(l-d)/l; printf "%d %d %.0f", x*f, z*f, atan2(-x,z)*57.29578}')"
ssh mcfs@192.168.178.130 "F=\$(ls /run/minecraft*/console); echo 'effect $P clear' | sudo tee \$F >/dev/null; echo 'execute as $P at @s run tp @s $PX $Y $PZ $YAW 8' | sudo tee \$F >/dev/null"
echo "$P -> $PX $Y $PZ yaw $YAW"
