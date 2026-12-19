#!/bin/zsh
# Only stop a matching Apex Rally process launched from this exact folder.
cd "${0:A:h}" || exit 1
portNumber="${PORT:-4173}"
if [[ "$portNumber" != <-> ]] || (( portNumber < 1 || portNumber > 65535 )); then
  echo "Choose a port between 1 and 65535."
  exit 1
fi
serverIds=$(/usr/sbin/lsof -a -nP -u "$UID" -iTCP:"$portNumber" -sTCP:LISTEN -t 2>/dev/null)
for serverId in ${(f)serverIds}; do
  [[ "$serverId" == <-> ]] || continue
  serverFolder=$(/usr/sbin/lsof -a -p "$serverId" -d cwd -Fn 2>/dev/null | /usr/bin/sed -n 's/^n//p')
  serverCmd=$(/bin/ps -p "$serverId" -o args=)
  if [[ "$serverFolder" == "$PWD" ]] && [[ "$serverCmd" == (*/node|node)" server.mjs"(|" --loopback") ]]; then
    if /bin/kill -TERM "$serverId"; then
      echo "Stopped Apex Rally on port $portNumber."
      exit 0
    fi
    exit 1
  fi
done
echo "No Apex Rally server from this folder is running on port $portNumber."
