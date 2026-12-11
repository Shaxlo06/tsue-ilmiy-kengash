#!/usr/bin/env bash
# Claude Code Stop hook: har bir o'zgarishni avtomatik commit va (origin bo'lsa) push qiladi.
# Maxfiy fayllar .gitignore orqali chiqarib tashlangan (.env.local, .demo-data va h.k.).
cd "$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
[ -n "$(git status --porcelain)" ] || exit 0
git add -A
# Xavfsizlik: .env* (namunadan tashqari) hech qachon commit qilinmaydi
if git diff --cached --name-only | grep -E '(^|/)\.env' | grep -v '\.env\.example$' >/dev/null; then
  git reset -q
  echo '{"systemMessage":"Auto-commit to‘xtatildi: .env fayli staged bo‘lib qoldi"}'
  exit 0
fi
files=$(git diff --cached --name-only | head -5 | tr '\n' ' ')
git commit -q -m "auto: $(date '+%Y-%m-%d %H:%M') — ${files}" -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>" || exit 0
if git remote get-url origin >/dev/null 2>&1; then
  if git push -q origin HEAD 2>/dev/null; then
    echo '{"systemMessage":"O‘zgarishlar GitHub’ga push qilindi"}'
  else
    echo '{"systemMessage":"Commit qilindi, lekin push muvaffaqiyatsiz (tarmoq yoki ruxsat)"}'
  fi
fi
exit 0
