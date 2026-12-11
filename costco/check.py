#!/usr/bin/env python3
"""
Costco Bourbon Inventory Checker
Polls Costco's internal mobile API for per-warehouse bourbon stock.

Usage:
    python check.py                        # check all from config.yaml
    python check.py --warehouse 847        # single warehouse
    python check.py --bourbon "buffalo"    # filter by name
    python check.py --watch                # poll on interval (config.yaml: poll_interval)
    python check.py --watch 60             # poll every 60 seconds

Requires COSTCO_WHMOD env var or auth.whmod in config.yaml (see SETUP.md).
"""

import argparse
import asyncio
import os
import sys
import time
from datetime import datetime
from pathlib import Path
from typing import Optional

import httpx
import yaml
from rich.console import Console
from rich.table import Table
from rich import box
from rich.live import Live
from rich.text import Text

SEARCH_URL = (
    "https://gdx-api-mobileapps.costco.com/consumer-mobile/core/warehouse-mode"
    "/v1/mobile/whmodebffservice/items"
)

console = Console()

_DATA_DIR   = Path(os.environ.get("DATA_DIR", Path(__file__).parent))
CONFIG_PATH = _DATA_DIR / "config.yaml"


def load_config() -> dict:
    if not CONFIG_PATH.exists():
        return {"warehouses": [], "bourbons": [], "concurrency": 10, "poll_interval": 300}
    with open(CONFIG_PATH) as f:
        return yaml.safe_load(f)


def get_whmod(config: dict) -> str:
    token = os.environ.get("COSTCO_WHMOD") or config.get("auth", {}).get("whmod", "")
    if not token:
        console.print(
            "[bold red]Error:[/] No auth token found.\n"
            "Set COSTCO_WHMOD env var or add auth.whmod to config.yaml.\n"
            "See SETUP.md to capture your token.",
            highlight=False,
        )
        sys.exit(1)
    return token


def build_headers(whmod: str) -> dict:
    return {
        "User-Agent": "device/Android",
        "whmod": whmod,
        "Cache-Control": "no-cache",
        "Content-Type": "application/json; charset=utf-8",
    }


def build_payload(warehouse_id: str, search_term: str) -> dict:
    return {
        "currentWarehouse": warehouse_id,
        "selectedWarehouse": warehouse_id,
        "searchTerm": search_term,
        "maxWhCount": "10",
        "sortField": "lastWeek",
        "sortDirection": "desc",
        "locale": "en_US",
        "relevance": 80,
        "validMember": True,
    }


def parse_inventory_status(item: dict) -> tuple[str, str]:
    """Return (status_label, rich_color) from an item record."""
    raw = (item.get("inventoryStatus") or item.get("itemInventoryStatus") or "").upper()
    # Normalize across possible field names and values in the API response
    if "IN" in raw and "STOCK" in raw:
        return "IN STOCK", "green"
    if "LOW" in raw:
        return "LOW STOCK", "yellow"
    if "OUT" in raw:
        return "OUT OF STOCK", "red"
    if raw:
        return raw, "white"
    # Some items are returned only when available — presence = in stock
    return "IN STOCK", "green"


