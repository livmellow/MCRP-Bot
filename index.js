import 'dotenv/config';
import { Client, GatewayIntentBits, Events, ChannelType, PermissionFlagsBits as P, MessageFlags } from 'discord.js';
const ids={welcome:'1579242387790762155',leave:'1579242448788521090',verify:'1579241509482668194',panel:'1579288274651058208'};
const departments={
 management:{label:'Management',category:'1579493746519711806',roles:['1579214948419248238'],description:'Management inquiries and escalated concerns'},
 general:{label:'General',category:'1579493888257826917',roles:['1579217093025468456','1579217096917647400','1579218681324372049'],description:'General questions and community assistance'},
 ia:{label:'Internal Affairs',category:'1579493857534546061',roles:['1579214952898764861'],description:'Staff complaints and misconduct reports'},
 directive:{label:'Directive',category:'1579493817042735175',roles:['1579214659595010230','1579215402146463804'],description:'Executive leadership and confidential matters'}
};
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages]});
const pending=new Set();
const txt=content=>({type:10,content});
const sep=()=>({type:14,divider:true,spacing:1});
const row=(...components)=>({type:1,components});
const button=(custom_id,label,style=2,disabled=false)=>({type:2,custom_id,label,style,disabled});
const banner=key=>{const url=process.env[key];return url&&/^https:\/\//i.test(url)?[{type:12,items:[{media:{url}}]}]:[]};
const payload=(components,mentions={parse:[]})=>({flags:MessageFlags.IsComponentsV2,components:[{type:17,accent_color:0x173b59,components}],allowedMentions:mentions});
const panel=(title='Miami City Roleplay | Support',description='Welcome to Miami City Roleplay support! Select the appropriate department to open a private ticket.',image)=>payload([...(image?[{type:12,items:[{media:{url:image}}]}]:banner('SUPPORT_BANNER_URL')),txt('# '+title),txt(description),sep(),...Object.values(departments).map(d=>txt('**'+d.label+' Support**\n'+d.description)),sep(),row({type:3,custom_id:'mcrp:support:v1',placeholder:'Select a support department',min_values:1,max_values:1,options:Object.entries(departments).map(([value,d])=>({label:d.label+' Support',value,description:d.description}))}),txt('-# Miami City Roleplay • Support Services')]);
async function syncPanel(){
 const ch=await client.channels.fetch(ids.panel);
 if(!ch?.isTextBased())throw Error('Support channel unavailable');
 const pinnedResult=await ch.messages.fetchPins();
 const pinned=pinnedResult.items.map(p=>p.message);
 const isPanel=m=>m.author.id===client.user.id&&JSON.stringify(m.components).includes('mcrp:support:v1');
 const existing=pinned.find(isPanel);
 if(existing)return existing;
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found||await ch.send(panel());
 await msg.pin();
 return msg;
}
async function memberMessage(member,joined){
 const ch=await client.channels.fetch(joined?ids.welcome:ids.leave);
 if(!ch?.isTextBased()||ch.guildId!==member.guild.id)return;
 const body=joined?'Welcome to Miami City Roleplay (MCRP)!\n<@'+member.id+'>, get verified here: <#'+ids.verify+'>':'<@'+member.id+'> has left Miami City Roleplay. We wish you all the best.';
 await ch.send(payload([...banner(joined?'WELCOME_BANNER_URL':'LEAVE_BANNER_URL'),txt(joined?'# Welcome to Miami City Roleplay!':'# Goodbye from Miami City Roleplay'),txt(body),sep(),row(button('mcrp:count','Member Count: '+member.guild.memberCount,2,true))],{parse:[],users:joined?[member.id]:[]}));
}

const ticketInfo=ch=>ch?.topic?.match(/^mcrp-ticket:(\d+):(management|general|ia|directive)(?:\|close:(\d+):(\d+))?$/);
const baseTopic=m=>'mcrp-ticket:'+m[1]+':'+m[2];
const isStaff=(member,key)=>member.permissions.has(P.Administrator)||departments[key].roles.some(r=>member.roles.cache.has(r));
const closeLocks=new Set();
const commandDefinitions=[
 {name:'ticket',description:'Manage MCRP tickets',options:[
 {type:1,name:'add',description:'Add a member to this ticket',options:[{type:6,name:'user',description:'Member to add',required:true}]},
 {type:2,name:'panel',description:'Manage the support panel',options:[{type:1,name:'swap',description:'Replace the support panel design',options:[{type:3,name:'title',description:'New panel title',required:true,max_length:150},{type:3,name:'description',description:'New panel description',required:true,max_length:1800},{type:3,name:'banner',description:'Optional HTTPS banner image URL',max_length:500}]}]}
 ]},
 {name:'closerequest',description:'Request that the ticket owner confirm closure',options:[{type:4,name:'timer',description:'Auto-close after this many minutes without an owner response',min_value:1,max_value:10080}]}
];
async function handleCommand(i){
 if(!['ticket','closerequest'].includes(i.commandName))return;
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const member=await i.guild.members.fetch(i.user.id);
 if(i.commandName==='ticket'&&i.options.getSubcommandGroup(false)==='panel'){
 if(!member.permissions.has(P.Administrator)&&!member.permissions.has(P.ManageGuild))return i.editReply('Only server administrators or managers may swap the panel.');
 const image=i.options.getString('banner');
 if(image){try{if(new URL(image).protocol!=='https:')throw Error();}catch{return i.editReply('Use a valid HTTPS banner URL.');}}
 const msg=await syncPanel();
 if(msg.guildId!==i.guildId)return i.editReply('This is not the MCRP server.');
 await msg.edit(panel(i.options.getString('title',true),i.options.getString('description',true),image));
 return i.editReply('Support panel updated: '+msg.url);
 }
 const m=ticketInfo(i.channel);
 if(!m)return i.editReply('Use this command inside an MCRP ticket.');
 if(!isStaff(member,m[2]))return i.editReply('Only assigned ticket staff may use this command.');
 if(i.commandName==='ticket'){
 const user=i.options.getUser('user',true);
 if(user.bot)return i.editReply('Please select a human member.');
 await i.guild.members.fetch(user.id);
 await i.channel.permissionOverwrites.edit(user.id,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true,AttachFiles:true,EmbedLinks:true});
 await i.channel.send(payload([txt('**Member added**'),txt('<@'+user.id+'> has been added to this ticket by <@'+i.user.id+'>.')],{parse:[],users:[user.id]}));
 return i.editReply('Member added.');
 }
 const minutes=i.options.getInteger('timer');
 if(closeLocks.has(i.channelId))return i.editReply('Another closure action is in progress.');
 closeLocks.add(i.channelId);
 try{
 const ch=await i.guild.channels.fetch(i.channelId,{force:true});
 const current=ticketInfo(ch);
 if(!current)return i.editReply('Ticket not found.');
 if(current[3])return i.editReply('There is already an active close request.');
 const deadline=minutes?Date.now()+minutes*60000:0;
 const msg=await ch.send(payload([txt('# Ticket Closure Request'),txt('<@'+current[1]+'>, are you ready to close your ticket?'),txt(deadline?'This ticket will close automatically <t:'+Math.floor(deadline/1000)+':R> if you do not respond.':'Please confirm closure or select Keep Open.'),sep(),row(button('mcrp:request-accept','Confirm Close',4),button('mcrp:request-keep','Keep Open',2))],{parse:[],users:[current[1]]}));
 await ch.setTopic(baseTopic(current)+'|close:'+deadline+':'+msg.id);
 return i.editReply('Closure request sent.');
 }finally{closeLocks.delete(i.channelId);}
}
async function resolveRequest(ch,m,keep,reason){
 if(keep){
 await ch.setTopic(baseTopic(m));
 const msg=await ch.messages.fetch(m[4]).catch(()=>null);
 if(msg)await msg.edit(payload([txt('**Closure request cancelled**'),txt(reason)])).catch(console.error);
 }else await ch.delete(reason);
}
async function checkRequest(ch,ownerMessage){
 if(closeLocks.has(ch.id))return;
 closeLocks.add(ch.id);
 try{
 ch=await ch.guild.channels.fetch(ch.id,{force:true});
 const m=ticketInfo(ch);
 if(!m?.[3])return;
 if(ownerMessage&&ownerMessage.author.id===m[1]&&BigInt(ownerMessage.id)>BigInt(m[4]))return await resolveRequest(ch,m,true,'The ticket owner responded. Ticket remains open.');
 if(!Number(m[3])||Date.now()<Number(m[3]))return;
 // Inspect messages after the request, including replies while the bot was offline.
 const messages=await ch.messages.fetch({after:m[4],limit:100,cache:false});
 if(messages.some(msg=>msg.author.id===m[1])||messages.size>=100)return await resolveRequest(ch,m,true,'Activity detected or history exceeds the safe verification limit. Ticket remains open.');
 await resolveRequest(ch,m,false,'Close request expired without owner response');
 }finally{closeLocks.delete(ch.id);}
}
async function sweepRequests(){
 const panelChannel=await client.channels.fetch(ids.panel);
 if(!panelChannel?.guild)return;
 const channels=await panelChannel.guild.channels.fetch();
 for(const ch of channels.values())if(ticketInfo(ch)?.[3])await checkRequest(ch).catch(console.error);
}
client.on(Events.MessageCreate,msg=>{if(!msg.author.bot&&ticketInfo(msg.channel)?.[3])checkRequest(msg.channel,msg).catch(console.error);});

