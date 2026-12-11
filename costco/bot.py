#!/usr/bin/env python3
"""
Costco Bourbon Discord Bot

Slash commands:
    /check                        — full inventory table
    /check bourbon:<name>         — filter by bourbon
    /check warehouse:<name>       — filter by warehouse
    /check in_stock_only:True     — only show in-stock items
    /watchlist                    — show monitored bourbons + warehouses
    /status                       — bot health + current in-stock count

Background poller:
    Polls every poll_interval seconds (from config.yaml).
    Posts an embed to DISCORD_ALERT_CHANNEL_ID when any item
    transitions from not-found/out-of-stock → in-stock or low-stock.

Setup:
    1. Create a bot at https://discord.com/developers/applications
       — Enable: bot scope, applications.commands scope
       — No privileged intents needed
    2. Copy .env.example to .env and fill in values
    3. pip install -r requirements.txt
    4. python bot.py
"""

import asyncio
import json
import logging
import os
import signal
import socket
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()  # must come before path constants so DATA_DIR is available

import discord
from discord import app_commands
from discord.ext import tasks

import yaml

from check import build_headers, check_one, get_whmod, load_config, run_checks, run_discovery

# DATA_DIR defaults to the script's own directory locally; set it to the
# Railway persistent volume path (e.g. /data) in the Railway environment.
_DATA_DIR   = Path(os.environ.get("DATA_DIR", Path(__file__).parent))
CONFIG_PATH = _DATA_DIR / "config.yaml"
PID_FILE    = _DATA_DIR / "bot.pid"


def _check_no_other_instances() -> None:
    """Exit if any other bot.py process is already running. Uses pgrep -f bot.py
    so the match is against the script name, not a python interpreter path prefix
    (which varies on macOS and breaks lowercase 'python' patterns)."""
    my_pid = os.getpid()
    try:
        result = subprocess.run(["pgrep", "-f", "bot.py"], capture_output=True, text=True)
        others = [int(p) for p in result.stdout.split() if p.strip() and int(p.strip()) != my_pid]
    except Exception:
        others = []

    if others:
        raise SystemExit(
            f"Another bot instance is already running (PID {others}). "
            f"Stop it first with:  pkill -f bot.py"
        )

    PID_FILE.write_text(str(my_pid))
    log.info(f"PID lock acquired ({my_pid})")


def _release_pid_lock() -> None:
    try:
        if PID_FILE.exists() and int(PID_FILE.read_text().strip()) == os.getpid():
            PID_FILE.unlink()
    except Exception:
        pass


def save_config(config: dict) -> None:
    with open(CONFIG_PATH, "w") as f:
        yaml.dump(config, f, default_flow_style=False, allow_unicode=True, sort_keys=False)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
log = logging.getLogger(__name__)

STATE_FILE = _DATA_DIR / "state.json"
SEEN_FILE  = _DATA_DIR / "seen.json"

STATUS_EMOJI = {
    "IN STOCK": "✅",
    "LOW STOCK": "⚠️",
    "OUT OF STOCK": "❌",
    "NOT FOUND": "—",
    "ERROR": "💥",
}

ALERT_STATUSES = {"IN STOCK", "LOW STOCK"}


# ---------------------------------------------------------------------------
# State helpers
# ---------------------------------------------------------------------------

def load_state() -> dict:
    if STATE_FILE.exists():
        try:
            return json.loads(STATE_FILE.read_text())
        except Exception:
            return {}
    return {}


def save_state(state: dict) -> None:
    STATE_FILE.write_text(json.dumps(state, indent=2))


def load_seen() -> dict:
    if SEEN_FILE.exists():
        try:
            return json.loads(SEEN_FILE.read_text())
        except Exception:
            return {}
    return {}


def save_seen(seen: dict) -> None:
    SEEN_FILE.write_text(json.dumps(seen, indent=2))


def result_key(r: dict) -> str:
    return f"{r['warehouse']}|{r['bourbon']}"


# ---------------------------------------------------------------------------
# Formatting
# ---------------------------------------------------------------------------

def format_results_block(results: list) -> str:
    """Plain-text table for a Discord code block."""
    order = {"IN STOCK": 0, "LOW STOCK": 1, "OUT OF STOCK": 2, "NOT FOUND": 3}
    sorted_results = sorted(
        results,
        key=lambda r: (r["warehouse"], order.get(r["status"], 9), r["bourbon"]),
    )

    lines = []
    current_wh = None
    for r in sorted_results:
        if r["warehouse"] != current_wh:
            if current_wh is not None:
                lines.append("")
            lines.append(f"📦  {r['warehouse']}")
            lines.append("─" * 44)
            current_wh = r["warehouse"]

        emoji = STATUS_EMOJI.get(r["status"], "?")
        price = f"  {r['price']}" if r.get("price") else ""
        lines.append(f"  {emoji}  {r['bourbon']}{price}")

    return "\n".join(lines)