async def check_one(
    client: httpx.AsyncClient,
    headers: dict,
    warehouse: dict,
    bourbon: dict,
    semaphore: asyncio.Semaphore,
) -> dict:
    """Check a single bourbon at a single warehouse. Returns a result dict."""
    search_term = bourbon.get("item_number") or bourbon["name"]
    async with semaphore:
        try:
            resp = await client.post(
                SEARCH_URL,
                headers=headers,
                json=build_payload(warehouse["id"], search_term),
                timeout=15.0,
            )
            resp.raise_for_status()
            data = resp.json()
        except httpx.HTTPStatusError as e:
            # 404 with HTML body = warehouse mode not currently active at this location
            if e.response.status_code == 404 and "text/html" in e.response.headers.get("content-type", ""):
                return {
                    "warehouse": warehouse["name"],
                    "bourbon": bourbon["name"],
                    "status": "WH MODE OFF",
                    "color": "dim",
                    "detail": "",
                    "price": "",
                }
            return {
                "warehouse": warehouse["name"],
                "bourbon": bourbon["name"],
                "status": "API ERROR",
                "color": "red",
                "detail": f"HTTP {e.response.status_code}",
                "price": "",
            }
        except Exception as e:
            return {
                "warehouse": warehouse["name"],
                "bourbon": bourbon["name"],
                "status": "ERROR",
                "color": "red",
                "detail": str(e)[:60],
                "price": "",
            }

    # Find the matching item in the response
    items = data.get("items") or data.get("itemList") or data.get("results") or []
    if isinstance(items, dict):
        items = items.get("item") or []

    target_num = str(bourbon.get("item_number", "")).strip()
    matched = None

    if target_num:
        # Prefer exact item number match
        for item in items:
            item_num = str(item.get("itemNumber") or item.get("item_number") or "").strip()
            if item_num == target_num:
                matched = item
                break

    if matched is None and items:
        # Fall back to first result (name search)
        matched = items[0]

    if matched is None:
        return {
            "warehouse": warehouse["name"],
            "bourbon": bourbon["name"],
            "status": "NOT FOUND",
            "color": "dim",
            "detail": "",
            "price": "",
        }

    status, color = parse_inventory_status(matched)
    price_raw = matched.get("sellPrice") or matched.get("price") or matched.get("listPrice")
    price = f"${price_raw:.2f}" if isinstance(price_raw, (int, float)) else str(price_raw or "")

    return {
        "warehouse": warehouse["name"],
        "bourbon": bourbon["name"],
        "item_number": str(matched.get("itemNumber") or bourbon.get("item_number") or ""),
        "status": status,
        "color": color,
        "price": price,
        "detail": "",
    }


async def run_checks(
    warehouses: list,
    bourbons: list,
    whmod: str,
    concurrency: int = 10,
) -> list:
    headers = build_headers(whmod)
    semaphore = asyncio.Semaphore(concurrency)
    async with httpx.AsyncClient(http2=True) as client:
        tasks = [
            check_one(client, headers, wh, bbn, semaphore)
            for wh in warehouses
            for bbn in bourbons
        ]
        results = await asyncio.gather(*tasks)
    return list(results)


async def discover_warehouse(
    client: httpx.AsyncClient,
    headers: dict,
    warehouse: dict,
    search_terms: list,
    semaphore: asyncio.Semaphore,
) -> list:
    """Search a warehouse broadly and return all unique items found across all terms."""
    seen_nums: set = set()
    found: list = []

    for term in search_terms:
        async with semaphore:
            try:
                resp = await client.post(
                    SEARCH_URL,
                    headers=headers,
                    json=build_payload(warehouse["id"], term),
                    timeout=15.0,
                )
                resp.raise_for_status()
                data = resp.json()
            except Exception:
                continue

        items = data.get("items") or data.get("itemList") or data.get("results") or []
        if isinstance(items, dict):
            items = items.get("item") or []

        for item in items:
            num = str(item.get("itemNumber") or item.get("item_number") or "").strip()
            if num and num not in seen_nums:
                seen_nums.add(num)
                found.append(item)

    return found


async def run_discovery(
    warehouses: list,
    search_terms: list,
    whmod: str,
    concurrency: int = 10,
) -> dict:
    """Return {warehouse_id: [item, ...]} for all unique items found by broad search."""
    headers = build_headers(whmod)
    semaphore = asyncio.Semaphore(concurrency)
    async with httpx.AsyncClient(http2=True) as client:
        tasks = [
            discover_warehouse(client, headers, wh, search_terms, semaphore)
            for wh in warehouses
        ]
        results = await asyncio.gather(*tasks)
    return {wh["id"]: items for wh, items in zip(warehouses, results)}


