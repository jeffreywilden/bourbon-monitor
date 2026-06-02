#!/bin/bash
# Installs a crontab entry based on the interval set in config.json.
# Run via: npm run install-cron

MONITOR_DIR="$(cd "$(dirname "$0")" && pwd)"
NODE_BIN=$(which node)
CONFIG="$MONITOR_DIR/config.json"

if [ -z "$NODE_BIN" ]; then
  echo "ERROR: node not found in PATH. Install Node.js (https://nodejs.org) first."
  exit 1
fi

# Read interval from config.json
INTERVAL=$(node -e "const c=require('$CONFIG'); console.log(c.checkIntervalMinutes || 5)")

# Check if entry already exists
if crontab -l 2>/dev/null | grep -qF "bourbon-monitor"; then
  echo "Cron entry already exists:"
  crontab -l | grep "bourbon-monitor"
  exit 0
fi

CRON_LINE="*/$INTERVAL * * * * $NODE_BIN $MONITOR_DIR/check.js >> $MONITOR_DIR/monitor.log 2>&1"
(crontab -l 2>/dev/null; echo "$CRON_LINE") | crontab -

echo "✅ Cron job installed — runs every $INTERVAL minute(s)."
echo "   Log: $MONITOR_DIR/monitor.log"
echo ""
echo "Current crontab:"
crontab -l
