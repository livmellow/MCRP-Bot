import 'dotenv/config';
import { Client, GatewayIntentBits, Events, ChannelType, PermissionFlagsBits as P, MessageFlags } from 'discord.js';
const ids={welcome:'1579242387790762155',leave:'1579242448788521090',verify:'1579241509482668194',panel:'1579288274651058208'};
const departments={
 management:{label:'Management',category:'1579493746519711806',roles:['1579214948419248238'],description:'Management inquiries and escalated concerns'},
 general:{label:'General',category:'1579493888257826917',roles:['1579217093025468456','1579217096917647400','1579218681324372049'],description:'General questions and community assistance'},
 ia:{label:'Internal Affairs',category:'1579493857534546061',roles:['1579214952898764861'],description:'Staff complaints and misconduct reports'},
 directive:{label:'Directive',category:'1579493817042735175',roles:['1579214659595010230','1579215402146463804'],description:'Executive leadership and confidential matters'}
};
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers]});
const pending=new Set();
const txt=content=>({type:10,content});
const sep=()=>({type:14,divider:true,spacing:1});
const row=(...components)=>({type:1,components});
const button=(custom_id,label,style=2,disabled=false)=>({type:2,custom_id,label,style,disabled});
const banner=key=>{const url=process.env[key];return url&&/^https:\/\//i.test(url)?[{type:12,items:[{media:{url}}]}]:[]};
const payload=(components,mentions={parse:[]})=>({flags:MessageFlags.IsComponentsV2,components:[{type:17,accent_color:0x173b59,components}],allowedMentions:mentions});
const panel=()=>payload([...banner('SUPPORT_BANNER_URL'),txt('# Miami City Roleplay | Support'),txt('Welcome to Miami City Roleplay support! Select the appropriate department to open a private ticket.'),sep(),...Object.values(departments).map(d=>txt('**'+d.label+' Support**\n'+d.description)),sep(),row({type:3,custom_id:'mcrp:support:v1',placeholder:'Select a support department',min_values:1,max_values:1,options:Object.entries(departments).map(([value,d])=>({label:d.label+' Support',value,description:d.description}))}),txt('-# Miami City Roleplay • Support Services')]);
async function syncPanel(){
 const ch=await client.channels.fetch(ids.panel);
 if(!ch?.isTextBased())throw Error('Support channel unavailable');
 const pinnedResult=await ch.messages.fetchPins();
 const pinned=pinnedResult.items.map(p=>p.message);
 const isPanel=m=>m.author.id===client.user.id&&JSON.stringify(m.components).includes('mcrp:support:v1');
 const existing=pinned.find(isPanel);
 if(existing){await existing.edit(panel());return;}
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found?await found.edit(panel()):await ch.send(panel());
 await msg.pin();
}
async function memberMessage(member,joined){
 const ch=await client.channels.fetch(joined?ids.welcome:ids.leave);
 if(!ch?.isTextBased()||ch.guildId!==member.guild.id)return;
 const body=joined?'Welcome to Miami City Roleplay (MCRP)!\n<@'+member.id+'>, get verified here: <#'+ids.verify+'>':'<@'+member.id+'> has left Miami City Roleplay. We wish you all the best.';
 await ch.send(payload([...banner(joined?'WELCOME_BANNER_URL':'LEAVE_BANNER_URL'),txt(joined?'# Welcome to Miami City Roleplay!':'# Goodbye from Miami City Roleplay'),txt(body),sep(),row(button('mcrp:count','Member Count: '+member.guild.memberCount,2,true))],{parse:[],users:joined?[member.id]:[]}));
}
client.once(Events.ClientReady,async c=>{console.log('Online as '+c.user.tag);try{await syncPanel();console.log('Support panel synchronized');}catch(e){console.error('Panel sync failed',e);}});
client.on(Events.GuildMemberAdd,m=>memberMessage(m,true).catch(console.error));
client.on(Events.GuildMemberRemove,m=>memberMessage(m,false).catch(console.error));
client.on(Events.InteractionCreate,async i=>{
 if(!i.inGuild()||(!i.isStringSelectMenu()&&!i.isButton())||!i.customId.startsWith('mcrp:'))return;
 try{
 if(i.isStringSelectMenu()&&i.customId==='mcrp:support:v1'){
 if(i.channelId!==ids.panel)return;
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const key=i.values[0],d=departments[key];if(!d)return i.editReply('Invalid department.');
 const lock=i.guildId+':'+i.user.id;
 if(pending.has(lock))return i.editReply('Your ticket is already being created.');
 pending.add(lock);
 try{
 const channels=await i.guild.channels.fetch();
 const existing=channels.find(c=>c?.type===ChannelType.GuildText&&c.topic?.startsWith('mcrp-ticket:'+i.user.id+':'));
 if(existing)return i.editReply('You already have an open ticket: <#'+existing.id+'>');
 const category=channels.get(d.category);
 if(category?.type!==ChannelType.GuildCategory)throw Error('Ticket category unavailable');
 const roles=await i.guild.roles.fetch();
 if(d.roles.some(r=>!roles.has(r)))throw Error('Configured support role unavailable');
 const allow=[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles,P.EmbedLinks];
 const ch=await i.guild.channels.create({name:(i.user.username.toLowerCase().replace(/[^a-z0-9_-]/g,'-').slice(0,65)||'user')+'-ticket-'+i.id,type:ChannelType.GuildText,parent:d.category,topic:'mcrp-ticket:'+i.user.id+':'+key,permissionOverwrites:[{id:i.guild.id,deny:[P.ViewChannel]},{id:i.user.id,allow},{id:client.user.id,allow:[...allow,P.ManageChannels,P.ManageMessages]},...d.roles.map(id=>({id,allow}))]});
 try{await ch.send(payload([...banner('TICKET_BANNER_URL'),txt('# '+d.label+' Support'),txt('<@'+i.user.id+'> • '+d.roles.map(r=>'<@&'+r+'>').join(' ')),sep(),txt('Thank you for contacting Miami City Roleplay. Please describe your issue in detail. A member of our team will assist you.'),row(button('mcrp:close','Close Ticket',4))],{parse:[],users:[i.user.id],roles:d.roles}));}catch(e){await ch.delete('Ticket setup failed').catch(console.error);throw e;}
 await i.editReply('Your private ticket is ready: <#'+ch.id+'>');
 }finally{pending.delete(lock);}
 }else if(i.isButton()&&['mcrp:close','mcrp:confirm','mcrp:cancel'].includes(i.customId)){
 const match=i.channel?.topic?.match(/^mcrp-ticket:(\d+):(management|general|ia|directive)$/);
 if(!match)return i.reply({content:'Not a ticket channel.',flags:MessageFlags.Ephemeral});
 const [,owner,key]=match;
 const member=await i.guild.members.fetch(i.user.id);
 if(i.user.id!==owner&&!member.permissions.has(P.Administrator)&&!departments[key].roles.some(r=>member.roles.cache.has(r)))return i.reply({content:'You cannot close this ticket.',flags:MessageFlags.Ephemeral});
 if(i.customId==='mcrp:close')return i.reply({content:'Close this ticket permanently? Messages will be deleted.',components:[row(button('mcrp:confirm','Confirm Close',4),button('mcrp:cancel','Cancel'))],flags:MessageFlags.Ephemeral});
 if(i.customId==='mcrp:cancel')return i.update({content:'Closure cancelled.',components:[]});
 await i.update({content:'Closing ticket…',components:[]});
 await i.channel.delete('Ticket closed by '+i.user.id);
 }
 }catch(e){console.error('Interaction failed',e);const msg='Something went wrong. Please contact MCRP staff.';if(i.deferred||i.replied)await i.followUp({content:msg,flags:MessageFlags.Ephemeral}).catch(console.error);else await i.reply({content:msg,flags:MessageFlags.Ephemeral}).catch(console.error);}
});
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{client.destroy();process.exit(0);});
if(!process.env.DISCORD_TOKEN){console.error('DISCORD_TOKEN is required');process.exit(1);}
client.login(process.env.DISCORD_TOKEN).catch(e=>{console.error('Discord login failed',e.message);process.exit(1);});
