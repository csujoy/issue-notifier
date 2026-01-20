# policy_aware_helpers_bot.py (helpers group fix)

import os, re, asyncio, datetime as dt
from dotenv import load_dotenv
import aiosqlite
import discord
from discord import app_commands
from apscheduler.schedulers.asyncio import AsyncIOScheduler

load_dotenv()

INTENTS = discord.Intents.default()
INTENTS.message_content = True
INTENTS.members = True
INTENTS.reactions = True

BOT = discord.Client(intents=INTENTS)
TREE = app_commands.CommandTree(BOT)

# -------- Config (env) --------
GUILD_ID = int(os.getenv("GUILD_ID"))
HELP_CHANNEL_IDS = {int(cid) for cid in os.getenv("HELP_CHANNEL_IDS","").split(",") if cid}
HELPER_ROLE = int(os.getenv("HELPER_ROLE_ID"))
HIT_ROLE = int(os.getenv("HIT_ROLE_ID"))
STAFF_ROLE = int(os.getenv("STAFF_ROLE_ID"))
SHOUTOUTS_CHANNEL_ID = int(os.getenv("SHOUTOUTS_CHANNEL_ID"))

# Tracking mode: OPT_OUT (default) or OPT_IN (require /helpers consent first)
TRACKING_MODE = os.getenv("TRACKING_MODE", "OPT_OUT").upper()  # "OPT_OUT" | "OPT_IN"

# Scoring / policy constants
INVITE_THRESHOLD = 30
PROMOTE_THRESHOLD_14D = 20
POSITIVE_EMOJIS = {"✅","🙌","❤️","👍"}
THANKS_REGEX = re.compile(r"\b(thanks|ty|thank\s?you|appreciate|lifesaver)\b", re.I)
RETENTION_DAYS = 35
DM_INVITE_COOLDOWN_DAYS = 14
MIN_ACCOUNT_AGE_DAYS = 7
PRIVACY_POLICY_VERSION = "2025-11-01"

DB_PATH = "helpers_policy.db"

def utcnow(): return dt.datetime.utcnow().replace(tzinfo=dt.timezone.utc)

def is_help_channel(channel_id:int) -> bool:
    return channel_id in HELP_CHANNEL_IDS

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.executescript("""
        PRAGMA journal_mode=WAL;

        CREATE TABLE IF NOT EXISTS events(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          user_id INTEGER NOT NULL,
          event_type TEXT NOT NULL,
          weight INTEGER NOT NULL,
          channel_id INTEGER,
          message_id INTEGER,
          other_user_id INTEGER,
          created_at TIMESTAMP NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_events_user_time ON events(user_id, created_at);

        CREATE TABLE IF NOT EXISTS nominations(
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          nominee_id INTEGER NOT NULL,
          nominator_id INTEGER NOT NULL,
          created_at TIMESTAMP NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_nominee_time ON nominations(nominee_id, created_at);

        CREATE TABLE IF NOT EXISTS privacy_consent(
          user_id INTEGER PRIMARY KEY,
          accepted_at TIMESTAMP NOT NULL,
          policy_version TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS opt_outs(
          user_id INTEGER PRIMARY KEY,
          opted_out_at TIMESTAMP NOT NULL
        );

        CREATE TABLE IF NOT EXISTS do_not_dm(
          user_id INTEGER PRIMARY KEY,
          enabled_at TIMESTAMP NOT NULL
        );

        CREATE TABLE IF NOT EXISTS dm_log(
          user_id INTEGER PRIMARY KEY,
          last_invite_at TIMESTAMP
        );

        CREATE TABLE IF NOT EXISTS trials(
          user_id INTEGER PRIMARY KEY,
          start_at TIMESTAMP NOT NULL
        );
        """)
        await db.commit()

async def user_opted_out(user_id:int) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT 1 FROM opt_outs WHERE user_id=?", (user_id,))
        return (await cur.fetchone()) is not None

async def user_do_not_dm(user_id:int) -> bool:
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT 1 FROM do_not_dm WHERE user_id=?", (user_id,))
        return (await cur.fetchone()) is not None

async def user_consented(user_id:int) -> bool:
    if TRACKING_MODE == "OPT_OUT":
        return True
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT 1 FROM privacy_consent WHERE user_id=?", (user_id,))
        return (await cur.fetchone()) is not None