def render_table(results: list, checked_at: str) -> Table:
    table = Table(
        title=f"Costco Bourbon Inventory  ·  {checked_at}",
        box=box.ROUNDED,
        show_header=True,
        header_style="bold white",
    )
    table.add_column("Warehouse", style="cyan", no_wrap=True)
    table.add_column("Bourbon", style="white")
    table.add_column("Item #", style="dim", no_wrap=True)
    table.add_column("Status", no_wrap=True)
    table.add_column("Price", justify="right", no_wrap=True)

    # Sort: in-stock first, then by warehouse + bourbon name
    order = {"IN STOCK": 0, "LOW STOCK": 1, "OUT OF STOCK": 2, "NOT FOUND": 3}
    results.sort(key=lambda r: (order.get(r["status"], 4), r["warehouse"], r["bourbon"]))

    for r in results:
        status_text = Text(r["status"], style=f"bold {r['color']}")
        table.add_row(
            r["warehouse"],
            r["bourbon"],
            r.get("item_number", ""),
            status_text,
            r.get("price", ""),
        )

    return table


def filter_results(
    results: list,
    warehouse_filter: Optional[str],
    bourbon_filter: Optional[str],
) -> list:
    if warehouse_filter:
        wf = warehouse_filter.lower()
        results = [r for r in results if wf in r["warehouse"].lower() or wf in r.get("warehouse_id", "")]
    if bourbon_filter:
        bf = bourbon_filter.lower()
        results = [r for r in results if bf in r["bourbon"].lower()]
    return results


async def main():
    parser = argparse.ArgumentParser(description="Check Costco bourbon inventory.")
    parser.add_argument("--warehouse", "-w", help="Filter to warehouse ID or name substring")
    parser.add_argument("--bourbon", "-b", help="Filter to bourbon name substring")
    parser.add_argument(
        "--watch",
        "-W",
        nargs="?",
        const=True,
        metavar="SECONDS",
        help="Poll repeatedly. Optional interval in seconds (default from config).",
    )
    parser.add_argument("--in-stock-only", action="store_true", help="Only show in-stock items")
    args = parser.parse_args()

    config = load_config()
    whmod = get_whmod(config)
    concurrency = config.get("concurrency", 10)

    warehouses = config["warehouses"]
    bourbons = config["bourbons"]

    # Apply warehouse filter at config level if ID specified
    if args.warehouse:
        wf = args.warehouse.lower()
        filtered_wh = [w for w in warehouses if wf in str(w["id"]).lower() or wf in w["name"].lower()]
        if filtered_wh:
            warehouses = filtered_wh

    # Apply bourbon filter at config level
    if args.bourbon:
        bf = args.bourbon.lower()
        filtered_bbn = [b for b in bourbons if bf in b["name"].lower()]
        if filtered_bbn:
            bourbons = filtered_bbn

    poll_interval = config.get("poll_interval", 300)
    if args.watch and args.watch is not True:
        try:
            poll_interval = int(args.watch)
        except ValueError:
            pass

    watch_mode = args.watch is not None

    while True:
        checked_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        console.print(f"\n[dim]Checking {len(bourbons)} bourbons × {len(warehouses)} warehouses...[/]")
        t0 = time.monotonic()

        results = await run_checks(warehouses, bourbons, whmod, concurrency)

        elapsed = time.monotonic() - t0

        if args.in_stock_only:
            results = [r for r in results if r["status"] in ("IN STOCK", "LOW STOCK")]

        table = render_table(results, checked_at)
        console.print(table)

        in_stock = sum(1 for r in results if r["status"] == "IN STOCK")
        low = sum(1 for r in results if r["status"] == "LOW STOCK")
        console.print(
            f"[dim]Done in {elapsed:.1f}s — "
            f"[green]{in_stock} in stock[/]"
            + (f", [yellow]{low} low[/]" if low else "")
            + f" of {len(results)} checked[/dim]"
        )

        if not watch_mode:
            break

        console.print(f"[dim]Next check in {poll_interval}s — Ctrl+C to stop[/dim]")
        try:
            await asyncio.sleep(poll_interval)
        except asyncio.CancelledError:
            break


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        console.print("\n[dim]Stopped.[/dim]")