def build_discovery_embed(item: dict) -> discord.Embed:
    embed = discord.Embed(
        title="🆕  New Item Spotted",
        color=discord.Color.orange(),
        timestamp=datetime.now(timezone.utc),
    )
    embed.add_field(name="Item", value=item["name"], inline=False)
    embed.add_field(name="Warehouse", value=item["warehouse"], inline=True)
    if item.get("price"):
        embed.add_field(name="Price", value=item["price"], inline=True)
    embed.set_footer(text=f"Item #{item['item_number']} · first time seen at this location")
    return embed


def build_alert_embed(result: dict) -> discord.Embed:
    low = result["status"] == "LOW STOCK"
    embed = discord.Embed(
        title="⚠️  Low Stock" if low else "🥃  In Stock!",
        color=discord.Color.yellow() if low else discord.Color.green(),
        timestamp=datetime.now(timezone.utc),
    )
    embed.add_field(name="Bourbon", value=result["bourbon"], inline=False)
    embed.add_field(name="Warehouse", value=result["warehouse"], inline=True)
    if result.get("price"):
        embed.add_field(name="Price", value=result["price"], inline=True)
    if result.get("item_number"):
        embed.set_footer(text=f"Item #{result['item_number']}")
    return embed


# ---------------------------------------------------------------------------
# Bot
# ---------------------------------------------------------------------------

class BourbonBot(discord.Client):
    def __init__(self):
        intents = discord.Intents.default()
        super().__init__(intents=intents)
        self.tree = app_commands.CommandTree(self)

        self.config = load_config()
        self.whmod = get_whmod(self.config)
        self.concurrency = self.config.get("concurrency", 10)
        self.poll_interval = self.config.get("poll_interval", 300)

        raw_channel = os.environ.get("DISCORD_ALERT_CHANNEL_ID", "")
        self.alert_channel_id = int(raw_channel) if raw_channel.isdigit() else None

        raw_guild = os.environ.get("DISCORD_GUILD_ID", "")
        self.guild_id = int(raw_guild) if raw_guild.isdigit() else None

        self.state = load_state()
        self.last_poll: datetime | None = None

    async def setup_hook(self):
        if self.guild_id:
            guild = discord.Object(id=self.guild_id)
            # Deploy commands to the guild first, then wipe global commands so
            # old globally-synced runs don't leave duplicates in Discord.
            self.tree.copy_global_to(guild=guild)
            await self.tree.sync(guild=guild)
            self.tree.clear_commands(guild=None)
            await self.tree.sync()
            log.info(f"Slash commands synced to guild {self.guild_id} (instant)")
        else:
            await self.tree.sync()
            log.info("Slash commands synced globally (up to 1hr to propagate)")
        self.poller.change_interval(seconds=self.poll_interval)
        self.poller.start()

    async def on_ready(self):
        log.info(f"Logged in as {self.user}  (id={self.user.id})")
        log.info(f"Polling every {self.poll_interval}s  |  alert channel id={self.alert_channel_id}")

    # ------------------------------------------------------------------
    # Background poller
    # ------------------------------------------------------------------

    @tasks.loop(seconds=300)
    async def poller(self):
        try:
            await self._poll_and_alert()
        except Exception as exc:
            log.error(f"Poller error: {exc}", exc_info=True)

    @poller.before_loop
    async def _before_poller(self):
        await self.wait_until_ready()

    async def _poll_and_alert(self):
        self.config = load_config()
        self.whmod = get_whmod(self.config)
        if not self.whmod:
            log.warning("COSTCO_WHMOD not set — skipping poll. Set the env var and redeploy.")
            return
        warehouses = self.config["warehouses"]
        bourbons = self.config["bourbons"]
        log.info(f"Polling {len(bourbons)} bourbons × {len(warehouses)} warehouses …")

        results = await run_checks(warehouses, bourbons, self.whmod, self.concurrency)
        self.last_poll = datetime.now(timezone.utc)

        new_state: dict[str, str] = {}
        alerts: list[dict] = []

        for r in results:
            key = result_key(r)
            new_state[key] = r["status"]
            prev = self.state.get(key)
            if r["status"] in ALERT_STATUSES and prev not in ALERT_STATUSES:
                alerts.append(r)

        in_stock = sum(1 for v in new_state.values() if v == "IN STOCK")
        low = sum(1 for v in new_state.values() if v == "LOW STOCK")
        log.info(f"Poll done — {in_stock} in stock, {low} low, {len(alerts)} new alerts")

        if alerts and self.alert_channel_id:
            channel = self.get_channel(self.alert_channel_id)
            if channel:
                for r in alerts:
                    await channel.send(embed=build_alert_embed(r))
                    log.info(f"Alert: {r['bourbon']} @ {r['warehouse']} ({r['status']})")
            else:
                log.warning(f"Alert channel {self.alert_channel_id} not found")

        save_state(new_state)
        self.state = new_state

        # --- Discovery phase ---
        disc_cfg = self.config.get("discovery", {})
        if not disc_cfg.get("enabled", False):
            return

        search_terms = disc_cfg.get("search_terms", ["bourbon", "whiskey", "rye"])
        seen = load_seen()
        discoveries: list = []

        disc_results = await run_discovery(warehouses, search_terms, self.whmod, self.concurrency)

        for wh in warehouses:
            wh_id = str(wh["id"])
            wh_seen = seen.setdefault(wh_id, {})
            is_first_run = len(wh_seen) == 0

            for item in disc_results.get(wh["id"], []):
                num = str(item.get("itemNumber") or item.get("item_number") or "").strip()
                if not num:
                    continue

                name = (
                    item.get("itemDescription")
                    or item.get("description")
                    or item.get("name")
                    or "Unknown"
                ).strip()
                price_raw = item.get("sellPrice") or item.get("price") or item.get("listPrice")
                price = f"${price_raw:.2f}" if isinstance(price_raw, (int, float)) else str(price_raw or "")

                if num not in wh_seen:
                    wh_seen[num] = {
                        "name": name,
                        "first_seen": datetime.now(timezone.utc).isoformat(),
                        "price": price,
                    }
                    if not is_first_run:
                        discoveries.append({
                            "warehouse": wh["name"],
                            "item_number": num,
                            "name": name,
                            "price": price,
                        })

            if is_first_run and wh_seen:
                log.info(f"Discovery seed: {len(wh_seen)} items catalogued for {wh['name']} (no alerts on first run)")

        save_seen(seen)

        channel = self.get_channel(self.alert_channel_id) if self.alert_channel_id else None
        if discoveries and channel:
            for d in discoveries:
                await channel.send(embed=build_discovery_embed(d))
                log.info(f"Discovery: {d['name']} (#{d['item_number']}) @ {d['warehouse']}")

        log.info(f"Discovery done — {len(disc_results)} warehouses scanned, {len(discoveries)} new items")