async def record_event(user_id:int, etype:str, weight:int, channel_id:int=None, message_id:int=None, other_user_id:int=None):
    if await user_opted_out(user_id) or not await user_consented(user_id):
        return
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO events(user_id,event_type,weight,channel_id,message_id,other_user_id,created_at) VALUES(?,?,?,?,?,?,?)",
            (user_id, etype, weight, channel_id, message_id, other_user_id, utcnow())
        )
        await db.commit()

async def rolling_score(user_id:int, days:int=30) -> int:
    cutoff = utcnow() - dt.timedelta(days=days)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT COALESCE(SUM(weight),0) FROM events WHERE user_id=? AND created_at>=?", (user_id, cutoff))
        v = await cur.fetchone()
        return int(v[0] or 0)

async def purge_old_data():
    cutoff = utcnow() - dt.timedelta(days=RETENTION_DAYS)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM events WHERE created_at < ?", (cutoff,))
        await db.execute("DELETE FROM nominations WHERE created_at < ?", (cutoff,))
        await db.commit()

def account_age_ok(member:discord.Member) -> bool:
    if not member or not member.created_at: return False
    age_days = (utcnow() - member.created_at.replace(tzinfo=dt.timezone.utc)).days
    return age_days >= MIN_ACCOUNT_AGE_DAYS

@BOT.event
async def on_ready():
    await init_db()
    # Register the helpers group on startup
    TREE.add_command(helpers_group, guild=discord.Object(id=GUILD_ID))
    await TREE.sync(guild=discord.Object(id=GUILD_ID))
    # Schedulers
    scheduler = AsyncIOScheduler()
    scheduler.add_job(purge_old_data, "cron", hour=0, minute=15)
    scheduler.add_job(run_invite_checks, "interval", hours=4)
    scheduler.add_job(run_promotion_checks, "interval", hours=4)
    scheduler.add_job(weekly_shoutouts, "cron", day_of_week="sun", hour=4, minute=30)  # 10:00 IST
    scheduler.start()
    print(f"Logged in as {BOT.user}")

# ---------- Event handlers ----------

@BOT.event
async def on_message(message:discord.Message):
    if isinstance(message.channel, (discord.DMChannel, discord.GroupChannel)): return
    if message.author.bot: return
    if not is_help_channel(message.channel.id): return

    if message.reference and message.reference.resolved:
        parent = message.reference.resolved
        if parent.author.id != message.author.id:
            try:
                delta = (message.created_at - parent.created_at).total_seconds()
                weight = 3 if delta <= 900 else 2
            except Exception:
                weight = 2
            await record_event(message.author.id, "reply_help", weight,
                               channel_id=message.channel.id, message_id=message.id, other_user_id=parent.author.id)

    if THANKS_REGEX.search(message.content or ""):
        async for msg in message.channel.history(limit=20, before=message):
            if msg.author.id != message.author.id and not msg.author.bot and msg.reference:
                await record_event(msg.author.id, "thanks", 2,
                                   channel_id=message.channel.id, message_id=message.id, other_user_id=message.author.id)
                break

@BOT.event
async def on_raw_reaction_add(payload:discord.RawReactionActionEvent):
    if payload.guild_id is None: return
    emoji = str(payload.emoji)
    if emoji not in POSITIVE_EMOJIS: return
    guild = BOT.get_guild(payload.guild_id)
    channel = guild.get_channel(payload.channel_id)
    if channel is None or not is_help_channel(channel.id): return
    member = guild.get_member(payload.user_id)
    if not member or member.bot or not account_age_ok(member): return
    msg = await channel.fetch_message(payload.message_id)
    if msg.author.bot or msg.author.id == payload.user_id: return

    await record_event(msg.author.id, "positive_reaction", 1,
                       channel_id=channel.id, message_id=msg.id, other_user_id=payload.user_id)

