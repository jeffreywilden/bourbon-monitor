#!/bin/bash
# Removes the bourbon-monitor cron entry.
# Run via: npm run uninstall-cron

if crontab -l 2>/dev/null | grep -qF "bourbon-monitor"; then
  crontab -l | grep -vF "bourbon-monitor" | crontab -
  echo "✅ Bourbon monitor cron job removed."
else
  echo "No bourbon-monitor cron entry found."
fi