client.once(Events.ClientReady,async c=>{console.log('Online as '+c.user.tag);try{const p=await syncPanel();await p.guild.commands.set(commandDefinitions);console.log('Support panel and commands synchronized');await sweepRequests();setInterval(()=>sweepRequests().catch(console.error),30000).unref();}catch(e){console.error('Panel sync failed',e);}});
client.on(Events.GuildMemberAdd,m=>memberMessage(m,true).catch(console.error));
client.on(Events.GuildMemberRemove,m=>memberMessage(m,false).catch(console.error));
client.on(Events.InteractionCreate,async i=>{
 if(i.inGuild()&&i.isChatInputCommand()){try{await handleCommand(i);}catch(e){console.error(e);if(i.deferred||i.replied)await i.editReply('Command failed. Check bot permissions.').catch(console.error);else await i.reply({content:'Command failed.',flags:MessageFlags.Ephemeral}).catch(console.error);}return;}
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
 }else if(i.isButton()&&['mcrp:request-accept','mcrp:request-keep'].includes(i.customId)){
 await i.deferReply({flags:MessageFlags.Ephemeral});
 if(closeLocks.has(i.channelId))return i.editReply('Another closure action is in progress.');
 closeLocks.add(i.channelId);
 try{
 const ch=await i.guild.channels.fetch(i.channelId,{force:true});
 const m=ticketInfo(ch);
 if(!m?.[3]||m[4]!==i.message.id)return i.editReply('This close request is no longer active.');
 if(i.user.id!==m[1])return i.editReply('Only the ticket owner may respond to this request.');
 const keep=i.customId==='mcrp:request-keep';
 await i.editReply(keep?'Your ticket will remain open.':'Closing your ticket.');
 await resolveRequest(ch,m,keep,keep?'The ticket owner requested to keep it open.':'Ticket owner accepted closure');
 }finally{closeLocks.delete(i.channelId);}
 }else if(i.isButton()&&['mcrp:close','mcrp:confirm','mcrp:cancel'].includes(i.customId)){
 const match=ticketInfo(i.channel);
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
