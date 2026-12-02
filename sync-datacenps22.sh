cat <<'EOF' > "$HOME/projetos/cenps/datacenps/sync-datacenps"
#!/usr/bin/env bash
set -euo pipefail

REPO_DIR="$HOME/projetos/cenps/datacenps"
RAW_LIST_FILE="$REPO_DIR/LINKS_RAW.txt"
RAW_BASE="https://raw.githubusercontent.com/dev27038101/datacenps/main"
MSG="${1:-Atualiza arquivos $(date '+%Y-%m-%d %H:%M')}"

cd "$REPO_DIR"
git pull --rebase origin main

# Gera a lista de URLs raw para os arquivos do repositório (exceto o próprio arquivo de lista e o script)
{
  echo "# Links RAW - datacenps ($(date '+%Y-%m-%d %H:%M'))"
  git ls-files | grep -vE '^(LINKS_RAW\.txt|sync-datacenps)$' | sort | while IFS= read -r file; do
    printf '%s/%s\n' "$RAW_BASE" "$file"
  done
} > "$RAW_LIST_FILE"

git add .

if git diff --cached --quiet; then
  echo "Nenhuma alteração local nova para enviar."
else
  git commit -m "$MSG"
  git push origin main
  echo "Sincronizado com sucesso."
fi
EOF
chmod +x "$HOME/projetos/cenps/datacenps/sync-datacenps"