# ---------------------------------------------------------------------------
# Client + command tree
# ---------------------------------------------------------------------------

client = BourbonBot()


@client.tree.command(name="check", description="Check Costco bourbon inventory right now")
@app_commands.describe(
    bourbon="Filter by bourbon name (partial match)",
    warehouse="Filter by warehouse name (partial match)",
    in_stock_only="Only show items currently in stock",
)
async def cmd_check(
    interaction: discord.Interaction,
    bourbon: str = None,
    warehouse: str = None,
    in_stock_only: bool = False,
):
    await interaction.response.defer(thinking=True)

    client.config = load_config()
    warehouses = client.config["warehouses"]
    bourbons = client.config["bourbons"]

    if warehouse:
        wf = warehouse.lower()
        warehouses = [w for w in warehouses if wf in w["name"].lower() or wf in str(w["id"])]
    if bourbon:
        bf = bourbon.lower()
        bourbons = [b for b in bourbons if bf in b["name"].lower()]

    if not warehouses or not bourbons:
        await interaction.followup.send("❌ No matching warehouses or bourbons in config.")
        return

    results = await run_checks(warehouses, bourbons, client.whmod, client.concurrency)

    if in_stock_only:
        results = [r for r in results if r["status"] in ALERT_STATUSES]

    if not results:
        await interaction.followup.send("Nothing in stock right now.")
        return

    checked_at = datetime.now().strftime("%Y-%m-%d %H:%M")
    in_stock = sum(1 for r in results if r["status"] == "IN STOCK")
    low = sum(1 for r in results if r["status"] == "LOW STOCK")

    summary_parts = [f"**{in_stock} in stock**"]
    if low:
        summary_parts.append(f"**{low} low**")
    summary_parts.append(f"{len(results)} checked · {checked_at}")
    summary = "  ·  ".join(summary_parts)

    block = format_results_block(results)
    full = f"{summary}\n```\n{block}\n```"

    # Discord message cap is 2000 chars; split if needed
    if len(full) <= 2000:
        await interaction.followup.send(full)
    else:
        await interaction.followup.send(summary)
        for chunk in [block[i : i + 1800] for i in range(0, len(block), 1800)]:
            await interaction.followup.send(f"```\n{chunk}\n```")


