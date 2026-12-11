import 'dotenv/config';
import { Client, GatewayIntentBits, Events, ChannelType, PermissionFlagsBits as P, MessageFlags } from 'discord.js';
const ids={welcome:'1579242387790762155',leave:'1579242448788521090',verify:'1579241509482668194',panel:'1579288274651058208'};
const departments={
 management:{label:'Management',category:'1579493746519711806',roles:['1579214948419248238'],description:'Management inquiries and escalated concerns'},
 general:{label:'General',category:'1579493888257826917',roles:['1579217093025468456','1579217096917647400','1579218681324372049'],description:'General questions and community assistance'},
 ia:{label:'Internal Affairs',category:'1579493857534546061',roles:['1579214952898764861'],description:'Official investigations and misconduct reports'},
 directive:{label:'Directive',category:'1579493817042735175',roles:['1579214659595010230','1579215402146463804'],description:'Official partnerships, purchase claims and serious concerns'}
};
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent]});
const pending=new Set();
const txt=content=>({type:10,content});
const sep=()=>({type:14,divider:true,spacing:1});
const row=(...components)=>({type:1,components});
const button=(custom_id,label,style=2,disabled=false)=>({type:2,custom_id,label,style,disabled});
const banner=key=>{const url=process.env[key];return url&&/^https:\/\//i.test(url)?[{type:12,items:[{media:{url}}]}]:[]};
const payload=(components,mentions={parse:[]})=>({flags:MessageFlags.IsComponentsV2,components:[{type:17,accent_color:0x173b59,components}],allowedMentions:mentions});
const panel=()=>payload([...banner('SUPPORT_BANNER_URL'),txt('# ━━ MIAMI CITY ROLEPLAY'),txt('**\u006001\u0060 ┃ __Community Support__**'),txt('-# ᴀꜱꜱɪꜱᴛᴀɴᴄᴇ • ᴘʀᴏꜰᴇꜱꜱɪᴏɴᴀʟɪꜱᴍ'),sep(),txt('> Welcome to **Miami City Roleplay Support**. Our team is here to assist you with questions, concerns and official enquiries. Select the appropriate department below to create a private ticket.'),sep(),txt('**\u006002\u0060 ┃ Support Departments**'),...['general','management','ia','directive'].map(key=>{const d=departments[key];return txt('**'+d.label+(key==='ia'?'':' Support')+'**\n↳ '+d.description+'.');}),sep(),txt('**\u006003\u0060 ┃ Before Opening a Ticket**'),txt('↳ Select the department that best matches your enquiry.\n↳ Provide relevant details and supporting evidence where applicable.\n↳ Remain patient and avoid unnecessary staff mentions.'),txt('-# Tickets are archived in restricted staff logs when closed.'),row({type:3,custom_id:'mcrp:support:v1',placeholder:'Select a support department',min_values:1,max_values:1,options:Object.entries(departments).map(([value,d])=>({label:d.label+(value==='ia'?'':' Support'),value,description:d.description}))}),sep(),txt('-# Miami City Roleplay • Support Services\n-# © Miami City Roleplay — All Rights Reserved.')]);
async function refreshSupportDescriptions(msg){
 await msg.edit(panel());
 return msg;
}
async function syncPanel(){
 const ch=await client.channels.fetch(ids.panel);
 if(!ch?.isTextBased())throw Error('Support channel unavailable');
 const pinnedResult=await ch.messages.fetchPins();
 const pinned=pinnedResult.items.map(p=>p.message);
 const isPanel=m=>m.author.id===client.user.id&&JSON.stringify(m.components).includes('mcrp:support:v1');
 const existing=pinned.find(isPanel);
 if(existing)return refreshSupportDescriptions(existing);
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found?await refreshSupportDescriptions(found):await ch.send(panel());
 await msg.pin();
 return msg;
}
async function memberMessage(member,joined){
 const ch=await client.channels.fetch(joined?ids.welcome:ids.leave);
 if(!ch?.isTextBased()||ch.guildId!==member.guild.id)return;
 const count=member.guild.memberCount;
 const suffix=count%100>=11&&count%100<=13?'th':({1:'st',2:'nd',3:'rd'}[count%10]||'th');
 const body=joined?'>>> Welcome <@'+member.id+'> to **MCRP**! We’re excited to have you here.\n\nMake sure to verify here: <#'+ids.verify+'>':'>>> <@'+member.id+'> has left **MCRP**.\n\nThank you for being part of our community. We wish you all the best!';
 await ch.send({content:body,components:[row(button('mcrp:count',joined?'You are our '+count+suffix+' member!':'Member Count: '+count,2,true))],allowedMentions:{parse:[],users:joined?[member.id]:[]}});
}

const ticketInfo=ch=>ch?.topic?.match(/^mcrp-ticket:(\d+):(management|general|ia|directive)(?:\|close:(\d+):(\d+))?$/);
const baseTopic=m=>'mcrp-ticket:'+m[1]+':'+m[2];
const isStaff=(member,key)=>member.permissions.has(P.Administrator)||departments[key].roles.some(r=>member.roles.cache.has(r));
const closeLocks=new Set();

const personnel={
 promote:{channel:'1579318493675913328',roles:['1579214659595010230','1579215402146463804']},
 infract:{channel:'1579318880927752213',roles:['1579214952898764861','1579214948419248238','1579214659595010230','1579215402146463804']}
};
const personnelCommands=[
 {name:'promote',description:'Record and announce a staff promotion',options:[{type:6,name:'user',description:'Staff member being promoted',required:true},{type:8,name:'rank',description:'New rank',required:true},{type:3,name:'reason',description:'Reason for promotion',max_length:1000}]},
 {name:'infract',description:'Issue and record a staff infraction',options:[{type:6,name:'user',description:'Staff member receiving the infraction',required:true},{type:3,name:'type',description:'Infraction type',required:true,choices:[{name:'Verbal Warning',value:'Verbal Warning'},{name:'Written Warning',value:'Written Warning'},{name:'Strike',value:'Strike'},{name:'Suspension',value:'Suspension'},{name:'Demotion',value:'Demotion'},{name:'Termination',value:'Termination'}]},{type:3,name:'reason',description:'Reason for the infraction',required:true,max_length:1500},{type:3,name:'evidence',description:'Optional evidence or reference',max_length:500}]},
 {name:'history',description:'Privately view promotion history',options:[{type:6,name:'user',description:'Member whose promotion history to view',required:false}]},
 {name:'histroy',description:'Privately view promotion history',options:[{type:6,name:'user',description:'Member whose promotion history to view',required:false}]}
];
async function handlePersonnel(i){
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const history=['history','histroy'].includes(i.commandName);
 const cfg=personnel[history?'promote':i.commandName];
 const ch=await client.channels.fetch(cfg.channel);
 if(!ch?.isTextBased()||ch.guildId!==i.guildId)return i.editReply('Personnel channel unavailable in this server.');
 if(history){
 const target=i.options.getUser('user')||i.user;
 const hits=[];let before;let scanned=0;let exhausted=false;
 while(scanned<2000&&hits.length<20){
 const batch=await ch.messages.fetch({limit:100,...(before?{before}:{}),cache:false});
 if(!batch.size){exhausted=true;break;}
 scanned+=batch.size;
 for(const msg of batch.values()){
 if(msg.author.id!==client.user.id)continue;
 const fields=msg.components.flatMap(c=>c.components??[]).filter(c=>c.type===10).map(c=>c.content);
 if(fields.includes('**Member:** <@'+target.id+'>')&&fields.includes('# Staff Promotion'))hits.push({msg,fields});
 if(hits.length>=20)break;
 }
 before=batch.last().id;
 if(batch.size<100){exhausted=true;break;}
 }
 const lines=hits.map(({msg,fields})=>fields.find(t=>t.startsWith('**New rank:**'))+' • <t:'+Math.floor(msg.createdTimestamp/1000)+':d> • '+fields.find(t=>t.startsWith('**Signed:**')));
 const summary=lines.length?lines.join('\n\n'):'No matching promotions found in the scanned records.';
 return i.editReply({...payload([txt('# Promotion History'),txt('**Member:** <@'+target.id+'>'),txt(summary.slice(0,3600)),txt('-# '+(exhausted&&hits.length<20?'Available channel records searched.':'Showing up to 20 recent matches from up to 2,000 messages.') )]),flags:MessageFlags.IsComponentsV2});
 }
 const issuer=await i.guild.members.fetch(i.user.id);
 if(!cfg.roles.some(r=>issuer.roles.cache.has(r)))return i.editReply('You do not have an authorized personnel role.');
 const user=i.options.getUser('user',true);
 if(user.bot||user.id===i.user.id)return i.editReply('Choose another human member.');
 await i.guild.members.fetch(user.id);
 const promotion=i.commandName==='promote';
 const rank=promotion?i.options.getRole('rank',true):null;
 if(rank&&(rank.id===i.guild.id||rank.managed))return i.editReply('Choose a valid staff rank.');
 const reason=i.options.getString('reason')||'Not specified';
 const fields=[txt(promotion?'# Staff Promotion':'# Staff Infraction'),txt('**Member:** <@'+user.id+'>'),sep(),txt(promotion?'**New rank:** <@&'+rank.id+'>':'**Infraction:** '+i.options.getString('type',true)),txt('**Reason:** '+reason)];
 const evidence=i.options.getString('evidence');
 if(evidence)fields.push(txt('**Evidence:** '+evidence));
 fields.push(sep(),txt('**Signed:** <@'+i.user.id+'>'),txt('-# Miami City Roleplay • Personnel Management'));
 const msg=await ch.send(payload([...banner(promotion?'PROMOTION_BANNER_URL':'INFRACTION_BANNER_URL'),...fields],{parse:[],users:[user.id]}));
 return i.editReply((promotion?'Promotion':'Infraction')+' recorded: '+msg.url);
}


const sessionChannel='1579287731127722117';

const voteLocks=new Set();
const votePayload=(goal,voters,host,closed=false,ping=false,code='')=>{
 const count=voters.length,done=count>=goal;
 const bar='█'.repeat(Math.min(10,Math.floor(count/goal*10)))+'░'.repeat(Math.max(0,10-Math.floor(count/goal*10)));
 const parts=[...banner('SESSION_VOTE_BANNER_URL'),txt('# Session Voting'),txt('Interested in joining an ER:LC session? Cast your vote below to show your availability.'),sep(),txt('**Votes:** '+count+' / '+goal+'\n'+bar+' • '+Math.min(100,Math.floor(count/goal*100))+'%'),txt('**Hosted by:** <@'+host+'>'),txt(done?'**Vote goal reached!** Session startup has been triggered.':closed?'**Voting closed.**':'-# One vote per member. Click again to withdraw.'),row(button('mcrp:sessionvote:'+goal+':'+host,done?'Goal reached':'Vote / Withdraw',done?3:1,done||closed)),txt('-# Miami City Roleplay • Session Management')];
 if(ping)parts.unshift(txt('<@&1579220217437884456>'));
 const data=payload(parts,{parse:[],roles:ping?['1579220217437884456']:[]});
 // Keep a durable ballot record in a spoiler text display; Discord messages survive restarts.
 parts.push(txt('-# ||Ballots: '+(voters.join(',')||'none')+'||'));
 if(code)parts.push(txt('-# ||Session code: '+encodeURIComponent(code)+'||'));
 data.components[0].accent_color=done?0x22a06b:0x173b59;
 return data;
};
async function handleVote(i){
 await i.deferReply({flags:MessageFlags.Ephemeral});
 if(i.channelId!==sessionChannel||i.message.author.id!==client.user.id)return i.editReply('Invalid vote.');
 if(voteLocks.has(i.message.id))return i.editReply('Another vote is being processed. Try again.');
 voteLocks.add(i.message.id);
 try{
 const msg=await i.channel.messages.fetch({message:i.message.id,force:true});
 const [,,goalStr,host]=i.customId.split(':');
 const goal=Number(goalStr);
 const components=msg.components.flatMap(c=>c.components??[]);
 const control=components.flatMap(c=>c.components??[]).find(c=>c.customId===i.customId);
 if(!control||control.disabled)return i.editReply('Voting has ended.');
 const record=components.find(c=>c.type===10&&c.content.startsWith('-# ||Ballots: '));
 const match=record?.content.match(/^-\# \|\|Ballots: (none|\d+(?:,\d+)*)\|\|$/);
 if(!match)return i.editReply('Voting record unavailable.');
 const voters=match[1]==='none'?[]:match[1].split(',');
 const had=voters.includes(i.user.id);
 const next=had?voters.filter(v=>v!==i.user.id):[...voters,i.user.id];
 const codeRecord=components.find(c=>c.type===10&&c.content.startsWith('-# ||Session code: '));
 const code=codeRecord?decodeURIComponent(codeRecord.content.slice('-# ||Session code: '.length,-2)):process.env.ERLC_SESSION_CODE;
 if(next.length>=goal&&!code)return i.editReply('No session code configured for this vote. Ask staff to create a new vote.');
 if(next.length>=goal){
 const start=await i.channel.send({...sessionPayload('start',host,code),nonce:msg.id,enforceNonce:true});
 await msg.edit(votePayload(goal,next,host,false,false,code));
 }else await msg.edit(votePayload(goal,next,host,false,false,code));
 await i.editReply(had?'Your vote was withdrawn.':'Your vote was counted.');
 }finally{voteLocks.delete(i.message.id);}
}

const sessionCommand={name:'session',description:'Manage ER:LC session announcements',options:[
 {type:1,name:'vote',description:'Open session voting',options:[{type:4,name:'votes',description:'Number of votes required (default 8)',required:false,min_value:1,max_value:80},{type:3,name:'code',description:'Server code for automatic startup',required:false,max_length:50}]},
 {type:1,name:'start',description:'Announce a session starting',options:[{type:3,name:'code',description:'ER:LC private server session code',required:true,max_length:50}]},
 {type:1,name:'stop',description:'Announce that the session has ended'},
 {type:1,name:'low',description:'Announce low player count'},
 {type:1,name:'full',description:'Announce that the server is full'}
]};
async function handleSession(i){
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const member=await i.guild.members.fetch(i.user.id);
 if(!Object.values(departments).some(d=>d.roles.some(r=>member.roles.cache.has(r))))return i.editReply('Only authorized MCRP staff may announce sessions.');
 const ch=await client.channels.fetch(sessionChannel);
 if(!ch?.isTextBased()||ch.guildId!==i.guildId)return i.editReply('Session channel unavailable.');
 const action=i.options.getSubcommand();
 if(action==='vote'){const code=i.options.getString('code')||process.env.ERLC_SESSION_CODE;if(!code||! /^[A-Za-z0-9_-]{1,50}$/.test(code))return i.editReply('Supply a valid server code or configure ERLC_SESSION_CODE.');const msg=await ch.send(votePayload(i.options.getInteger('votes')??8,[],i.user.id,false,true,code));return i.editReply('Session vote posted: '+msg.url);}
 const msg=await ch.send(sessionPayload(action,i.user.id,i.options.getString('code')));
 return i.editReply('Session announcement posted: '+msg.url);
}
function sessionPayload(action,host,code){
 const designs={
 start:{title:'Session Starting',description:'Miami City Roleplay is starting an ER:LC session! Join our private server and get ready for immersive roleplay.',color:0x22a06b},
 stop:{title:'Session Ended',description:'Our ER:LC session has concluded. Thank you for joining Miami City Roleplay. Stay tuned for the next session!',color:0xda373c},
 low:{title:'Session Low',description:'Our session is currently low on players. Join Miami City Roleplay and help us bring the city to life!',color:0xe0a526},
 full:{title:'Session Full',description:'Our ER:LC server is currently full. Thank you for your support! Please wait for a spot to become available.',color:0x3779bd}
 };
 const d=designs[action];
 const fields=[...banner('SESSION_'+action.toUpperCase()+'_BANNER_URL'),txt('# '+d.title),txt(d.description),sep()];
 if(action==='start')fields.push(txt('**Session code:** '+code));
 fields.push(txt('**Hosted by:** <@'+host+'>'),txt('-# Miami City Roleplay • Session Management'));
 const notify=action==='start'||action==='low';
 if(notify)fields.unshift(txt('<@&1579220217437884456>'));
 const data=payload(fields, {parse:[],roles:notify?['1579220217437884456']:[]});data.components[0].accent_color=d.color;
 return data;
}


const panelSwapCommand={name:'panel',description:'Transfer a support ticket',options:[{type:1,name:'swap',description:'Move this ticket to another support department',options:[{type:3,name:'department',description:'Destination department',required:true,choices:Object.entries(departments).map(([value,d])=>({name:d.label,value}))}]}]};
async function transferTicket(i){
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const member=await i.guild.members.fetch(i.user.id);
 if(closeLocks.has(i.channelId))return i.editReply('Another ticket action is in progress.');
 closeLocks.add(i.channelId);
 try{
 const ch=await i.guild.channels.fetch(i.channelId,{force:true});
 const m=ticketInfo(ch);
 if(!m)return i.editReply('Use this command inside a support ticket.');
 if(!isStaff(member,m[2]))return i.editReply('Only assigned ticket staff or administrators may transfer tickets.');
 const key=i.options.getString('department',true),d=departments[key];
 if(!d)return i.editReply('Invalid department.');
 if(key===m[2])return i.editReply('This ticket is already in that department.');
 const category=await i.guild.channels.fetch(d.category);
 if(category?.type!==ChannelType.GuildCategory)return i.editReply('Destination category unavailable.');
 const roles=await i.guild.roles.fetch();
 if(d.roles.some(id=>!roles.has(id)))return i.editReply('A destination staff role is unavailable.');
 const allow=[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles,P.EmbedLinks];
 // Reset role grants and retain explicitly added individual members.
 const overwrites=ch.permissionOverwrites.cache.filter(o=>o.type===1&&o.id!==client.user.id&&o.id!==m[1]).map(o=>({id:o.id,type:1,allow:o.allow.bitfield,deny:o.deny.bitfield}));
 overwrites.push({id:i.guild.id,type:0,deny:[P.ViewChannel]},{id:m[1],type:1,allow},{id:client.user.id,type:1,allow:[...allow,P.ManageChannels,P.ManageMessages,P.ManageRoles]},...d.roles.map(id=>({id,type:0,allow})));
 // Move and replace overwrites together, without inheriting category permissions.
 await ch.edit({parent:category.id,lockPermissions:false,permissionOverwrites:overwrites,topic:'mcrp-ticket:'+m[1]+':'+key,reason:'Ticket transferred by '+i.user.id});
 if(m[4]){
 const request=await ch.messages.fetch(m[4]).catch(()=>null);
 if(request)await request.edit(payload([txt('**Closure request cancelled**'),txt('This ticket has been transferred to another department.')])).catch(console.error);
 }
 await ch.send(payload([txt('# Ticket Transferred'),txt('**Previous department:** '+departments[m[2]].label+'\n**New department:** '+d.label+'\n**Transferred by:** <@'+i.user.id+'>'),sep(),txt('**Assigned team:** '+d.roles.map(r=>'<@&'+r+'>').join(' ')),txt('↳ '+d.description+'. Please remain patient while the new team reviews your ticket.'),txt('-# Miami City Roleplay • Support Services')],{parse:[],roles:d.roles}));
 return i.editReply('Ticket transferred to '+d.label+' Support.');
 }finally{closeLocks.delete(i.channelId);}
}


const ticketLogsChannel='1580995423508627628';
async function closeWithLog(ch,reason,actor){
 const m=ticketInfo(ch);
 if(!m)throw Error('Not an MCRP ticket');
 const logs=await client.channels.fetch(ticketLogsChannel);
 if(!logs?.isTextBased()||logs.guildId!==ch.guildId)throw Error('Log channel unavailable; ticket retained');
 if(logs.permissionsFor(ch.guild.roles.everyone)?.has(P.ViewChannel))throw Error('Log channel must be private; ticket retained');
 if(!client.options.intents.has(GatewayIntentBits.MessageContent))throw Error('Message Content intent required');
 const entries=[];let before;
 for(;;){
 const batch=await ch.messages.fetch({limit:100,...(before?{before}:{}),cache:false});
 if(!batch.size)break;
 for(const msg of batch.values()){
 const displays=msg.components.flatMap(c=>c.components??[]).filter(c=>c.type===10).map(c=>c.content);
 entries.push({id:msg.id,time:new Date(msg.createdTimestamp).toISOString(),author:msg.author.tag+' ('+msg.author.id+')',text:msg.content,components:displays,attachments:[...msg.attachments.values()].map(a=>({name:a.name,url:a.url})),embeds:msg.embeds.map(e=>e.toJSON())});
 }
 before=batch.last().id;
 if(batch.size<100)break;
 }
 entries.reverse();
 const header='Miami City Roleplay | Ticket Transcript\nTicket: '+ch.name+' ('+ch.id+')\nOwner: '+m[1]+'\nDepartment: '+departments[m[2]].label+'\nClosed by: '+(actor||'Automatic timer')+'\nReason: '+reason+'\n\n';
 const transcript=Buffer.from(header+entries.map(e=>JSON.stringify(e)).join('\n'),'utf8');
 const fields=[txt('# Ticket Closed'),txt('**Ticket:** '+ch.name+'\n**Owner:** <@'+m[1]+'>\n**Department:** '+departments[m[2]].label),sep(),txt('**Closed by:** '+(actor?'<@'+actor+'>':'Automatic timer')+'\n**Reason:** '+reason+'\n**Messages:** '+entries.length+'\n**Opened:** <t:'+Math.floor(ch.createdTimestamp/1000)+':f>'),txt('-# Miami City Roleplay • Ticket Logs')];
 // File component is required to render attachments in Components V2.
 const filename='ticket-'+ch.id+'.txt';
 fields.push({type:13,file:{url:'attachment://'+filename}});
 await logs.send({...payload(fields),files:[{attachment:transcript,name:filename}]});
 await ch.delete('Ticket closed; transcript archived');
}

const commandDefinitions=[
 {name:'close',description:'Close and archive the current ticket',options:[{type:3,name:'reason',description:'Reason for closing',max_length:500}]},
 panelSwapCommand,
 sessionCommand,
 ...personnelCommands,
 {name:'ticket',description:'Manage MCRP tickets',options:[
 {type:1,name:'add',description:'Add a member to this ticket',options:[{type:6,name:'user',description:'Member to add',required:true}]}
 ]},
 {name:'closerequest',description:'Request that the ticket owner confirm closure',options:[{type:4,name:'timer',description:'Auto-close after this many minutes without an owner response',min_value:1,max_value:10080}]}
];
async function handleCommand(i){
 if(i.commandName==='panel')return transferTicket(i);
 if(i.commandName==='session')return handleSession(i);
 if(['promote','infract','history','histroy'].includes(i.commandName))return handlePersonnel(i);
 if(!['ticket','closerequest','close'].includes(i.commandName))return;
 await i.deferReply({flags:MessageFlags.Ephemeral});
 const member=await i.guild.members.fetch(i.user.id);
 const m=ticketInfo(i.channel);
 if(!m)return i.editReply('Use this command inside an MCRP ticket.');
 if(!isStaff(member,m[2]))return i.editReply('Only assigned ticket staff may use this command.');
 if(i.commandName==='close'){
 if(closeLocks.has(i.channelId))return i.editReply('Another ticket action is in progress.');
 closeLocks.add(i.channelId);
 try{
 const ch=await i.guild.channels.fetch(i.channelId,{force:true});
 const current=ticketInfo(ch);
 if(!current||!isStaff(member,current[2]))return i.editReply('You cannot close this ticket.');
 await i.editReply('Archiving transcript and closing ticket…');
 await closeWithLog(ch,i.options.getString('reason')||'Closed by staff',i.user.id);
 }catch(e){console.error(e);await i.editReply('Ticket could not be archived or closed. Check the log channel and bot permissions.');}finally{closeLocks.delete(i.channelId);}
 return;
 }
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
async function resolveRequest(ch,m,keep,reason,actor){
 if(keep){
 await ch.setTopic(baseTopic(m));
 const msg=await ch.messages.fetch(m[4]).catch(()=>null);
 if(msg)await msg.edit(payload([txt('**Closure request cancelled**'),txt(reason)])).catch(console.error);
 }else await closeWithLog(ch,reason,actor);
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


const regulationsChannel='1579209356682076331';
const rules=[
 ['1.01','Respect & Conduct','All members must treat one another with respect. Harassment, discrimination, bullying and unnecessary toxicity are prohibited.'],
 ['1.02','Appropriate Content','All messages, attachments, usernames and profile pictures must remain appropriate for the community.'],
 ['1.03','Spam & Disruption','Spamming, excessive mentions, flooding channels and intentionally disrupting conversations are prohibited.'],
 ['1.04','Advertising','Unauthorised advertisements, self-promotion and unsolicited promotional direct messages are prohibited.'],
 ['1.05','Channel Usage','Members must utilise channels for their designated purposes and avoid irrelevant discussions.'],
 ['1.06','Staff Authority','Members must comply with reasonable instructions issued by authorised staff members. Moderation disputes must be handled through the appropriate support channels.'],
 ['1.07','Impersonation','Impersonating community members, staff personnel or affiliated representatives is strictly prohibited.'],
 ['1.08','Doxxing','Distributing another user’s personal information without consent is strictly prohibited.'],
 ['1.09','Punishment Evasion','Attempting to circumvent moderation actions, restrictions or issued punishments is prohibited.'],
 ['1.10','Platform Regulations',"All members must comply with Discord's Terms of Service and Community Guidelines."]
];
const regulationsFooter=()=>txt('-# © Miami City Roleplay — All Rights Reserved.\n-# Issued by the Ownership Team.');
const regulationsPanel=()=>payload([...banner('REGULATIONS_BANNER_URL'),txt('# ━━ MIAMI CITY ROLEPLAY'),txt('**\u006001\u0060 ┃ __Community Regulations__**'),sep(),txt('> Welcome to **Miami City Roleplay**. Our regulations are established to maintain a professional, respectful and enjoyable community for everyone. All members are expected to familiarise themselves with the following regulations.'),txt('-# ↳ Published & authorised by the Ownership Team.'),sep(),txt('**02 ┃ Discord Regulations**\n↳ Community conduct and member responsibilities.'),row(button('mcrp:regulations:rules','View Discord Regulations',2)),sep(),txt('**03 ┃ Discord Regulation Enforcement**\n↳ Moderation, accountability and disciplinary actions.'),row(button('mcrp:regulations:enforcement','View Enforcement',2)),sep(),regulationsFooter()]);
const regulationsSection=section=>{
 const fields=section==='rules'?[txt('# 02 ┃ Discord Regulations'),txt('-# ᴄᴏᴍᴍᴜɴɪᴛʏ ᴄᴏɴᴅᴜᴄᴛ • ꜱᴇᴄᴛɪᴏɴ 02'),sep(),...rules.map(([n,title,body])=>txt('**\u0060'+n+'\u0060 — '+title+'**\n> '+body))]:[txt('# 03 ┃ Discord Regulation Enforcement'),txt('-# ᴍᴏᴅᴇʀᴀᴛɪᴏɴ • ᴀᴄᴄᴏᴜɴᴛᴀʙɪʟɪᴛʏ'),sep(),txt('Failure to comply with the regulations listed above may result in disciplinary action.'),txt('**__Punishments__**\n- \u006001\u0060 • Verbal Warning\n- \u006002\u0060 • Official Warning\n- \u006003\u0060 • Temporary Timeout\n- \u006004\u0060 • Community Kick\n- \u006005\u0060 • Temporary Ban\n- \u006006\u0060 • Permanent Ban'),txt('> **Please Note:** Punishments are issued according to the severity of each violation.'),txt('-# ↳ Management reserves the right to amend these regulations when necessary.')];
 return payload([...fields,sep(),row(button('mcrp:regulations:rules','02 | Discord Regulations',section==='rules'?1:2,section==='rules'),button('mcrp:regulations:enforcement','03 | Enforcement',section==='enforcement'?1:2,section==='enforcement')),regulationsFooter()]);
};
async function syncRegulations(){
 const ch=await client.channels.fetch(regulationsChannel);
 if(!ch?.isTextBased())throw Error('Regulations channel unavailable');
 const isPanel=m=>m.author.id===client.user.id&&JSON.stringify(m.components).includes('mcrp:regulations:rules');
 const pins=await ch.messages.fetchPins();
 const pinned=pins.items.map(p=>p.message).find(isPanel);
 if(pinned){await pinned.edit(regulationsPanel());return;}
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found?await found.edit(regulationsPanel()):await ch.send(regulationsPanel());
 await msg.pin();
}

const informationChannel='1579287576240586905';
const faqEntries=[
 ['1.01','How do I join a session?','<#1579287731127722117> will provide the necessary information to join our in-game roleplay sessions.'],
 ['1.02','How do I become a staff member?','Go to <#1579288143293845565> and fill out the staff application.'],
 ['1.03','How do I join a department?','Refer to <#1579314487746363494> to gain access to the department Discord servers.'],
 ['1.04','How do I report a member?','Contact the moderation team through <#1579288274651058208> with evidence.'],
 ['1.05','How do I appeal a punishment?','Contact our management team through <#1579288274651058208>.'],
 ['1.06','Can I suggest improvements?','Absolutely! We encourage constructive feedback to help improve our community. Leave your suggestions in <#1579984272566128720>.'],
 ['1.07','Where can I find the regulations?','All community members are required to read <#1579209356682076331> before joining their first session.']
];
const informationPanel=()=>payload([
 ...banner('INFORMATION_BANNER_URL'),
 txt('# ━━ MIAMI CITY ROLEPLAY'),
 txt('**\u006001\u0060 ┃ __Community Information__**'),
 txt('-# ᴡᴇʟᴄᴏᴍᴇ • ᴄᴏᴍᴍᴜɴɪᴛʏ • ʀᴏʟᴇᴘʟᴀʏ'),
 sep(),
 txt('> Welcome to **Miami City Roleplay (MCRP)**! We are a community dedicated to providing an immersive, professional and enjoyable ER:LC roleplay experience. Whether you are new to roleplay or an experienced member, we are excited to have you here.'),
 txt('Our community is built on respect, realism and teamwork. We encourage everyone to get involved, meet new people and make the most of their time with us.'),
 sep(),
 txt('**\u006002\u0060 ┃ Explore Our Community**'),
 txt('↳ Frequently Asked Questions, department information and exclusive Booster and VIP benefits are available below.'),
 row(button('mcrp:info:faq','FAQ',2),button('mcrp:info:departments','Departments',2,true),button('mcrp:info:booster','Booster Perks',2),button('mcrp:info:vip','VIP Perks',2)),
 sep(),
 txt('**\u006003\u0060 ┃ Additional Assistance**'),
 txt("Need a helping hand? Our staff team is available to assist you through <#1579288274651058208>."),
 txt('-# ↳ Please remain patient when awaiting a response from our moderators.'),
 sep(),
 txt('-# © Miami City Roleplay — All Rights Reserved.')
]);
const faqPanel=()=>payload([
 ...banner('FAQ_BANNER_URL'),
 txt('# ━━ MIAMI CITY ROLEPLAY'),
 txt('## Frequently Asked Questions'),
 txt('-# ᴄᴏᴍᴍᴜɴɪᴛʏ ɪɴꜰᴏʀᴍᴀᴛɪᴏɴ'),
 sep(),
 ...faqEntries.map(([number,question,answer])=>txt('**\u0060'+number+'\u0060 — '+question+'**\n↳ '+answer)),
 sep(),
 txt('**Additional Assistance**\n↳ Contact our staff through <#1579288274651058208> if you have any other questions.'),
 txt('-# © Miami City Roleplay — All Rights Reserved.')
]);
async function syncInformation(){
 const ch=await client.channels.fetch(informationChannel);
 if(!ch?.isTextBased())throw Error('Information channel unavailable');
 const isPanel=m=>m.author.id===client.user.id&&m.components.some(c=>c.components?.some(t=>(t.type===10&&t.content==='# 01 ┃ Frequently Asked Questions')||t.components?.some(b=>b.customId==='mcrp:info:faq')));
 const pins=await ch.messages.fetchPins();
 const existing=pins.items.map(p=>p.message).find(isPanel);
 if(existing){await existing.edit(informationPanel());return;}
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found?await found.edit(informationPanel()):await ch.send(informationPanel());
 await msg.pin();
}
client.once(Events.ClientReady,()=>{syncInformation().catch(e=>console.error('Information panel sync failed',e));});

client.once(Events.ClientReady,()=>{syncRegulations().catch(e=>console.error('Regulations panel sync failed',e));});

client.once(Events.ClientReady,async c=>{console.log('Online as '+c.user.tag);try{const p=await syncPanel();await p.guild.commands.set(commandDefinitions);console.log('Support panel and commands synchronized');await sweepRequests();setInterval(()=>sweepRequests().catch(console.error),30000).unref();}catch(e){console.error('Panel sync failed',e);}});
client.on(Events.GuildMemberAdd,m=>memberMessage(m,true).catch(console.error));
client.on(Events.GuildMemberRemove,m=>memberMessage(m,false).catch(console.error));

const marketplaceChannel='1579312436291305574';
const marketplaceItems=[
 {name:'Small Donation',price:250,id:'2118296645',description:'Support the community with a small contribution.'},
 {name:'Big Donation',price:1000,id:'2117516833',description:'Show extra support for the growth of Miami City Roleplay.'},
 {name:'VIP',price:500,id:'2118122695',description:'Unlock VIP benefits, including economy protection, in-game weapon and vehicle exemptions, a personal office and staff application skip.'}
];
const marketplacePanel=()=>{
 const emojiId=process.env.ROBLOX_EMOJI_ID;
 const emoji=emojiId&&/^\d+$/.test(emojiId)?{id:emojiId,name:'roblox'}:{name:'🎮'};
 return payload([...banner('MARKETPLACE_BANNER_URL'),txt('# ━━ MIAMI CITY ROLEPLAY'),txt('**\u006001\u0060 ┃ __Community Marketplace__**'),txt('-# ʀᴏʙʟᴏx • ᴅᴏɴᴀᴛɪᴏɴꜱ • ᴠɪᴘ'),sep(),txt('> Support Miami City Roleplay through our official Roblox passes. All proceeds from purchases and donations go directly towards supporting, maintaining and improving the Miami City Roleplay server.'),sep(),...marketplaceItems.flatMap(item=>[txt('**'+item.name+' ┃ '+item.price+' Robux**\n↳ '+item.description),row({type:2,style:5,label:'Purchase • '+item.price+' Robux',emoji,url:'https://www.roblox.com/game-pass/'+item.id}),sep()]),txt('**\u006002\u0060 ┃ Claim Your Purchase**\n↳ For VIP or purchase claims, open a Directive Support ticket in <#1579288274651058208> and provide proof of purchase. Redact sensitive payment information.'),txt('-# © Miami City Roleplay — All Rights Reserved.')]);
};
async function syncMarketplace(){
 const ch=await client.channels.fetch(marketplaceChannel);
 if(!ch?.isTextBased())throw Error('Marketplace channel unavailable');
 const isPanel=m=>m.author.id===client.user.id&&m.components.some(c=>c.components?.some(t=>t.type===10&&t.content.includes('Community Marketplace')));
 const pins=await ch.messages.fetchPins();
 const existing=pins.items.map(p=>p.message).find(isPanel);
 if(existing){await existing.edit(marketplacePanel());return;}
 const recent=await ch.messages.fetch({limit:100});
 const found=recent.find(isPanel);
 const msg=found?await found.edit(marketplacePanel()):await ch.send(marketplacePanel());
 await msg.pin();
}
client.once(Events.ClientReady,()=>{syncMarketplace().catch(e=>console.error('Marketplace sync failed',e));});

client.on(Events.InteractionCreate,async i=>{
 if(i.inGuild()&&i.isButton()&&i.customId==='mcrp:info:vip'){
 if(i.channelId!==informationChannel)return;
 const data=payload([...banner('VIP_BANNER_URL'),txt('# ━━ MIAMI CITY ROLEPLAY'),txt('## VIP Perks'),txt('-# ᴠɪᴘ ʙᴇɴᴇꜰɪᴛꜱ • ᴇxᴄʟᴜꜱɪᴠᴇ ᴘᴇʀᴋꜱ'),txt('Enjoy exclusive benefits as a VIP member of Miami City Roleplay, including all three server booster perks and additional privileges.'),sep(),txt('**01 ┃ Economy Protection**\n↳ VIP members cannot be robbed in the bot economy.'),txt('**02 ┃ Restricted Weapons**\n↳ VIP members are permitted to use otherwise banned in-game weapons.'),txt('**03 ┃ Restricted Vehicles**\n↳ VIP members are permitted to use otherwise banned in-game vehicles.'),txt('**04 ┃ Personal Office**\n↳ VIP members receive their own private office channel.'),txt('**05 ┃ Staff Application Skip**\n↳ VIP members may bypass the standard staff application process.'),sep(),txt('**Interested in VIP?**\n↳ Find more information in <#1579312436291305574>.'),row({type:2,style:5,label:'View VIP Information',url:'https://discord.com/channels/1579207134351065140/1579312436291305574'}),sep(),txt('-# All other community and roleplay regulations remain applicable.'),txt('-# © Miami City Roleplay — All Rights Reserved.')]);
 try{await i.reply({...data,flags:MessageFlags.IsComponentsV2|MessageFlags.Ephemeral});}catch(e){console.error('VIP perks interaction failed',e);}
 return;
 }

 if(i.inGuild()&&i.isButton()&&i.customId==='mcrp:info:faq'){
 if(i.channelId!==informationChannel)return;
 try{await i.reply({...faqPanel(),flags:MessageFlags.IsComponentsV2|MessageFlags.Ephemeral});}catch(e){console.error('FAQ interaction failed',e);}
 return;
 }

 if(i.inGuild()&&i.isButton()&&i.customId==='mcrp:info:booster'){
 if(i.channelId!==informationChannel)return;
 const data=payload([ ...banner('BOOSTER_BANNER_URL'),txt('# ━━ MIAMI CITY ROLEPLAY'),txt('## Server Booster Perks'),txt('Thank you for supporting Miami City Roleplay by boosting our Discord server!'),sep(),txt('**01 ┃ Economy Protection**\n↳ Boosters cannot be robbed in the bot economy.'),txt('**02 ┃ Restricted Weapons**\n↳ Boosters are permitted to use otherwise banned in-game weapons.'),txt('**03 ┃ Restricted Vehicles**\n↳ Boosters are permitted to use otherwise banned in-game vehicles.'),sep(),txt('-# All other community and roleplay regulations remain applicable.'),txt('-# © Miami City Roleplay — All Rights Reserved.')]);
 data.components[0].accent_color=0x173b59;
 try{await i.reply({...data,flags:MessageFlags.IsComponentsV2|MessageFlags.Ephemeral});}catch(e){console.error('Booster perks interaction failed',e);}
 return;
 }

 if(i.inGuild()&&i.isButton()&&['mcrp:regulations:home','mcrp:regulations:rules','mcrp:regulations:enforcement'].includes(i.customId)){
 if(i.channelId!==regulationsChannel)return;
 const data=i.customId==='mcrp:regulations:home'?regulationsPanel():regulationsSection(i.customId.split(':').pop());
 try{if(i.message.flags.has(MessageFlags.Ephemeral))await i.update(data);else await i.reply({...data,flags:MessageFlags.IsComponentsV2|MessageFlags.Ephemeral});}catch(e){console.error('Regulations interaction failed',e);}
 return;
 }
 if(i.inGuild()&&i.isButton()&&i.customId.startsWith('mcrp:sessionvote:')){try{await handleVote(i);}catch(e){console.error('Vote failed',e);if(i.deferred||i.replied)await i.editReply('Vote failed. Try again.').catch(console.error);}return;}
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
 try{await ch.send(payload([...banner('TICKET_BANNER_URL'),txt('# '+d.label+' Support'),txt('<@'+i.user.id+'> • '+d.roles.map(r=>'<@&'+r+'>').join(' ')),sep(),txt('# ━━ MIAMI CITY ROLEPLAY\n**Welcome to Miami City Roleplay Support**\n> Thank you for contacting our support team. Your ticket has been successfully created and forwarded to the appropriate department.'),txt('**01 ┃ Ticket Information**\n↳ Department: '+d.label+'\n↳ Opened by: <@'+i.user.id+'>'),sep(),txt('**02 ┃ Getting Started**\n'+({directive:'↳ Directive Support handles official partnerships, purchase claims and serious matters requiring executive attention.\n↳ For partnerships, provide your community name and proposal. For purchase claims, include your order reference and relevant proof of purchase (redact sensitive payment details). For serious concerns, provide a clear explanation and relevant evidence.',ia:'↳ Internal Affairs handles official investigations.\n↳ Provide a detailed account, involved parties and any relevant evidence.',management:'↳ Explain your management inquiry or escalated concern, including any relevant context.',general:'↳ Describe your question or issue and include any relevant details.'}[key])),txt('↳ Include relevant screenshots, recordings or supporting evidence where applicable.\n↳ A member of our team will review your ticket and assist you as soon as possible.'),sep(),txt('**03 ┃ Support Expectations**\n↳ Remain respectful and professional throughout your ticket.\n↳ Avoid unnecessary staff mentions.\n↳ Please remain patient while awaiting a response.'),sep(),txt('-# Miami City Roleplay • Support Services\n-# © Miami City Roleplay — All Rights Reserved.'),row(button('mcrp:close','Close Ticket',4))],{parse:[],users:[i.user.id],roles:d.roles}));}catch(e){await ch.delete('Ticket setup failed').catch(console.error);throw e;}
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
 await resolveRequest(ch,m,keep,keep?'The ticket owner requested to keep it open.':'Ticket owner accepted closure',i.user.id);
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
 if(closeLocks.has(i.channelId))return i.followUp({content:'Another closure action is in progress.',flags:MessageFlags.Ephemeral});
 closeLocks.add(i.channelId);
 try{const ch=await i.guild.channels.fetch(i.channelId,{force:true});const current=ticketInfo(ch);if(!current||!(i.user.id===current[1]||isStaff(member,current[2])))throw Error('Ticket access changed');await closeWithLog(ch,'Closed using ticket button',i.user.id);}finally{closeLocks.delete(i.channelId);}
 }
 }catch(e){console.error('Interaction failed',e);const msg='Something went wrong. Please contact MCRP staff.';if(i.deferred||i.replied)await i.followUp({content:msg,flags:MessageFlags.Ephemeral}).catch(console.error);else await i.reply({content:msg,flags:MessageFlags.Ephemeral}).catch(console.error);}
});
for(const signal of ['SIGTERM','SIGINT'])process.once(signal,()=>{client.destroy();process.exit(0);});
if(!process.env.DISCORD_TOKEN){console.error('DISCORD_TOKEN is required');process.exit(1);}
client.login(process.env.DISCORD_TOKEN).catch(e=>{console.error('Discord login failed',e.message);process.exit(1);});
