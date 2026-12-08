const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const CITIES=["Libreville","Port-Gentil","Franceville","Oyem","Lambaréné","Mouila","Tchibanga","Koulamoutou","Makokou","Bitam"];
const CFG=window.ET_CONFIG||{},sb=window.supabase?window.supabase.createClient(CFG.url,CFG.key):null;
const KM="et_mine";let mine=[];try{mine=JSON.parse(localStorage.getItem(KM)||"[]")}catch(e){}
const saveMine=()=>{try{localStorage.setItem(KM,JSON.stringify(mine))}catch(e){}};
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fcfa=n=>Math.round(n).toLocaleString("fr-FR")+" FCFA";
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,10);
const isToday=ts=>new Date(ts).toDateString()===new Date().toDateString();
const hm=t=>String(t||"").slice(0,5);
const P={a:500,b:300},fees=n=>(n<=2?P.a:P.b)*n; // aperçu : le serveur recalcule les frais
const v=id=>($("#"+id)?.value||"").trim();
const field=(id,l,x="")=>`<label>${l}<input id="${id}" ${x}></label>`;
const opts=(a,s)=>a.map(c=>`<option${c===s?" selected":""}>${esc(c)}</option>`).join("");
const toast=m=>{const t=$("#toast");t.textContent=m;t.className="on";setTimeout(()=>t.className="",3200)};
const msg=t=>{const e=$("#msg");if(e)e.textContent=t;toast(t)};
const empty=m=>`<div class="card empty"><svg class="ic big"><use href="#bus"/></svg><p>${m}</p></div>`;
const step=n=>`<div class="steps">${["Infos","Paiement","Billet"].map((l,i)=>`<i class="${i+1<n?"d":i+1===n?"on":""}">${l}</i>`).join("")}</div>`;
const ban=(i,t,d)=>`<div class="ban"><svg class="ic"><use href="#${i}"/></svg><div><b>${t}</b><span>${d}</span></div></div>`;
const HERO=`<div class="hero"><div class="hero-t"><b>Voyagez l'esprit libre</b><span>Réservez votre place de bus partout au Gabon</span></div></div>`;
const ST={reserve:"réservé",valide:"validé",annule:"annulé"};
let S={v:"home",q:{},list:[],sel:null,bk:null,tk:null,tks:[],me:null,lg:[],vy:[],adm:false,st:null,tl:[],tab:"in"};
const go=(x,o={})=>{Object.assign(S,o,{v:x});render();scrollTo(0,0)};
const rpc=async(n,a)=>{const{data,error}=await sb.rpc(n,a);if(error)throw error;return data};
async function loadMe(){S.me=null;const{data:{user}}=await sb.auth.getUser();if(!user)return;let{data}=await sb.from("transporteurs").select("*").eq("user_id",user.id).maybeSingle();const m=user.user_metadata||{};
if(!data&&m.societe){({data}=await sb.from("transporteurs").insert({user_id:user.id,societe:m.societe,gestionnaire:m.gestionnaire,telephone:m.telephone}).select().single())}S.me=data||null}
async function loadDash(){const id=S.me.id,[a,b]=await Promise.all([sb.from("lignes").select("id,depart,destination").eq("transporteur_id",id).order("created_at"),sb.from("voyages").select("id,date_voyage,heure_depart,heure_arrivee,places,prix_fcfa,lignes(depart,destination),reservations(nb_passagers,statut,prix_billets_fcfa,remboursement_fcfa,created_at,valide_a)").eq("transporteur_id",id).order("date_voyage").order("heure_depart")]);if(a.error)throw a.error;if(b.error)throw b.error;S.lg=a.data;S.vy=b.data}
async function loadAdmin(){S.st=await rpc("admin_stats");const r=await sb.from("transporteurs").select("id,societe,telephone,statut").order("created_at");if(r.error)throw r.error;S.tl=r.data}
async function loadTks(){S.tks=(await Promise.all(mine.map(m=>rpc("get_ticket",{p_id:m.id,p_telephone:m.tel}).catch(()=>null)))).filter(Boolean).reverse()}
const V={
home(){const q=S.q;return HERO+`<div class="card"><div class="route"><label>Départ<select id="f">${opts(CITIES,q.f||"Libreville")}</select></label><button class="swap" data-a="swap" aria-label="Inverser départ et destination"><svg class="ic"><use href="#swap"/></svg></button><label>Destination<select id="t">${opts(CITIES,q.t||"Port-Gentil")}</select></label></div><label>Date<input id="d" type="date" min="${today()}" value="${q.d||today()}"></label><button data-a="search">Voir les départs</button></div>`},
list(){const{f,t,d}=S.q;return `<h2>${esc(f)} → ${esc(t)}</h2><p class="m">${d}</p>`+(S.list.length?S.list.map(x=>{const l=x.places_restantes,n=esc(x.societe);return `<div class="card tr"><div class="av">${n[0]||"?"}</div><div class="tm"><b>${hm(x.heure_depart)}</b><u></u><b>${hm(x.heure_arrivee)}</b><span>${n}</span></div><div class="r"><b>${fcfa(x.prix_fcfa)}</b><em class="${l<=5?"low":""}">${l} places</em><button class="sm" data-a="pick" data-id="${x.id}">Choisir</button></div></div>`}).join(""):empty("Aucun départ pour cette date. Essayez un autre jour."))+`<button class="ghost" data-a="back">Modifier la recherche</button>`},
book(){const n=Math.min(6,S.sel.places_restantes);return step(1)+`<h2>Vos informations</h2><div class="card">${field("nm","Nom")}${field("pn","Prénom")}${field("tel","Téléphone",'type="tel"')}<label>Passagers<select id="px">${[...Array(n)].map((_,i)=>`<option>${i+1}</option>`).join("")}</select></label><button data-a="topay">Continuer vers le paiement</button></div>`},
pay(){const b=S.bk,tk=S.sel.prix_fcfa*b.px,fe=fees(b.px);return step(2)+`<h2>Paiement</h2><div class="card"><div class="row"><span>Billet × ${b.px}</span><b>${fcfa(tk)}</b></div><div class="row"><span>Frais de plateforme</span><b>${fcfa(fe)}</b></div><div class="row tot"><span>Total</span><b>${fcfa(tk+fe)}</b></div></div><div class="card"><label class="op"><input type="radio" name="op" value="Airtel Money" checked> Airtel Money</label><label class="op"><input type="radio" name="op" value="Moov Money"> Moov Money</label>${field("pin","Code PIN (démo)",'type="password" inputmode="numeric" maxlength="4"')}<button data-a="paid">Payer ${fcfa(tk+fe)}</button></div>`},
ticket(){const r=S.tk;if(!r)return V.home();const left=new Date(r.cree_le).getTime()+r.fenetre_min*6e4-Date.now(),can=r.statut==="reserve"&&left>0;
return step(3)+`<div class="stub"><div class="top"><div class="tl"><svg class="ic"><use href="#bus"/></svg>Easy Transport Gabon</div><small>${esc(r.societe)}</small><h2>${esc(r.depart)} → ${esc(r.destination)}</h2><p>${r.date} · ${hm(r.dep)} → ${hm(r.arr)}</p></div><div class="cut"></div><div class="bot"><p>${esc(r.nom)} ${esc(r.prenom)} · ${esc(r.telephone)}<br>${r.pax} passager(s) · ${fcfa(r.prix)}</p><div class="code">${esc(r.code)}</div><p class="m">Statut : ${ST[r.statut]}. Présentez ce code à l'embarquement.</p></div></div>`+(can?`<p class="m">Annulation possible encore ${Math.floor(left/6e4)} min : ${r.pct} % du billet remboursé.</p><button class="danger" data-a="cancel">Annuler et être remboursé</button>`:r.statut==="annule"?`<p class="m">Billet annulé. Remboursement : ${fcfa(r.rembourse)}.</p>`:`<button disabled>Annulation fermée</button>`)},
mine(){return `<h2>Mes billets</h2>`+(S.tks.length?S.tks.map(r=>`<div class="card trip"><div><b>${esc(r.depart+" → "+r.destination)}</b><span>${r.date} · ${hm(r.dep)} · ${ST[r.statut]}</span></div><button class="sm" data-a="open" data-id="${r.id}">Ouvrir</button></div>`).join(""):empty("Aucun billet sur cet appareil. Réservez un premier trajet."))},
pro(){const up=S.tab==="up";return ban("user","Espace transporteur","Gérez vos lignes, voyages et validations")+`<div class="tabs"><button class="${up?"":"on"}" data-a="ptab" data-t="in">Connexion</button><button class="${up?"on":""}" data-a="ptab" data-t="up">Inscription</button></div><div class="card">${up?field("cn","Nom de la société")+field("cm","Nom du gestionnaire")+field("ct","Téléphone",'type="tel"'):""}${field("ce","E-mail",'type="email" autocapitalize="none"')}${field("cp","Mot de passe (6 caractères minimum)",'type="password"')}<p id="msg" style="color:#b3261e;font-weight:700;margin:8px 0"></p><button data-a="${up?"psignup":"plogin"}">${up?"Créer mon compte":"Se connecter"}</button></div>`},
dash(){const c=S.me;if(!c)return V.pro();const R=S.vy.flatMap(x=>x.reservations||[]),sold=x=>(x.reservations||[]).filter(r=>r.statut!=="annule").reduce((s,r)=>s+r.nb_passagers,0);
const ca=R.filter(r=>isToday(r.created_at)).reduce((s,r)=>s+r.prix_billets_fcfa-(r.remboursement_fcfa||0),0),wait=R.filter(r=>r.statut==="reserve").length,val=R.filter(r=>r.valide_a&&isToday(r.valide_a)).length;
const row=x=>`<div class="card trip"><div><b>${esc(x.lignes.depart)} → ${esc(x.lignes.destination)}</b><span>${x.date_voyage} · ${hm(x.heure_depart)} → ${hm(x.heure_arrivee)}</span></div><div class="r"><b>${sold(x)}/${x.places}</b><span>${Math.round(sold(x)/x.places*100)} %</span></div></div>`;
const full=S.vy.filter(x=>sold(x)>=x.places),open=S.vy.filter(x=>sold(x)<x.places);
return `<h2>${esc(c.societe)}</h2><div class="kpis"><div><b>${fcfa(ca)}</b>CA du jour</div><div><b>${wait}</b>en attente</div><div><b>${val}</b>validés</div></div>
<div class="card">${field("vc","Code personnel du passager")}<button data-a="validate">Valider le billet</button></div>
<div class="card"><b>Mes lignes</b><label>Départ<select id="lf">${opts(CITIES,"Libreville")}</select></label><label>Destination<select id="lt">${opts(CITIES,"Port-Gentil")}</select></label><button class="ghost" data-a="addline">Ajouter la ligne</button></div>
<div class="card"><b>Nouveau voyage</b>${S.lg.length?`<label>Ligne<select id="ln">${S.lg.map(l=>`<option value="${l.id}">${esc(l.depart)} → ${esc(l.destination)}</option>`).join("")}</select></label>${field("dt","Date",`type="date" min="${today()}" value="${today()}"`)}${field("st","Places",'type="number" min="1" value="50"')}${field("dp","Heure de départ",'type="time"')}${field("ar","Heure d'arrivée",'type="time"')}${field("pr","Prix du billet (FCFA)",'type="number" min="0"')}<button data-a="addtrip">Ajouter le voyage</button>`:`<p class="m">Ajoutez d'abord une ligne.</p>`}</div>
<h2>Voyages en cours</h2>${open.length?open.map(row).join(""):empty("Aucun voyage programmé.")}${full.length?`<details><summary>Voyages complets (${full.length})</summary>${full.map(row).join("")}</details>`:""}<button class="ghost" data-a="pout">Déconnexion</button>`},
admin(){if(!S.adm)return `<h2>Accès administrateur</h2><div class="card">${field("ae","E-mail",'type="email" autocapitalize="none"')}${field("ap","Mot de passe",'type="password"')}<label class="op"><input type="checkbox" data-a="showpw"> Afficher le mot de passe</label><p id="msg" style="color:#b3261e;font-weight:700;margin:8px 0"></p><button data-a="alogin">Entrer</button></div>`;
const s=S.st||{};return `<h2>Administration</h2><div class="kpis" style="grid-template-columns:repeat(2,1fr)"><div><b>${s.transporteurs??0}</b>transporteurs inscrits</div><div><b>${fcfa(s.commissions||0)}</b>commissions billets</div></div><h2>Transporteurs</h2>`+(S.tl.length?S.tl.map(c=>`<div class="card trip"><div><b>${esc(c.societe)}</b><span>${esc(c.telephone)} · ${c.statut}</span></div><button class="${c.statut==="actif"?"danger ":""}sm" data-a="aset" data-id="${c.id}" data-s="${c.statut==="actif"?"suspendu":"actif"}">${c.statut==="actif"?"Suspendre":"Réactiver"}</button></div>`).join(""):empty("Aucun transporteur inscrit."))+`<div class="card"><b>Ajouter un administrateur</b>${field("ne","E-mail d'un compte déjà créé",'type="email"')}<button class="ghost" data-a="aadd">Ajouter</button></div><button class="ghost" data-a="aout">Quitter</button>`}
};
const A={
nav:async b=>{const t=b.dataset.v;if(t==="mine")await loadTks();if(t==="pro"&&S.me){await loadDash();return go("dash")}go(t)},
admgo:()=>go("admin"),
swap:()=>{const f=$("#f"),t=$("#t"),x=f.value;f.value=t.value;t.value=x},
showpw:()=>{const p=$("#ap");p.type=p.type==="password"?"text":"password"},
back:()=>go("home"),
search:async()=>{const q={f:v("f"),t:v("t"),d:v("d")};if(q.f===q.t||!q.d)return toast("Choisissez deux villes différentes et une date");S.list=await rpc("search_voyages",{p_depart:q.f,p_destination:q.t,p_date:q.d});go("list",{q})},
pick:b=>go("book",{sel:S.list.find(x=>x.id===b.dataset.id)}),
topay:()=>{const k={nm:v("nm"),pn:v("pn"),tel:v("tel"),px:+v("px")};if(!k.nm||!k.pn||k.tel.replace(/\D/g,"").length<6)return toast("Renseignez nom, prénom et téléphone");go("pay",{bk:k})},
paid:async()=>{if(!/^\d{4}$/.test(v("pin")))return toast("Entrez un code PIN à 4 chiffres");const k=S.bk,r=await rpc("create_reservation",{p_voyage:S.sel.id,p_nom:k.nm,p_prenom:k.pn,p_telephone:k.tel,p_pax:k.px,p_operateur:$("[name=op]:checked").value});mine.push({id:r.id,tel:k.tel});saveMine();S.tk=await rpc("get_ticket",{p_id:r.id,p_telephone:k.tel});go("ticket")},
cancel:async()=>{if(!confirm("Annuler ce billet ?"))return;S.tk=await rpc("cancel_reservation",{p_id:S.tk.id,p_telephone:S.tk.telephone});toast("Billet annulé. Remboursement : "+fcfa(S.tk.rembourse)+" (démo)");render()},
open:b=>go("ticket",{tk:S.tks.find(r=>r.id===b.dataset.id)}),
ptab:b=>{S.tab=b.dataset.t;render()},
psignup:async()=>{const m={societe:v("cn"),gestionnaire:v("cm"),telephone:v("ct")},e=v("ce"),p=v("cp");if(!m.societe||!m.gestionnaire||!m.telephone||!/\S+@\S+\.\S+/.test(e)||p.length<6)return msg("Complétez tous les champs (mot de passe : 6 caractères minimum).");const{data,error}=await sb.auth.signUp({email:e,password:p,options:{data:m}});if(error)throw error;if(!data.session)return msg("Compte créé. Confirmez votre e-mail, puis connectez-vous.");await loadMe();await loadDash();go("dash")},
plogin:async()=>{const{error}=await sb.auth.signInWithPassword({email:v("ce"),password:v("cp")});if(error)throw error;await loadMe();if(!S.me){await sb.auth.signOut();throw new Error("Aucun compte transporteur pour cet e-mail.")}await loadDash();go("dash")},
pout:async()=>{await sb.auth.signOut();S.me=null;go("pro")},
addline:async()=>{const f=v("lf"),t=v("lt");if(f===t)return toast("Choisissez deux villes différentes");const{error}=await sb.from("lignes").insert({transporteur_id:S.me.id,depart:f,destination:t});if(error)throw error;await loadDash();render()},
addtrip:async()=>{const x={transporteur_id:S.me.id,ligne_id:v("ln"),date_voyage:v("dt"),places:+v("st"),heure_depart:v("dp"),heure_arrivee:v("ar"),prix_fcfa:+v("pr")};if(!x.ligne_id||!x.date_voyage||!x.heure_depart||!x.heure_arrivee||!(x.places>0)||v("pr")===""||!(x.prix_fcfa>=0))return toast("Complétez tous les champs");const{error}=await sb.from("voyages").insert(x);if(error)throw error;await loadDash();toast("Voyage ajouté");render()},
validate:async()=>{const r=await rpc("validate_ticket",{p_code:v("vc")});await loadDash();toast("Billet validé : "+r.nom+" "+r.prenom);render()},
alogin:async()=>{const{data,error}=await sb.auth.signInWithPassword({email:v("ae"),password:v("ap")});if(error)throw error;const a=await sb.from("admin_users").select("role").eq("user_id",data.user.id).maybeSingle();if(!a.data){await sb.auth.signOut();throw new Error("Accès refusé : ce compte n'est pas administrateur.")}S.me=null;S.adm=true;await loadAdmin();render()},
aset:async b=>{await rpc("admin_set_transporteur_statut",{p_id:b.dataset.id,p_statut:b.dataset.s});await loadAdmin();render()},
aadd:async()=>{await rpc("admin_add_admin",{p_email:v("ne")});toast("Administrateur ajouté")},
aout:async()=>{await sb.auth.signOut();S.adm=false;go("home")}
};
const human=e=>/Invalid login/i.test(e.message)?"E-mail ou mot de passe incorrect.":/not confirmed/i.test(e.message)?"Confirmez d'abord votre e-mail, puis reconnectez-vous.":/already registered/i.test(e.message)?"Cet e-mail a déjà un compte.":/rate limit/i.test(e.message)?"Trop de tentatives, réessayez dans quelques minutes.":e.code==="23505"?"Déjà enregistré.":(e.message||"Une erreur est survenue.");
const NAV={list:"home",book:"home",pay:"home",ticket:"mine",dash:"pro",admin:"home"};
function render(){$("#app").innerHTML=sb?V[S.v]():empty("Impossible de joindre le serveur. Vérifiez votre connexion internet.");const n=NAV[S.v]||S.v;$$("nav button").forEach(b=>b.classList.toggle("on",b.dataset.v===n))}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-a]");if(!b||!A[b.dataset.a]||!sb)return;const bt=b.tagName==="BUTTON";try{if(bt)b.disabled=true;await A[b.dataset.a](b)}catch(err){msg(human(err))}finally{if(bt)b.disabled=false}});
setInterval(()=>{if(S.v==="ticket")render()},30000);
render();
if(sb)(async()=>{try{const r=await sb.from("parametres").select("cle,valeur");(r.data||[]).forEach(p=>{if(p.cle==="frais_par_passager_1_2")P.a=p.valeur;if(p.cle==="frais_par_passager_3_plus")P.b=p.valeur});await loadMe()}catch(e){}})();
if("serviceWorker"in navigator)navigator.serviceWorker.register("sw.js");