# ---------- /nominate (standalone command) ----------
@app_commands.guilds(discord.Object(id=GUILD_ID))
@TREE.command(name="nominate", description="Nominate a helpful member")
@app_commands.describe(user="Member to nominate", reason="Why? (not stored; for moderators only if needed)")
async def nominate(interaction:discord.Interaction, user:discord.Member, reason:str=None):
    if user.bot:
        return await interaction.response.send_message("You can’t nominate a bot.", ephemeral=True)
    cutoff = utcnow() - dt.timedelta(days=30)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT COUNT(*) FROM nominations WHERE nominee_id=? AND nominator_id=? AND created_at>=?",
                               (user.id, interaction.user.id, cutoff))
        if (await cur.fetchone())[0] > 0:
            return await interaction.response.send_message("You nominated this person recently. Try again later.", ephemeral=True)
        await db.execute("INSERT INTO nominations(nominee_id,nominator_id,created_at) VALUES (?,?,?)",
                         (user.id, interaction.user.id, utcnow()))
        await db.commit()
    await record_event(user.id, "nomination", 8, channel_id=interaction.channel.id, other_user_id=interaction.user.id)
    await interaction.response.send_message(f"Thanks! {user.mention} received your nomination.", ephemeral=True)

# ---------- Helpers Group & Subcommands ----------

# Create a group instead of a plain command
helpers_group = app_commands.Group(name="helpers", description="Helpers utilities")

@helpers_group.command(name="privacy", description="View the privacy notice")
async def privacy(interaction:discord.Interaction):
    notice = (
        f"**Helper Program Privacy Notice (v{PRIVACY_POLICY_VERSION})**\n"
        "- We process *public* messages in whitelisted help channels to recognize community volunteers.\n"
        "- Data we store: your user ID, event type (e.g., reply/reaction/thanks/nomination), channel/message IDs, timestamps.\n"
        "- We DO NOT store message content.\n"
        f"- Retention: last {RETENTION_DAYS} days; older data is purged automatically.\n"
        "- Controls: `/helpers optout`, `/helpers delete_my_data`, `/helpers dndm on`.\n"
        f"- Mode: **{TRACKING_MODE}** (in OPT_IN mode, scoring starts after `/helpers consent`)."
    )
    await interaction.response.send_message(notice, ephemeral=True)