@client.tree.command(name="watchlist", description="Show monitored bourbons and warehouses")
async def cmd_watchlist(interaction: discord.Interaction):
    client.config = load_config()
    config = client.config
    warehouses = config["warehouses"]
    bourbons = config["bourbons"]

    wh_text = "\n".join(f"• {w['name']}  `#{w['id']}`" for w in warehouses)
    b_text = "\n".join(
        f"• {b['name']}" + (f"  `#{b['item_number']}`" if b.get("item_number") else "")
        for b in bourbons
    )

    embed = discord.Embed(title="🥃  Bourbon Watchlist", color=discord.Color.blue())
    embed.add_field(name=f"Warehouses ({len(warehouses)})", value=wh_text or "—", inline=False)
    # Split into chunks if list is long (Discord field limit: 1024 chars)
    chunk, chunks = "", []
    for line in b_text.split("\n"):
        if len(chunk) + len(line) + 1 > 1000:
            chunks.append(chunk)
            chunk = line
        else:
            chunk = f"{chunk}\n{line}" if chunk else line
    if chunk:
        chunks.append(chunk)
    for i, c in enumerate(chunks):
        label = f"Bourbons ({len(bourbons)})" if i == 0 else "​"  # zero-width space for continuation
        embed.add_field(name=label, value=c, inline=False)
    embed.set_footer(text=f"Polling every {client.poll_interval}s  ·  {datetime.now().strftime('%H:%M:%S')}  ·  host={socket.gethostname()}")

    await interaction.response.send_message(embed=embed)


@client.tree.command(name="status", description="Show bot status and in-stock summary")
async def cmd_status(interaction: discord.Interaction):
    config = client.config
    total = len(config["warehouses"]) * len(config["bourbons"])
    in_stock = sum(1 for v in client.state.values() if v == "IN STOCK")
    low = sum(1 for v in client.state.values() if v == "LOW STOCK")
    last = (
        client.last_poll.strftime("%Y-%m-%d %H:%M UTC")
        if client.last_poll
        else "not yet polled"
    )

    embed = discord.Embed(title="Bot Status", color=discord.Color.blurple())
    embed.add_field(name="Poll interval", value=f"{client.poll_interval}s", inline=True)
    embed.add_field(name="Checks per poll", value=str(total), inline=True)
    embed.add_field(name="Last poll", value=last, inline=True)
    embed.add_field(name="In stock", value=str(in_stock), inline=True)
    embed.add_field(name="Low stock", value=str(low), inline=True)
    if client.alert_channel_id:
        embed.add_field(name="Alert channel", value=f"<#{client.alert_channel_id}>", inline=True)

    await interaction.response.send_message(embed=embed)


# ---------------------------------------------------------------------------
# /help
# ---------------------------------------------------------------------------

@client.tree.command(name="help", description="How to use this bot")
async def cmd_help(interaction: discord.Interaction):
    embed = discord.Embed(
        title="🥃  Costco Bourbon Bot — How It Works",
        description=(
            "This bot watches Costco warehouses for rare and allocated bourbons. "
            "It checks inventory every 5 minutes and **automatically posts an alert here "
            "the moment a bottle shows up in stock** — you don't have to do anything.\n​"
        ),
        color=discord.Color.blue(),
    )

    embed.add_field(
        name="🔔  Automatic Alerts",
        value=(
            "When a bottle on the watchlist goes in stock, you'll see a **green alert** in this channel with the name, location, and price.\n"
            "A **yellow alert** means it's low stock — get there fast.\n"
            "An **orange alert** means a bottle showed up that wasn't on the watchlist at all — a surprise find.\n​"
        ),
        inline=False,
    )

    embed.add_field(
        name="📋  /watchlist",
        value=(
            "Shows every bourbon and Costco location currently being monitored.\n"
            "*Use this to see what the bot is watching for.*\n​"
        ),
        inline=False,
    )

    embed.add_field(
        name="🔍  /check",
        value=(
            "Runs an instant inventory check right now instead of waiting for the next automatic poll.\n"
            "**Examples:**\n"
            "`/check` — check everything\n"
            "`/check in_stock_only:True` — only show what's currently available\n"
            "`/check bourbon:pappy` — check only Pappy Van Winkle\n"
            "`/check warehouse:morena` — check only the Morena location\n​"
        ),
        inline=False,
    )

    embed.add_field(
        name="🏪  /warehouse add · /warehouse remove · /warehouse list",
        value=(
            "Add or remove a Costco location from monitoring.\n"
            "You'll need the warehouse's **ID number** (a 3–4 digit number Costco uses internally).\n"
            "**Examples:**\n"
            "`/warehouse add id:401 name:Morena San Diego`\n"
            "`/warehouse remove id:401`\n"
            "`/warehouse list` — see all locations currently being watched\n​"
        ),
        inline=False,
    )

    embed.add_field(
        name="📊  /status",
        value=(
            "Shows whether the bot is running, when it last checked, and how many bottles are currently in stock.\n​"
        ),
        inline=False,
    )

    embed.add_field(
        name="💡  Tips",
        value=(
            "• The bot checks every **5 minutes** — alerts are fast but not instant\n"
            "• Costco inventory changes quickly — if you get an alert, go soon\n"
            "• The bot watches for bottles even if it doesn't have an item number for them yet (discovery mode)\n"
            "• Bottles are limited 1 per member at most locations"
        ),
        inline=False,
    )

    embed.set_footer(text=f"Checking every {client.poll_interval // 60} min  ·  Questions? Ask in this server")

    await interaction.response.send_message(embed=embed)


