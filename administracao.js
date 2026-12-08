const {Events,PermissionFlagsBits:P,ChannelType,EmbedBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,ModalBuilder,TextInputBuilder,TextInputStyle,StringSelectMenuBuilder,SlashCommandBuilder}=require('discord.js');
module.exports = bot => {
 const env=process.env, roles=()=>JSON.parse(env.HIERARQUIA_JSON||'[]'), cfg={guild:env.GUILD_ID,staff:env.CARGO_RESPONSAVEL_ID,team:env.CARGO_EQUIPE_ID,approval:env.CANAL_APROVACAO_ID,hierarchy:env.CANAL_HIERARQUIA_ID,category:env.CATEGORIA_TICKETS_ID,entry:env.CANAL_ENTRADA_ID,exit:env.CANAL_SAIDA_ID};
 const embed=(title,description,color=0xe32940)=>new EmbedBuilder().setTitle(title).setDescription(description).setColor(color).setTimestamp();
 const row=(...components)=>new ActionRowBuilder().addComponents(...components);
 const btn=(id,label,style=ButtonStyle.Primary)=>new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style);
 const staff=i=>i.memberPermissions?.has(P.Administrator)||i.member?.roles?.cache?.has(cfg.staff);
 const say=(i,content)=>i.reply({content,ephemeral:true});
 const send=async(g,id,payload)=>{if(!id)return;const c=await g.channels.fetch(id);if(c?.isTextBased())return c.send(payload);};
 const commands=['hierarquia','painelregistro','painelup','promover','rebaixar'].map(n=>{let c=new SlashCommandBuilder().setName(n).setDescription({hierarquia:'Publica ou atualiza a hierarquia',painelregistro:'Publica painel de recrutamento',painelup:'Publica painel de promoção',promover:'Promove um cargo',rebaixar:'Rebaixa um cargo'}[n]);if(['promover','rebaixar'].includes(n))c.addUserOption(o=>o.setName('membro').setDescription('Funcionário').setRequired(true));return c.toJSON()});
 commands.push(new SlashCommandBuilder().setName('mensagem').setDescription('Publicar uma mensagem personalizada em embed').setDefaultMemberPermissions(P.Administrator).addChannelOption(o=>o.setName('canal').setDescription('Canal de destino').addChannelTypes(ChannelType.GuildText,ChannelType.GuildAnnouncement).setRequired(true)).toJSON());
 commands.push(new SlashCommandBuilder().setName('painelticket').setDescription('Publica o painel de atendimento geral').toJSON());
 const generalTypes=[{id:'duvidas',label:'Dúvidas',emoji:'❓',description:'Informações e orientações gerais'},{id:'suporte',label:'Suporte',emoji:'🔧',description:'Problemas com serviços ou sistemas'},{id:'denuncia',label:'Denúncias',emoji:'⚠️',description:'Relatar irregularidades à equipe'},{id:'sugestao',label:'Sugestões',emoji:'💡',description:'Enviar ideias para a mecânica'},{id:'outros',label:'Outros assuntos',emoji:'📋',description:'Demais solicitações'}];
 const generalCategory=()=>env.CATEGORIA_TICKETS_GERAIS_ID;
 const generalStaff=()=>env.CARGO_ATENDIMENTO_ID||cfg.staff;
 const canGeneral=i=>i.memberPermissions?.has(P.Administrator)||i.member?.roles?.cache?.has(generalStaff());
 const generalActions=()=>row(btn('nc:generalnotify','Notificar Equipe',ButtonStyle.Secondary).setEmoji('🔔'),btn('nc:generalleave','Sair do Ticket',ButtonStyle.Secondary).setEmoji('🚪'),btn('nc:generalclose','Fechar Ticket',ButtonStyle.Danger).setEmoji('🔒'));
 const warm=new Map();
 async function loadMembers(g){if(!warm.has(g.id)){const pending=g.members.fetch().catch(e=>{warm.delete(g.id);throw e;});warm.set(g.id,pending);}await warm.get(g.id);}
 let hierarchyQueue=Promise.resolve();
 function hierarchy(g,create=false){const job=hierarchyQueue.then(()=>renderHierarchy(g,create));hierarchyQueue=job.catch(()=>{});return job;}
 async function renderHierarchy(g,create=false){if(!cfg.hierarchy)return;const c=await g.channels.fetch(cfg.hierarchy);if(!c?.isTextBased())return;await loadMembers(g);const lines=roles().map(r=>{const role=g.roles.cache.get(r.id);return `**${role?.name||r.id} [${role?.members.size||0}]**\n${role?.members.map(m=>`<@${m.id}>`).join(', ')||'Nenhum membro'}`});const chunks=[];let chunk='';for(const line of lines){for(let pos=0;pos<line.length;pos+=3000){let part=line.slice(pos,pos+3000);if(chunk.length+part.length>3900){chunks.push(chunk);chunk='';}chunk+=part+'\n\n';}}if(chunk)chunks.push(chunk);const es=chunks.slice(0,1).map((v,k)=>embed(k?'HIERARQUIA — continuação':'HIERARQUIA DA NEONCUSTOM',v).setFooter({text:'neoncustom-hierarquia'}));if(chunks.length>1)es[0].setDescription(chunks[0].slice(0,3800)+'\n… Lista excede o limite do painel.');if(!es.length)return;const pins=await c.messages.fetchPinned();const old=pins.find(m=>m.author.id===bot.user.id&&m.embeds[0]?.footer?.text==='neoncustom-hierarquia');if(old)await old.edit({embeds:es,allowedMentions:{parse:[]}});else if(create){const m=await c.send({embeds:es,allowedMentions:{parse:[]}});await m.pin();}}
 async function move(g,m,target,registration=false,identity=null){const rs=roles(),r=g.roles.cache.get(target.id),me=g.members.me;if(!r||r.position>=me.roles.highest.position||!m.manageable||m.id===me.id)throw Error('Verifique a hierarquia de cargos do bot.');const team=registration&&cfg.team?g.roles.cache.get(cfg.team):null;if(registration&&cfg.team&&!team)throw Error('Cargo da equipe inválido.');if(team&&team.position>=me.roles.highest.position)throw Error('Cargo da equipe acima do bot.');const remove=m.roles.cache.filter(x=>rs.some(y=>y.id===x.id)&&x.id!==r.id).map(x=>x.id);await m.roles.add([r.id,...(team?[team.id]:[])]);if(remove.length)await m.roles.remove(remove);let base=identity||m.displayName.replace(/^\[[^\]]+\]\s*/,'');await m.setNickname(`[${target.tag}] ${base}`.slice(0,32));}
 const rank=m=>roles().findIndex(r=>m.roles.cache.has(r.id));
 const safe=f=>Promise.resolve().then(f).catch(e=>console.error('Admin NeonCustom:',e.message));
 bot.once(Events.ClientReady,()=>safe(async()=>{if(!cfg.guild)return console.log('Admin: configure GUILD_ID');const g=await bot.guilds.fetch(cfg.guild);await g.commands.set(commands);refresh(g);console.log('Comandos administrativos sincronizados');
 // Remove somente duplicatas globais dos comandos que este módulo registra no servidor.
 // Não altera comandos de outros aplicativos nem comandos globais com outros nomes.
 try {
   const globalCommands = await bot.application.commands.fetch();
   const localNames = new Set(commands.map(c => c.name));
   for (const command of globalCommands.values()) {
     if (command.type === 1 && localNames.has(command.name)) {
       await bot.application.commands.delete(command.id);
       console.log('Comando global duplicado removido: /' + command.name);
     }
   }
 } catch (error) { console.error('Limpeza de comandos globais:', error.message); }}));
 let timer;function refresh(g){clearTimeout(timer);timer=setTimeout(async()=>{try{await hierarchy(g);}catch(e){console.error('Hierarquia NeonCustom:',e.message);const seconds=Number(e.retryAfter??e.data?.retry_after);if(/rate limit/i.test(e.message)||e.code===429){clearTimeout(timer);timer=setTimeout(()=>refresh(g),Math.max(35000,Number.isFinite(seconds)?seconds*1000+1000:0));}}},2000);}
 bot.on(Events.ShardResume,()=>{warm.clear();const g=bot.guilds.cache.get(cfg.guild);if(g)refresh(g);});
 bot.on(Events.GuildRoleUpdate,(a,b)=>{if(b.guild.id===cfg.guild&&a.name!==b.name)refresh(b.guild);});
 bot.on(Events.GuildRoleDelete,r=>{if(r.guild.id===cfg.guild)refresh(r.guild);});
 bot.on(Events.GuildMemberUpdate,(a,b)=>{if(b.guild.id===cfg.guild&&a.roles.cache.map(r=>r.id).sort().join()!=b.roles.cache.map(r=>r.id).sort().join())refresh(b.guild)});
 bot.on(Events.GuildMemberAdd,m=>{if(m.guild.id!==cfg.guild)return;refresh(m.guild);safe(()=>send(m.guild,cfg.entry,{embeds:[embed('Bem-vindo(a) à NeonCustom!',`Olá ${m}, seja bem-vindo(a) à nossa mecânica!`).setThumbnail(m.displayAvatarURL())],allowedMentions:{parse:[]}}))});
 bot.on(Events.GuildMemberRemove,m=>{if(m.guild.id!==cfg.guild)return;refresh(m.guild);safe(()=>send(m.guild,cfg.exit,{embeds:[embed('Saída de integrante',`${m.user.tag}\nID: ${m.id}\nConta criada: <t:${Math.floor(m.user.createdTimestamp/1000)}:R>\nMembros atuais: ${m.guild.memberCount}`).setThumbnail(m.displayAvatarURL())]}))});
 const ticketActions=()=>row(btn('nc:upnotify','Notificar Equipe',ButtonStyle.Secondary).setEmoji('🔔'),btn('nc:upleave','Sair do Ticket',ButtonStyle.Secondary).setEmoji('🚪'),btn('nc:upclose','Fechar Ticket',ButtonStyle.Danger).setEmoji('🔒'));
 const ticketPanel=(i,target)=>embed('🔧 Atendimento Neon Customs • Promoção',`Seja bem-vindo(a) ${i.user}! Envie as comprovações de suas metas e os requisitos do próximo cargo. Aguarde a análise da equipe responsável.`).setThumbnail(i.guild.iconURL()||bot.user.displayAvatarURL()).addFields({name:'📁 Categoria',value:'Solicitação de promoção',inline:true},{name:'🎖️ Cargo solicitado',value:`<@&${target.id}>`,inline:true},{name:'📌 Orientações',value:'Use **Notificar Equipe** caso precise de atendimento. **Sair do Ticket** remove seu acesso sem encerrar a solicitação. Somente a equipe responsável pode fechar, aprovar ou recusar.'}).setFooter({text:'Neon Customs • Central de atendimento'});
 const lastNotify=new Map();
 const busy=new Set();
 bot.on(Events.InteractionCreate,async i=>{if(i.guildId!==cfg.guild)return;let lock;try{
 if(i.isChatInputCommand()&&i.commandName==='painelticket'){
 if(!staff(i)&&!canGeneral(i))return say(i,'Sem permissão.');
 await i.deferReply({ephemeral:true});
 const category=await i.guild.channels.fetch(generalCategory()||'0').catch(()=>null);
 if(category?.type!==ChannelType.GuildCategory||!i.guild.roles.cache.has(generalStaff()))throw Error('Configure CATEGORIA_TICKETS_GERAIS_ID e o cargo de atendimento.');
 await i.channel.send({embeds:[embed('🎫 CENTRAL DE ATENDIMENTO | NEON CUSTOMS','Bem-vindo(a) à central de atendimento da Neon Customs! Selecione abaixo a opção que melhor representa o motivo do seu contato.').setThumbnail(i.guild.iconURL()||bot.user.displayAvatarURL()).addFields({name:'📂 Opções disponíveis',value:generalTypes.map(t=>`${t.emoji} **${t.label}** — ${t.description}`).join('\n')},{name:'📌 Orientações',value:'Após selecionar, um canal privado será criado. Explique sua situação com clareza, envie provas se necessário e aguarde a equipe. Não abra tickets duplicados.'}).setFooter({text:'Neon Customs • Central de atendimento'})],components:[row(new StringSelectMenuBuilder().setCustomId('nc:generalopen').setPlaceholder('Selecione o motivo do atendimento').addOptions(generalTypes.map(t=>({label:t.label,value:t.id,emoji:t.emoji,description:t.description}))))],allowedMentions:{parse:[]}});
 return i.editReply('Painel de atendimento publicado.');
 }
 if(i.isStringSelectMenu()&&i.customId==='nc:generalopen'){
 const type=generalTypes.find(t=>t.id===i.values[0]);if(!type)return say(i,'Opção inválida.');
 lock=`general-open:${i.guildId}:${i.user.id}`;if(busy.has(lock)){lock=null;return say(i,'Seu ticket está sendo criado.');}busy.add(lock);
 await i.deferReply({ephemeral:true});
 const category=await i.guild.channels.fetch(generalCategory()||'0').catch(()=>null),role=i.guild.roles.cache.get(generalStaff());
 if(category?.type!==ChannelType.GuildCategory||!role||role.id===i.guild.id)throw Error('Categoria ou cargo de atendimento inválido.');
 const channels=await i.guild.channels.fetch();const existing=channels.find(c=>c?.topic?.startsWith(`nc-general:${i.user.id}:`));if(existing)return i.editReply('Você já possui um ticket de atendimento. Aguarde o encerramento pela equipe.');
 const c=await i.guild.channels.create({name:`${type.id}-${i.user.id}`,type:ChannelType.GuildText,parent:category.id,topic:`nc-general:${i.user.id}:${type.id}`,permissionOverwrites:[{id:i.guild.id,deny:[P.ViewChannel]},{id:i.user.id,allow:[P.ViewChannel,P.SendMessages,P.AttachFiles,P.ReadMessageHistory],deny:[P.CreatePublicThreads,P.CreatePrivateThreads]},{id:role.id,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory,P.AttachFiles]},{id:bot.user.id,allow:[P.ViewChannel,P.SendMessages,P.ManageChannels,P.ReadMessageHistory,P.EmbedLinks]}]});
 try{await c.send({embeds:[embed('🔧 Atendimento Neon Customs',`Seja bem-vindo(a) <@${i.user.id}> ao seu atendimento! Explique o motivo do contato e envie informações ou provas, se necessário.`).setThumbnail(i.guild.iconURL()||bot.user.displayAvatarURL()).addFields({name:'📁 Categoria',value:`${type.emoji} ${type.label}`,inline:true},{name:'👤 Solicitante',value:`<@${i.user.id}>`,inline:true},{name:'📌 Orientações',value:'**Notificar Equipe** chama os responsáveis. **Sair do Ticket** remove seu acesso. Somente a equipe pode fechar o atendimento.'}).setFooter({text:'Neon Customs • Central de atendimento'})],components:[generalActions()],allowedMentions:{parse:[]}});}catch(e){await c.delete('Falha ao criar painel').catch(()=>{});throw e;}
 return i.editReply(`Ticket criado: ${c}`);
 }
 if(i.isButton()&&['nc:generalnotify','nc:generalleave','nc:generalclose'].includes(i.customId)){
 const match=i.channel?.topic?.match(/^nc-general:(\d+):([a-z]+)$/);if(!match)return say(i,'Ticket inválido.');const owner=match[1],action=i.customId;
 if(action==='nc:generalclose'&&!canGeneral(i))return say(i,'Somente a equipe responsável pode fechar o ticket.');
 if(action==='nc:generalleave'&&i.user.id!==owner)return say(i,'Somente o solicitante pode sair por este botão.');
 if(action==='nc:generalnotify'&&i.user.id!==owner&&!canGeneral(i))return say(i,'Sem permissão.');
 lock=i.channelId;if(busy.has(lock)){lock=null;return say(i,'Ticket em processamento.');}busy.add(lock);await i.deferReply({ephemeral:true});
 const c=await i.guild.channels.fetch(i.channelId,{force:true});if(!c||c.topic!==i.channel.topic)throw Error('Ticket inválido.');
 if(action==='nc:generalnotify'){const last=lastNotify.get(c.id)||0;if(Date.now()-last<300000)return i.editReply('Aguarde 5 minutos entre notificações.');const role=generalStaff();if(!role||!i.guild.roles.cache.has(role))throw Error('Cargo de atendimento inválido.');await c.send({content:`<@&${role}> • Atendimento solicitado por <@${i.user.id}>.`,allowedMentions:{roles:[role],users:[]}});lastNotify.set(c.id,Date.now());return i.editReply('Equipe notificada.');}
 if(action==='nc:generalleave'){await c.permissionOverwrites.edit(owner,{ViewChannel:false,SendMessages:false});await c.send({embeds:[embed('Solicitante saiu do ticket',`<@${owner}> saiu do atendimento. O ticket continua disponível para a equipe.`)],allowedMentions:{parse:[]}});return i.editReply('Você saiu do ticket.');}
 await c.send({embeds:[embed('🔒 Encerramento de atendimento',`Este ticket será fechado e excluído em **10 segundos**.\nEncerrado por: <@${i.user.id}>.`)],allowedMentions:{parse:[]}});await i.editReply('O ticket será excluído em 10 segundos.').catch(()=>{});await new Promise(r=>setTimeout(r,10000));try{await c.delete(`Ticket encerrado por ${i.user.tag}`);lastNotify.delete(c.id);}catch(e){await c.send('Não foi possível excluir o ticket. Verifique as permissões do bot.').catch(()=>{});throw e;}return;
 }
 if(i.isChatInputCommand()&&i.commandName==='mensagem'){
 if(!i.memberPermissions?.has(P.Administrator))return say(i,'Apenas administradores podem publicar mensagens.');
 const c=i.options.getChannel('canal',true);const perms=c.permissionsFor(i.guild.members.me);
 if(!perms?.has([P.ViewChannel,P.SendMessages,P.EmbedLinks]))return say(i,'O bot não tem permissão para publicar nesse canal.');
 const modal=new ModalBuilder().setCustomId(`nc:mensagem:${c.id}`).setTitle('Criar mensagem — Neon Customs').addComponents(
 row(new TextInputBuilder().setCustomId('titulo').setLabel('Título (opcional)').setStyle(TextInputStyle.Short).setRequired(false).setMaxLength(256)),
 row(new TextInputBuilder().setCustomId('conteudo').setLabel('Conteúdo da mensagem').setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(4000)),
 row(new TextInputBuilder().setCustomId('cor').setLabel('Cor hexadecimal').setStyle(TextInputStyle.Short).setRequired(true).setValue('#E32940').setMinLength(6).setMaxLength(7)));
 return i.showModal(modal);
 }
 if(i.isModalSubmit()&&i.customId.startsWith('nc:mensagem:')){
 if(!i.memberPermissions?.has(P.Administrator))return say(i,'Apenas administradores podem publicar mensagens.');
 const hex=i.fields.getTextInputValue('cor').trim().replace(/^#/,'');
 if(!/^[0-9a-fA-F]{6}$/.test(hex))return say(i,'Cor inválida. Use #E32940, por exemplo.');
 const conteudo=i.fields.getTextInputValue('conteudo');const titulo=i.fields.getTextInputValue('titulo').trim();
 if(!conteudo.trim())return say(i,'Escreva o conteúdo da mensagem.');
 await i.deferReply({ephemeral:true});
 const c=await i.guild.channels.fetch(i.customId.split(':')[2]);
 if(!c||![ChannelType.GuildText,ChannelType.GuildAnnouncement].includes(c.type))return i.editReply('Canal não encontrado.');
 if(!c.permissionsFor(i.guild.members.me)?.has([P.ViewChannel,P.SendMessages,P.EmbedLinks]))return i.editReply('O bot não tem permissão para publicar nesse canal.');
 const e=new EmbedBuilder().setDescription(conteudo).setColor(parseInt(hex,16));if(titulo)e.setTitle(titulo);
 const msg=await c.send({embeds:[e],allowedMentions:{parse:[]}});
 return i.editReply(`✅ Mensagem publicada em ${c}. [Abrir mensagem](${msg.url})`);
 }
 if(i.isChatInputCommand()){
 if(!commands.some(c=>c.name===i.commandName))return;if(!staff(i))return say(i,'Sem permissão.');await i.deferReply({ephemeral:true});
 if(i.commandName==='hierarquia'){if(!cfg.hierarchy)throw Error('Configure CANAL_HIERARQUIA_ID');await hierarchy(i.guild,true);return i.editReply('Hierarquia atualizada.');}
 if(i.commandName==='painelregistro'||i.commandName==='painelup'){let reg=i.commandName==='painelregistro';await i.channel.send({embeds:[embed(reg?'📋 CENTRAL DE REGISTRO | NEON CUSTOMS':'📈 CENTRAL DE PROMOÇÕES | NEON CUSTOMS',reg?'Seja bem-vindo(a) à Neon Customs! Realize seu registro para ingressar oficialmente na equipe.':'Deseja avançar na hierarquia da Neon Customs? Utilize este painel para solicitar sua promoção e encaminhar suas comprovações à administração.')
 .setAuthor({name:'NEON CUSTOMS • Departamento Administrativo',iconURL:bot.user.displayAvatarURL()})
 .setThumbnail(i.guild.iconURL()||bot.user.displayAvatarURL())
 .addFields(...(reg?[
 {name:'📝 Informações necessárias',value:'• Nome completo no jogo\n• Passaporte\n• Cargo solicitado\n• Nome do responsável que autorizou seu ingresso'},
 {name:'🔧 Como funciona?',value:'1. Clique em **Fazer registro**.\n2. Preencha o formulário com seus dados.\n3. Aguarde a análise da equipe responsável.\n4. Após a aprovação, seu cargo e apelido serão atualizados automaticamente.'},
 {name:'⚠️ Atenção',value:'Confira todos os dados antes de enviar. Não envie solicitações duplicadas ou informações falsas.'}
 ]:[
 {name:'📌 Requisitos para solicitar',value:'• Cumprir os requisitos do próximo cargo.\n• Apresentar prints ou outras comprovações de atividade e metas.\n• Aguardar a avaliação da equipe responsável.'},
 {name:'🔧 Como funciona?',value:'1. Clique em **Solicitar Up**.\n2. Acesse o ticket privado criado pelo bot.\n3. Envie as provas e informações necessárias.\n4. Aguarde a decisão da administração.'},
 {name:'⚠️ Atenção',value:'A promoção não é automática: toda solicitação será analisada. Não abra tickets duplicados. Após a análise, a equipe poderá fechar e excluir o ticket.'}
 ])).setFooter({text:reg?'Neon Customs • Sistema oficial de recrutamento':'Neon Customs • Sistema oficial de progressão'})],components:[row(btn(reg?'nc:register':'nc:ticket',reg?'Fazer registro':'Solicitar Up',ButtonStyle.Success))]});return i.editReply('Painel publicado.');}
 const m=await i.guild.members.fetch(i.options.getUser('membro').id),idx=rank(m),target=roles()[idx+(i.commandName==='promover'?-1:1)];if(idx<0||!target)throw Error('Não há cargo válido para esta movimentação.');if(!i.memberPermissions.has(P.Administrator)&&(m.roles.highest.position>=i.member.roles.highest.position||i.guild.roles.cache.get(target.id)?.position>=i.member.roles.highest.position))throw Error('Cargo acima da sua autoridade.');await move(i.guild,m,target);refresh(i.guild);return i.editReply(`Cargo atualizado: <@&${target.id}>`);
 }
 if(i.isButton()&&i.customId==='nc:register'){if(!cfg.approval)return say(i,'Canal de aprovação não configurado.');const modal=new ModalBuilder().setCustomId('nc:form').setTitle('Registro de integrante');for(const [key,label] of [['nome','Nome no jogo'],['pass','Passaporte'],['cargo','Cargo solicitado'],['recrutador','Quem autorizou']])modal.addComponents(row(new TextInputBuilder().setCustomId(key).setLabel(label).setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(key==='nome'?24:40)));return i.showModal(modal);}
 if(i.isModalSubmit()&&i.customId==='nc:form'){await i.deferReply({ephemeral:true});const name=i.fields.getTextInputValue('nome'),pass=i.fields.getTextInputValue('pass');const opts=roles().slice(0,25);if(!opts.length)throw Error('Nenhum cargo configurado.');await send(i.guild,cfg.approval,{embeds:[embed('SOLICITAÇÃO DE REGISTRO',`Solicitante: <@${i.user.id}>`).addFields({name:'Nome',value:name},{name:'Passaporte',value:pass},{name:'Cargo solicitado',value:i.fields.getTextInputValue('cargo')},{name:'Recrutador',value:i.fields.getTextInputValue('recrutador')})],components:[row(new StringSelectMenuBuilder().setCustomId(`nc:reg:${i.user.id}`).setPlaceholder('Aprovar com cargo').addOptions(opts.map(r=>({label:r.name,value:r.id})))),row(btn(`nc:reject:${i.user.id}`,'Recusar',ButtonStyle.Danger))],allowedMentions:{parse:[]}});return i.editReply('Solicitação enviada.');}
 if(i.isButton()&&i.customId==='nc:ticket'){await i.deferReply({ephemeral:true});if(!cfg.category||!cfg.staff)throw Error('Configure categoria e cargo responsável.');const m=await i.guild.members.fetch(i.user.id),idx=rank(m);if(idx<=0)throw Error('Não existe promoção disponível para seu cargo.');const target=roles()[idx-1];const channels=await i.guild.channels.fetch();if(channels.some(c=>c?.topic?.startsWith(`nc-up:${i.user.id}:`)))throw Error('Você já possui um ticket aberto.');const c=await i.guild.channels.create({name:`up-${i.user.id}`,type:ChannelType.GuildText,parent:cfg.category,topic:`nc-up:${i.user.id}:${target.id}`,permissionOverwrites:[{id:i.guild.id,deny:[P.ViewChannel]},{id:i.user.id,allow:[P.ViewChannel,P.SendMessages,P.AttachFiles,P.ReadMessageHistory],deny:[P.CreatePublicThreads,P.CreatePrivateThreads]},{id:cfg.staff,allow:[P.ViewChannel,P.SendMessages,P.ReadMessageHistory]},{id:bot.user.id,allow:[P.ViewChannel,P.SendMessages,P.ManageChannels,P.ReadMessageHistory]}]});await c.send({embeds:[ticketPanel(i,target)],components:[ticketActions(),row(btn('nc:upyes','Aprovar promoção',ButtonStyle.Success),btn('nc:upno','Recusar promoção',ButtonStyle.Danger))],allowedMentions:{parse:[]}});return i.editReply(`Ticket criado: ${c}`);}
 if(i.isButton()&&['nc:upnotify','nc:upleave','nc:upclose'].includes(i.customId)){
 const match=i.channel.topic?.match(/^nc-(up|closed):(\d+):(\d+)$/);if(!match)return say(i,'Ticket inválido.');const owner=match[2];const isStaff=staff(i);const action=i.customId;
 if(action==='nc:upclose'&&!isStaff)return say(i,'Somente a equipe responsável pode fechar o ticket.');
 if(action==='nc:upleave'&&i.user.id!==owner)return say(i,'Somente o solicitante pode sair por este botão.');
 if(action==='nc:upnotify'&&i.user.id!==owner&&!isStaff)return say(i,'Sem permissão.');
 if(match[1]==='closed'&&action==='nc:upnotify')return say(i,'Este ticket já foi finalizado.');
 lock=i.channel.id;if(busy.has(lock)){lock=null;return say(i,'Ticket em processamento.');}busy.add(lock);await i.deferReply({ephemeral:true});
 const current=await i.guild.channels.fetch(i.channelId,{force:true});const now=current.topic?.match(/^nc-(up|closed):(\d+):(\d+)$/);if(!now||now[2]!==owner)throw Error('Ticket inválido.');if(now[1]==='closed'&&action==='nc:upnotify')throw Error('Este ticket já foi finalizado.');
 if(action==='nc:upnotify'){const last=lastNotify.get(i.channelId)||0;if(Date.now()-last<300000)return i.editReply('Aguarde 5 minutos entre notificações.');await current.send({content:`<@&${cfg.staff}> • Atendimento solicitado por <@${i.user.id}>.`,allowedMentions:{roles:[cfg.staff],users:[]}});lastNotify.set(i.channelId,Date.now());return i.editReply('Equipe notificada.');}
 if(action==='nc:upleave'){await current.permissionOverwrites.edit(owner,{ViewChannel:false,SendMessages:false});await current.send({embeds:[embed('Solicitante saiu do ticket',`<@${owner}> saiu do atendimento. O ticket continua disponível para a equipe.`)],allowedMentions:{parse:[]}});return i.editReply('Você saiu do ticket.');}
 await current.send({embeds:[embed('🔒 Encerramento de atendimento',`Este ticket será fechado e excluído em **10 segundos**.\nEncerrado por: <@${i.user.id}>.`)],allowedMentions:{parse:[]}});
 await i.editReply('O ticket será excluído em 10 segundos.').catch(()=>{});
 await new Promise(resolve=>setTimeout(resolve,10000));
 try{await current.delete(`Ticket encerrado por ${i.user.tag}`);lastNotify.delete(i.channelId);}catch(e){await current.send({content:'Não foi possível excluir o ticket. Verifique a permissão Gerenciar Canais e tente novamente.'}).catch(()=>{});throw e;}
 return;
 }
 if((i.isButton()||i.isStringSelectMenu())&&i.customId.startsWith('nc:')){if(!staff(i))return say(i,'Sem permissão.');lock=['nc:upyes','nc:upno'].includes(i.customId)?i.channel.id:i.message.id;if(busy.has(lock)){lock=null;return say(i,'Solicitação em processamento.');}busy.add(lock);await i.deferReply({ephemeral:true});const fresh=await i.channel.messages.fetch({message:i.message.id,force:true});if(!fresh.components.length)throw Error('Solicitação já finalizada.');let id=i.customId;
 if(id.startsWith('nc:reg:')||id.startsWith('nc:reject:')){if(i.channelId!==cfg.approval)throw Error('Canal inválido.');const accepted=id.startsWith('nc:reg:');if(accepted){const target=roles().find(r=>r.id===i.values[0]);if(!target)throw Error('Cargo inválido.');const m=await i.guild.members.fetch(id.split(':')[2]);if(rank(m)>=0)throw Error('Integrante já registrado.');if(!i.memberPermissions.has(P.Administrator)&&i.guild.roles.cache.get(target.id)?.position>=i.member.roles.highest.position)throw Error('Cargo acima da sua autoridade.');const fields=fresh.embeds[0].fields;await move(i.guild,m,target,true,`${fields.find(f=>f.name==='Nome').value} | ${fields.find(f=>f.name==='Passaporte').value}`);refresh(i.guild);}await fresh.edit({embeds:[EmbedBuilder.from(fresh.embeds[0]).setColor(accepted?0x248046:0xe32940).addFields({name:'Resultado',value:`${accepted?'Aprovado com o cargo '+(roles().find(r=>r.id===i.values[0])?.name||''):'Recusado'} por ${i.user.tag}`})],components:[]});return i.editReply('Registro finalizado.');}
 if(['nc:upyes','nc:upno'].includes(id)){const match=i.channel.topic?.match(/^nc-up:(\d+):(\d+)$/);if(!match)throw Error('Ticket inválido.');const accepted=id==='nc:upyes';if(accepted){const m=await i.guild.members.fetch(match[1]),idx=rank(m),target=roles()[idx-1];if(idx<=0||target?.id!==match[2])throw Error('Cargo mudou desde a solicitação.');if(!i.memberPermissions.has(P.Administrator)&&(m.roles.highest.position>=i.member.roles.highest.position||i.guild.roles.cache.get(target.id)?.position>=i.member.roles.highest.position))throw Error('Cargo acima da sua autoridade.');await move(i.guild,m,target);refresh(i.guild);}await fresh.edit({embeds:[EmbedBuilder.from(fresh.embeds[0]).setColor(accepted?0x248046:0xe32940).addFields({name:'Resultado',value:`${accepted?'Aprovado':'Recusado'} por ${i.user.tag}`})],components:[row(btn('nc:upleave','Sair do Ticket',ButtonStyle.Secondary).setEmoji('🚪'),btn('nc:upclose','Fechar Ticket',ButtonStyle.Danger).setEmoji('🔒'))]});await i.channel.setTopic(`nc-closed:${match[1]}:${match[2]}`);await i.channel.permissionOverwrites.edit(match[1],{SendMessages:false,SendMessagesInThreads:false,CreatePublicThreads:false,CreatePrivateThreads:false});lastNotify.delete(i.channelId);return i.editReply('Solicitação finalizada. A equipe pode fechar e excluir o ticket pelo botão Fechar Ticket.');}
 }
 }catch(e){console.error('Admin:',e.message);const content=e.message.slice(0,300)||'Erro ao processar.';if(i.deferred||i.replied)await i.editReply({content}).catch(()=>{});else await say(i,content).catch(()=>{});}finally{if(lock)busy.delete(lock)}});
};
