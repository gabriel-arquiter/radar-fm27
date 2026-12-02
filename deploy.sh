#!/bin/bash
# Compila o serviço do Radar FM e entrega ao Radar Host, que carrega na hora (FM aberto, sem reiniciar).
cd "$(dirname "$0")/RadarService" || exit 1
OUT=/tmp/radarservice-build
rm -f "$OUT/RadarService.dll"
LOG=$(/d/ferramentas/dotnet/dotnet.exe build -c Release -o "$OUT" 2>&1)
if [ ! -f "$OUT/RadarService.dll" ] || echo "$LOG" | grep -qE "error CS|error MSB"; then
  echo "$LOG" | grep -E "error" | sort -u | head -20
  echo "FALHA NA COMPILAÇÃO"; exit 1
fi
RUN="/d/SteamLibrary/steamapps/common/Football Manager 27/BepInEx/radar-run"
# o Radar Host executa toda DLL da pasta quando o FM abre: deixa só a nova
rm -f "$RUN"/svc*.dll "$RUN"/svc*.out.txt 2>/dev/null
N="svc$(date +%H%M%S)"
cp "$OUT/RadarService.dll" "$RUN/$N.dll"
for i in $(seq 1 60); do [ -f "$RUN/$N.out.txt" ] && break; sleep 1; done
cat "$RUN/$N.out.txt" 2>/dev/null || echo "sem resposta (o FM está aberto com o Radar Host?)"