# ---------------------------------------------------------------------------
# /warehouse command group
# ---------------------------------------------------------------------------

warehouse_group = app_commands.Group(name="warehouse", description="Manage warehouses to monitor")
client.tree.add_command(warehouse_group)


@warehouse_group.command(name="add", description="Add a Costco warehouse to monitor")
@app_commands.describe(
    id="Warehouse ID (numeric, e.g. 401)",
    name="Display name (e.g. Morena San Diego)",
)
async def cmd_warehouse_add(interaction: discord.Interaction, id: str, name: str):
    config = load_config()  # always read fresh from disk

    # Check for duplicate
    for w in config["warehouses"]:
        if str(w["id"]) == str(id):
            await interaction.response.send_message(
                f"❌ Warehouse `#{id}` ({w['name']}) is already in the list.", ephemeral=True
            )
            return

    config["warehouses"].append({"id": str(id), "name": name})
    save_config(config)
    client.config = load_config()

    await interaction.response.send_message(
        f"✅ Added **{name}** (`#{id}`) — {len(client.config['warehouses'])} warehouses now monitored."
    )
    log.info(f"Warehouse added: {name} (#{id})")


@warehouse_group.command(name="remove", description="Remove a warehouse from monitoring")
@app_commands.describe(id="Warehouse ID to remove (e.g. 401)")
async def cmd_warehouse_remove(interaction: discord.Interaction, id: str):
    config = load_config()  # always read fresh from disk
    before = len(config["warehouses"])
    config["warehouses"] = [w for w in config["warehouses"] if str(w["id"]) != str(id)]

    if len(config["warehouses"]) == before:
        await interaction.response.send_message(
            f"❌ No warehouse with ID `{id}` found. Use `/watchlist` to see current warehouses.",
            ephemeral=True,
        )
        return

    save_config(config)
    client.config = load_config()

    await interaction.response.send_message(
        f"✅ Removed warehouse `#{id}` — {len(client.config['warehouses'])} warehouses remaining."
    )
    log.info(f"Warehouse removed: #{id}")


@warehouse_group.command(name="list", description="List monitored warehouses")
async def cmd_warehouse_list(interaction: discord.Interaction):
    warehouses = client.config["warehouses"]
    if not warehouses:
        await interaction.response.send_message("No warehouses configured.", ephemeral=True)
        return

    lines = "\n".join(f"• **{w['name']}** — `#{w['id']}`" for w in warehouses)
    embed = discord.Embed(
        title=f"📦  Warehouses ({len(warehouses)})",
        description=lines,
        color=discord.Color.blue(),
    )
    await interaction.response.send_message(embed=embed)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    token = os.environ.get("DISCORD_BOT_TOKEN")
    if not token:
        raise SystemExit("DISCORD_BOT_TOKEN is not set — copy .env.example to .env and fill it in")

    _check_no_other_instances()

    # Exit cleanly when the terminal closes (SIGHUP) so the process doesn't
    # linger as an orphan after the shell session ends.
    signal.signal(signal.SIGHUP, lambda *_: sys.exit(0))

    try:
        client.run(token, log_handler=None)
    finally:
        _release_pid_lock()
