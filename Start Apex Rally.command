#!/bin/zsh
# Double-click in Finder to launch. Keep this Terminal open while hosting.
cd "${0:A:h}" || exit 1
export PORT="${PORT:-4173}"
url="http://127.0.0.1:$PORT"
running() {
  /usr/bin/curl --noproxy '*' --max-time 1 -fs "$url/api/info" 2>/dev/null | /usr/bin/grep -q '"limit":6'
}
if running; then
  echo "Apex Rally is already running at $url"
  /usr/bin/open "$url"
  exit 0
fi
for runtime in "$(command -v node)" "/Applications/ChatGPT.app/Contents/Resources/node" "/opt/homebrew/bin/node" "/usr/local/bin/node" "$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node"; do
  if [[ -x "$runtime" ]] && "$runtime" -e 'process.exit(+process.versions.node.split(".")[0]>=20?0:1)' 2>/dev/null; then
    (
      for attempt in {1..30}; do
        /bin/sleep 0.2
        if running; then
          /usr/bin/open "$url"
          break
        fi
      done
    ) &
    exec "$runtime" server.mjs
  fi
done
echo "Apex Rally needs Node.js 20 or newer. See README.md for startup instructions."
exit 1