@helpers_group.command(name="consent", description="Opt in to helper scoring (OPT_IN mode)")
async def consent(interaction:discord.Interaction):
    if TRACKING_MODE != "OPT_IN":
        return await interaction.response.send_message("Consent isn’t required in OPT_OUT mode. Use `/helpers privacy` for details.", ephemeral=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("INSERT OR REPLACE INTO privacy_consent(user_id,accepted_at,policy_version) VALUES (?,?,?)",
                         (interaction.user.id, utcnow(), PRIVACY_POLICY_VERSION))
        await db.commit()
    await interaction.response.send_message("Thanks! Consent recorded. You’re now eligible for helper recognition in help channels.", ephemeral=True)

@helpers_group.command(name="optout", description="Opt out of helper scoring")
async def optout(interaction:discord.Interaction):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("INSERT OR REPLACE INTO opt_outs(user_id,opted_out_at) VALUES (?,?)", (interaction.user.id, utcnow()))
        await db.execute("DELETE FROM events WHERE user_id=?", (interaction.user.id,))
        await db.execute("DELETE FROM nominations WHERE nominee_id=? OR nominator_id=?", (interaction.user.id, interaction.user.id))
        await db.commit()
    await interaction.response.send_message("You’ve been opted out and your helper data was deleted.", ephemeral=True)

@helpers_group.command(name="mydata", description="See your current 30-day helper score")
async def mydata(interaction:discord.Interaction):
    score = await rolling_score(interaction.user.id, 30)
    await interaction.response.send_message(f"Your 30-day helper score: `{score}`. Use `/helpers delete_my_data` to erase it.", ephemeral=True)

@helpers_group.command(name="delete_my_data", description="Delete your data and opt out")
async def delete_my_data(interaction:discord.Interaction):
    await optout.callback(interaction)

@helpers_group.command(name="dndm", description="Toggle Do-Not-DM for helper invites")
@app_commands.describe(state="on/off")
async def dndm(interaction:discord.Interaction, state:str):
    state = state.lower().strip()
    async with aiosqlite.connect(DB_PATH) as db:
        if state == "on":
            await db.execute("INSERT OR REPLACE INTO do_not_dm(user_id,enabled_at) VALUES (?,?)", (interaction.user.id, utcnow()))
            await db.commit()
            msg = "Do-Not-DM is **ON**. You will not receive helper invite DMs."
        elif state == "off":
            await db.execute("DELETE FROM do_not_dm WHERE user_id=?", (interaction.user.id,))
            await db.commit()
            msg = "Do-Not-DM is **OFF**. You may receive helper invite DMs if eligible."
        else:
            msg = "Please specify `on` or `off`."
    await interaction.response.send_message(msg, ephemeral=True)

@helpers_group.command(name="leaderboard", description="Top helpers")
@app_commands.describe(days="Number of days (7 or 30)")
async def leaderboard(interaction:discord.Interaction, days:int=30):
    cutoff = utcnow() - dt.timedelta(days=days)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("""
            SELECT user_id, SUM(weight) as s
            FROM events WHERE created_at>=?
            GROUP BY user_id ORDER BY s DESC LIMIT 10
        """, (cutoff,))
        rows = await cur.fetchall()
    lines = []
    for rank,(uid,score) in enumerate(rows, start=1):
        member = interaction.guild.get_member(uid) or await interaction.guild.fetch_member(uid)
        lines.append(f"**{rank}.** {member.mention if member else uid} — `{score}`")
    await interaction.response.send_message(f"**Top Helpers (last {days} days)**\n" + ("\n".join(lines) if lines else "No data yet."))

@helpers_group.command(name="score", description="Show a member’s helper score")
async def score_cmd(interaction:discord.Interaction, user:discord.Member):
    score = await rolling_score(user.id, 30)
    await interaction.response.send_message(f"{user.mention} — 30-day score: `{score}`", ephemeral=True)

@helpers_group.command(name="review", description="Candidates near threshold (staff only)")
async def review(interaction:discord.Interaction):
    if not any(r.id == STAFF_ROLE for r in interaction.user.roles):
        return await interaction.response.send_message("Staff only.", ephemeral=True)
    cutoff = utcnow() - dt.timedelta(days=30)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("""
            SELECT user_id, SUM(weight) as s
            FROM events WHERE created_at>=?
            GROUP BY user_id HAVING s >= ?-5 AND s < ?
            ORDER BY s DESC LIMIT 20
        """, (cutoff, INVITE_THRESHOLD, INVITE_THRESHOLD))
        rows = await cur.fetchall()
    out = []
    for uid,score in rows:
        opted = await user_opted_out(uid)
        consented = await user_consented(uid)
        flags = []
        if opted: flags.append("OPTED-OUT")
        if TRACKING_MODE=="OPT_IN" and not consented: flags.append("NO-CONSENT")
        line = f"{uid} — score {score}" + (f" — {' / '.join(flags)}" if flags else "")
        out.append(line)
    await interaction.response.send_message("**Near-threshold candidates:**\n" + ("\n".join(out) if out else "None"), ephemeral=True)

# ---- Utility: disclosure text & pinning ----

async def _disclosure_text():
    return (
        f"**Helper Recognition Bot — Transparency**\n"
        f"This channel participates in helper recognition. We process *public* activity here to find community volunteers.\n"
        f"Stored data: user ID, event type, channel/message IDs, timestamps (no message content). Retention: {RETENTION_DAYS} days.\n"
        f"Controls: `/helpers privacy`, `/helpers optout`, `/helpers delete_my_data`, `/helpers dndm on`.\n"
        f"Mode: **{TRACKING_MODE}**."
    )

@helpers_group.command(name="pin_disclosure", description="Post & pin the disclosure in all help channels (staff only)")
async def pin_disclosure(interaction:discord.Interaction):
    if not any(r.id == STAFF_ROLE for r in interaction.user.roles):
        return await interaction.response.send_message("Staff only.", ephemeral=True)
    guild = interaction.guild
    text = await _disclosure_text()
    ok, failed = [], []
    for cid in HELP_CHANNEL_IDS:
        ch = guild.get_channel(cid)
        if not ch:
            failed.append((cid, "not found"))
            continue
        try:
            msg = await ch.send(text)
            try:
                await msg.pin()
            except discord.Forbidden:
                pass
            ok.append(cid)
        except Exception as e:
            failed.append((cid, str(e)))
    summary = f"Pinned in: {ok}\nFailed: {failed}" if failed else f"Pinned in: {ok}"
    await interaction.response.send_message(summary, ephemeral=True)

# ---------- Jobs: invites, promotions, shoutouts ----------

async def can_dm_invite(user_id:int) -> bool:
    if await user_do_not_dm(user_id): return False
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT last_invite_at FROM dm_log WHERE user_id=?", (user_id,))
        row = await cur.fetchone()
    if not row or not row[0]: return True
    last = dt.datetime.fromisoformat(row[0])
    return (utcnow() - last).days >= DM_INVITE_COOLDOWN_DAYS

async def mark_invited(user_id:int):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("INSERT OR REPLACE INTO dm_log(user_id,last_invite_at) VALUES (?,?)", (user_id, utcnow().isoformat()))
        await db.commit()

async def run_invite_checks():
    guild = BOT.get_guild(GUILD_ID)
    if not guild: return
    cutoff = utcnow() - dt.timedelta(days=30)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("""
            SELECT user_id, SUM(weight) as s
            FROM events WHERE created_at>=?
            GROUP BY user_id HAVING s >= ? ORDER BY s DESC
        """, (cutoff, INVITE_THRESHOLD))
        rows = await cur.fetchall()

    for uid,score in rows:
        member = guild.get_member(uid) or await guild.fetch_member(uid)
        if not member: continue
        roles = {r.id for r in member.roles}
        if HELPER_ROLE in roles or HIT_ROLE in roles: continue
        if await user_opted_out(uid): continue
        if TRACKING_MODE=="OPT_IN" and not await user_consented(uid): continue
        if not await can_dm_invite(uid): continue

        try:
            view = discord.ui.View(timeout=None)
            async def accept_callback(interaction:discord.Interaction):
                if interaction.user.id != uid:
                    return await interaction.response.send_message("This invite isn’t for you.", ephemeral=True)
                await interaction.user.add_roles(guild.get_role(HIT_ROLE), reason="Helper trial")
                async with aiosqlite.connect(DB_PATH) as db:
                    await db.execute("INSERT OR REPLACE INTO trials(user_id,start_at) VALUES (?,?)", (uid, utcnow()))
                    await db.commit()
                await interaction.response.edit_message(content="Welcome! You now have **Helper-in-Training** for 14 days.", view=None)

            btn = discord.ui.Button(label="Accept & Join HiT", style=discord.ButtonStyle.success)
            btn.callback = accept_callback
            view.add_item(btn)

            await member.send(
                "You’ve been super helpful in our help channels.\n"
                f"**Score (last 30d): {score}**\n"
                "Want to join our **Helper-in-Training** program for 14 days?\n"
                "• We’ll show a badge and invite you to the private lounge.\n"
                "• You can opt out any time.\n"
                "• See `/helpers privacy` for details.",
                view=view
            )
            await mark_invited(uid)
        except discord.Forbidden:
            pass

async def run_promotion_checks():
    guild = BOT.get_guild(GUILD_ID)
    if not guild: return
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("SELECT user_id, start_at FROM trials")
        trials = await cur.fetchall()
    for uid, start_at in trials:
        member = guild.get_member(uid) or await guild.fetch_member(uid)
        if not member: continue
        s14 = await rolling_score(uid, 14)
        if s14 >= PROMOTE_THRESHOLD_14D:
            await member.add_roles(guild.get_role(HELPER_ROLE), reason="Promoted to Helper")
            await member.remove_roles(guild.get_role(HIT_ROLE), reason="Completed trial")
            async with aiosqlite.connect(DB_PATH) as db:
                await db.execute("DELETE FROM trials WHERE user_id=?", (uid,))
                await db.commit()
            try: await member.send("🎉 Congrats! You’ve been promoted to **Helper**. Welcome to the lounge!")
            except: pass

async def weekly_shoutouts():
    guild = BOT.get_guild(GUILD_ID)
    channel = guild.get_channel(SHOUTOUTS_CHANNEL_ID)
    if not channel: return
    cutoff = utcnow() - dt.timedelta(days=7)
    async with aiosqlite.connect(DB_PATH) as db:
        cur = await db.execute("""
            SELECT user_id, SUM(weight) as s
            FROM events WHERE created_at>=?
            GROUP BY user_id ORDER BY s DESC LIMIT 10
        """, (cutoff,))
        rows = await cur.fetchall()
    if not rows: return
    lines = []
    for rank,(uid,score) in enumerate(rows, start=1):
        member = guild.get_member(uid) or await guild.fetch_member(uid)
        if not member: continue
        lines.append(f"**{rank}.** {member.mention} — `{score}`")
    await channel.send("**Weekly Helper Shoutouts (last 7 days)**\n" + "\n".join(lines))

# ---------- Run ----------
BOT.run(os.getenv("DISCORD_TOKEN"))
