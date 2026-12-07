# Miami City Roleplay Bot

Discord Components V2 welcome, departure and private support tickets. All server IDs are configured in index.js. One open ticket per member across departments. Closing permanently deletes the channel; no transcript storage. Administrators can bypass Discord channel privacy.

## Setup
1. Create a Discord application and bot at https://discord.com/developers/applications . Enable Server Members Intent under Bot.
2. Invite the bot with the bot scope and View Channels, Send Messages, Read Message History, Manage Channels, Manage Roles (permission overwrites), Manage Messages / Pin Messages, Attach Files, Embed Links and Mention Everyone (for non-mentionable support roles) permissions. Ensure its role is appropriately positioned. Avoid Administrator when possible.
3. Railway: deploy this GitHub repo as one worker replica; set DISCORD_TOKEN in Variables. No public domain needed. Never commit your token.
4. Optional HTTPS banner URLs: WELCOME_BANNER_URL, LEAVE_BANNER_URL, SUPPORT_BANNER_URL, TICKET_BANNER_URL. Restart to apply. Without URLs, banners are omitted.
5. On startup the bot posts and pins the support panel or updates the existing pinned panel. Test all four ticket types, role notifications, private access and closing in Discord.

Local: Node 22+, npm install, copy .env.example to .env, set token, npm run check, npm start.
