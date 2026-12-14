"""Source-grounded product launch explainer. Output-only: no application edits."""
from pathlib import Path
import json,re
P=Path(__file__).resolve().parent
C=P/'composition'; D=C/'compositions'; D.mkdir(exist_ok=True)
brand=(C/'assets/brand-lockup.html').read_text(encoding='utf-8')
SCENES=[('promise',0,3,'FOOD RELIEF, WITH A PLAN','Scarce food. Many needs.','Make every kilogram count.'),('command',3,3,'COMMAND CENTRE','See the whole picture.','Track supply, demand, shortages and fairness.'),('people',6,4,'RELIEF CENTRES + FAMILY DEMANDS','Plan around people.','Record needs. Set priorities. Include vulnerable families.'),('stock',10,3,'RESOURCE INVENTORY','Use the right stock first.','Track food, expiry dates and nutrition.'),('math',13,4,'MATHEMATICAL LAB','Turn food into feasible kits.','Explore partitions, estimates and ration-kit combinations.'),('allocate',17,5,'ALLOCATION ENGINE','Make the trade-offs visible.','Compare fair splits within supply and nutrition limits.'),('pulse',22,3,'RELIEF PULSE','Move surplus toward shortage.','Propose transfers. Approve. Track delivery.'),('simulate',25,3,'EMERGENCY SIMULATOR','Test the unexpected.','Simulate less supply or more demand before dispatch.'),('impact',28,3,'IMPACT ANALYTICS','Measure who gets covered.','Compare fairness, vulnerable-family coverage and trends.'),('explain',31,3,'AI DECISION ASSISTANT','Understand the decision.','Ask why. Get explanations from verified records.'),('report',34,3,'REPORTS + SETTINGS','Keep every decision reviewable.','Export reports. Set defaults and accessibility preferences.'),('close',37,3,'ANNA-SETU','Mathematical intelligence.','Human impact.')]
plan='''# ANNA-SETU — Every kilogram has a journey
User correction: a product launch explainer using motion graphics, never a screenshot tour. Explicit duration 40 seconds; no narration. English on-screen copy, music, sparse SFX.

## Planning rubric
1. Product: humanitarian resource planning and equitable food allocation.
2. Audience: relief coordinators who must understand what each capability does.
3. Promise: source line “Mathematical intelligence. Human impact.”
4. Source visual: original ANNA-SETU sprout/arch logo; exact product feature names and source-grounded capabilities. No screenshot is necessary or used.
5. Hook: scarce parcels face many needs; a branching line turns scarcity into a plan.
6. Tone: polished product launch, warm editorial cream and deep green, large explanatory typography.
7. Flow: see → record → manage → package → allocate → redistribute → simulate → measure → explain → export.
8. Restraint: diagram examples are conceptual, never live results. No invented performance claims, AI answers, beneficiary records or operational dispatch.
9. Delivery: local 1920×1080, 30fps, 40 seconds with best-frame poster and share caption.

## LOOK
Cream #F6F3EC / forest #183F34 / green #0C7A58; sage #DFEBCF, peach #F5DBC5, yellow #EFE6AD. Inter, Fraunces italic, JetBrains Mono. Oversized editorial headlines, rounded geometric food parcels, diagram lines and purposeful transformations. 160px margins; diagrams occupy lower 600px. Alternate cream and forest chapters. No browser chrome, screenshot panels, floating loops or narration.

## Source evidence
frontend/src/layouts/CommandLayout.tsx names all 12 workspace features and their functions. ResourceInventoryPage, MathLabPage, AllocationEnginePage, ReliefPulsePage, EmergencySimulatorPage, ImpactAnalyticsPage, AiAssistantPage, ReportsPage and SettingsPage supply detailed behavior. AI explains verified records, never changes them. FEFO/nutrition optimization requires backend, so portray capability conceptually, never a successful live run. Settings shown only as a conceptual video graphic, not a real configuration change.

## Music cue guidance
Reuse bundled brag vol-12 track, 0.22 gain, .25s fade-in / 1.1s fade-out. Strong cue 17.47: solver inputs lock at 17.47. 22.93: transfer parcel leaves near 22.93. Readability determines all other timing. Existing extracted RMS data subtly modulates the small branded sprout halo. Sparse soft reveal/bong accents on purposeful actions. No voice track.

## Storyboard
'''
for n,s,d,k,h,e in SCENES: plan+=f'- {s:g}–{s+d:g}s / {k}: {h} {e}\n'
plan+='''
Animated proof: command streams converge; family needs grow into priority-weighted groups; expiry queue advances first-expiring food; an 8kg example splits into 5+3 then 3+3+2; six solver stages feed distinct proportional shares; surplus parcel follows an approved transfer line; shock slider changes coverage bars; analytics draws coverage, fairness and historical trend; question links to verified-record evidence; report branches into MD/JSON/CSV/PDF while local preference toggles illustrate settings. Every explanatory sentence remains settled for its scene. All example diagrams are labelled illustrative.
'''
(P/'brag-plan.md').write_text(plan,encoding='utf-8')
(P/'composition-brief.md').write_text('''# Hyperframes composition brief
Objective: explain what every core ANNA-SETU feature does through a connected product launch motion-graphics film. User explicitly rejects screen tours.
Output: composition/ → brag.mp4, 40s, 1920×1080, 30fps. No narration. Original source logo and feature names satisfy source-material requirement.
LOOK, source grounding, storyboard, exact copy and audio direction: brag-plan.md.
Use one editable sub-composition per feature chapter. Deterministic GSAP timelines, local fonts/music/runtime. The installed chart-story registry primitive supplies baseline-growing bars, drawn-line and progress geometry; adapt to brand and conceptual labels, without fabricated performance statistics. Purposeful transitions follow the food parcel motif. Alternate forest/cream and vary graphic grammar. Audit text layout and contrast, inspect settled frames of every scene, preview then render because user requests the video. Keep backend, credentials, configuration and app ports untouched.
''',encoding='utf-8')
CSS='''*{box-sizing:border-box;margin:0}html,body{width:1920px;height:1080px;overflow:hidden;background:#F6F3EC}body{font-family:Inter,sans-serif}.clip{position:absolute;inset:0}.ground{position:absolute;inset:0;background:#F6F3EC}.world{position:absolute;inset:0;color:#183F34}.dark .ground{background:#183F34}.dark .world{color:#F6F3EC}.brand{position:absolute;left:160px;top:54px;display:flex;align-items:center;gap:14px;font-size:29px;font-weight:600}.brand svg{width:46px;height:46px}.kicker{position:absolute;top:150px;left:160px;font:28px 'JetBrains Mono';letter-spacing:1px;color:#0C7A58}.dark .kicker{color:#DFEBCF}.headline{position:absolute;left:156px;top:205px;max-width:1610px;font-size:86px;letter-spacing:-4px;line-height:1.12;font-weight:400}.explanation{position:absolute;left:162px;top:322px;font-size:34px;line-height:1.4;max-width:1590px}.stage{position:absolute;left:160px;top:450px;width:1600px;height:475px}.foot{position:absolute;left:160px;bottom:62px;font:28px 'JetBrains Mono';color:#53665B}.dark .foot{color:#C9D8CB}.chapter{position:absolute;right:160px;top:64px;font:28px 'JetBrains Mono'}.tile{position:absolute;border:2px solid #A6BDA8;border-radius:28px;padding:28px;background:#DFEBCF;color:#183F34;font-size:33px}.tile strong{display:block;font-size:54px;font-weight:500;letter-spacing:-2px;margin-bottom:12px}.peach{background:#F5DBC5}.yellow{background:#EFE6AD}.white{background:#F6F3EC}.dark .tile{border-color:#C5D4C3}.pill{position:absolute;border:2px solid currentColor;padding:15px 26px;border-radius:60px;font-size:31px;white-space:nowrap}.parcel{position:absolute;width:84px;height:84px;border-radius:16px;background:#0C7A58;border:2px solid #183F34}.parcel:after{content:'';position:absolute;left:37px;top:0;height:100%;width:7px;background:#DFEBCF}.dark .parcel{background:#DFEBCF}.dark .parcel:after{background:#0C7A58}.line{position:absolute;height:3px;background:currentColor;transform-origin:left center}.label{position:absolute;font-size:30px;line-height:1.4}.big{font-size:104px;letter-spacing:-5px;line-height:1.05}.serif{font-family:Fraunces,serif;font-style:italic}.svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}.meter{position:absolute;width:350px;height:18px;border-radius:15px;background:#BBCEC0;overflow:hidden}.fill{height:100%;width:100%;background:#0C7A58;transform-origin:left}.dark .fill{background:#DFEBCF}.ring{fill:none;stroke:#0C7A58;stroke-width:20;stroke-linecap:round}.diagram-label{font:30px Inter,sans-serif;fill:currentColor}.hero-mark{position:absolute;left:1060px;top:25px;width:370px;height:370px;color:#0C7A58}.hero-mark svg{width:100%;height:100%}.dark .hero-mark{color:#DFEBCF}.halo{position:absolute;border:2px solid currentColor;border-radius:50%;width:410px;height:410px;left:1040px;top:5px;opacity:.35}.end-word{font-size:122px;letter-spacing:-6px}.path{fill:none;stroke:currentColor;stroke-width:4;stroke-linecap:round}.dot{fill:#0C7A58}.dark .dot{fill:#DFEBCF}.mini{font-size:29px}.bar{position:absolute;bottom:85px;width:96px;border-radius:14px 14px 0 0;background:#0C7A58;transform-origin:bottom}.dark .bar{background:#DFEBCF}.toggle{position:absolute;right:30px;top:30px;width:90px;height:48px;border-radius:30px;background:#0C7A58}.knob{position:absolute;top:6px;left:6px;width:36px;height:36px;border-radius:50%;background:#F6F3EC}.wipe{position:absolute;inset:0;background:#DFEBCF;transform-origin:right center;z-index:20}'''
(C/'assets/film.css').write_text(CSS,encoding='utf-8')
def tile(x,y,w,h,text,cls=''):
 return f'<div class="tile reveal {cls}" style="left:{x}px;top:{y}px;width:{w}px;height:{h}px">{text}</div>'
def label(x,y,text,cls=''):
 return f'<div class="label {cls}" style="left:{x}px;top:{y}px">{text}</div>'
def parcel(x,y,cls=''):
 return f'<div class="parcel {cls}" style="left:{x}px;top:{y}px"></div>'
def line(x,y,w,cls=''):
 return f'<div class="line {cls}" style="left:{x}px;top:{y}px;width:{w}px"></div>'
def pill(x,y,text,cls=''):
 return f'<div class="pill {cls}" style="left:{x}px;top:{y}px">{text}</div>'
def svg(body): return f'<svg class="svg" viewBox="0 0 1600 475" aria-hidden="true">{body}</svg>'
def drawpaths():return "tl.fromTo('.path',{strokeDasharray:1800,strokeDashoffset:1800},{strokeDashoffset:0,duration:1.05,stagger:.08,ease:'power2.inOut'},.3);"
hosts=[]
energy=json.loads((C/'assets/music/audio-data.json').read_text())['frames']
for idx,(name,start,dur,kicker,head,explain) in enumerate(SCENES):
 dark=name in ['command','allocate','simulate','explain','close']
 art=''; motion=''
 if name=='promise':
  art=label(0,30,'One supply.', 'big')+label(0,160,'Many needs.','big serif')+''.join(parcel(680+i*105,15,'grain') for i in range(3))+svg('<path class="path" d="M825 130V220H1270M825 220H580M580 220V340M825 220V340M1270 220V340"/>')+''.join(pill(x,355,'Family needs','need') for x in [475,720,1165])
  motion="tl.fromTo('.grain',{y:-75,opacity:0},{y:0,opacity:1,duration:.5,stagger:.1,ease:'expo.out'},.05);"+drawpaths()+"tl.fromTo('.need',{scale:.7,opacity:0},{scale:1,opacity:1,duration:.4,stagger:.09,ease:'back.out(1.1)'},.8);"
 elif name=='command':
  art=tile(0,35,370,170,'<strong>Supply</strong>Available food')+tile(0,245,370,170,'<strong>Demand</strong>Family needs','peach')+svg('<path class="path" d="M380 112H600V220H715M380 317H600V220"/><path class="path" d="M940 220H1110V110H1220M1110 220V330H1220"/>')+tile(710,130,250,185,'<strong>One</strong>overview','yellow')+pill(1210,65,'Shortage alerts')+pill(1210,285,'Fairness checks')
  motion=drawpaths()+"tl.fromTo('.tile',{scale:.85,opacity:0},{scale:1,opacity:1,duration:.5,stagger:.12,ease:'power4.out'},.1);tl.fromTo('.pill',{x:-35,opacity:0},{x:0,opacity:1,duration:.4,stagger:.2},1.2);"
 elif name=='people':
  art=tile(0,25,520,350,'<strong>Relief Centres</strong>Location<br>Shortage<br>Priority weight','white')+''.join(tile(660+i*300,45+i*28,270,230,f'<strong>{t}</strong>{b}',c) for i,(t,b,c) in enumerate([('Needs','Rations',''),('People','Households','peach'),('Priority','Vulnerability','yellow')]))+svg('<path class="path" d="M530 200H620M795 310V410H1450V340"/>')+label(665,405,'Family Demands → needs that shape the plan')
  motion="tl.fromTo('.tile',{x:100,opacity:0},{x:0,opacity:1,duration:.55,stagger:.14,ease:'expo.out'},.15);"+drawpaths()
 elif name=='stock':
  art=''.join(tile(i*390,30,350,280,f'<strong>{t}</strong>{s}<br><br>{b}',c) for i,(t,s,b,c) in enumerate([('Rice','Expires first','SEND FIRST','yellow'),('Pulses','Expires later','Protein',''),('Oil','Expires later','Energy','peach')]))+label(0,425,'FEFO = first-expiring stock leaves first.')+parcel(1320,320,'moving')
  motion="tl.fromTo('.tile',{y:35,opacity:0},{y:0,opacity:1,duration:.45,stagger:.1,ease:'power4.out'},.1);tl.fromTo('.moving',{x:-1300},{x:0,duration:1.1,ease:'power2.inOut'},.85);"
 elif name=='math':
  art=label(0,35,'8 kg','big')+label(0,175,'One ration.\nMany possible kits.','mini')+''.join(tile(420+i*300,40,270,150,f'<strong>{t}</strong>kg per pack',c+' first') for i,(t,c) in enumerate([('5',''),('3','peach')]))+''.join(tile(420+i*300,245,270,150,f'<strong>{t}</strong>kg per pack',c+' second') for i,(t,c) in enumerate([('3',''),('3','peach'),('2','yellow')]))+pill(1370,70,'5 + 3')+pill(1370,275,'3 + 3 + 2')+label(0,410,'Integer partitions • Hardy–Ramanujan estimates • 3D exploration')
  motion="tl.fromTo('.first',{scaleX:0,opacity:0},{scaleX:1,opacity:1,duration:.65,stagger:.15,ease:'expo.out'},.15);tl.fromTo('.second',{y:-60,opacity:0},{y:0,opacity:1,duration:.65,stagger:.1,ease:'power4.out'},1.2);"
 elif name=='allocate':
  art=pill(0,0,'Resources → Centres → Supply → Strategy → Review → Results')+tile(0,130,370,230,'<strong>Available</strong>Food + constraints','yellow')+svg('<path class="path" d="M390 240H710M920 240H1100M1100 240V130H1200M1100 240V350H1200"/>')+tile(710,130,240,230,'<strong>Fair</strong>allocation','white')+tile(1210,70,340,140,'Need-based shares')+tile(1210,285,340,140,'Nutrition + FEFO','peach')+label(0,405,'Equal • Proportional • Max-min fairness')
  motion="// beat-locked: input lock at 17.47s\ntl.fromTo('.tile',{scale:.8,opacity:0},{scale:1,opacity:1,duration:.6,stagger:.12,ease:'power4.out'},.47);"+drawpaths()+"tl.fromTo('.pill',{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)',duration:1,ease:'power2.inOut'},.12);tl.fromTo('.label',{opacity:0},{opacity:1,duration:.4},1.5);"
 elif name=='pulse':
  art=tile(0,95,420,230,'<strong>Surplus</strong>Food available','')+tile(1150,95,450,230,'<strong>Shortage</strong>Food needed','peach')+line(440,210,690)+parcel(470,166,'transfer')+pill(450,360,'Proposed → Approved → Delivered')
  motion="// beat-locked: parcel departure at 22.93s\ntl.fromTo('.transfer',{x:0},{x:580,duration:1.4,ease:'power2.inOut'},.93);tl.fromTo('.line',{scaleX:0},{scaleX:1,duration:.65},.2);tl.fromTo('.pill',{opacity:0},{opacity:1,duration:.3},.55);"
 elif name=='simulate':
  art=label(0,25,'Supply shock')+line(0,110,570)+parcel(440,68,'slider')+label(0,215,'Demand surge')+line(0,300,570)+parcel(50,258,'surge')+label(850,20,'Coverage under pressure')+''.join(f'<div class="bar shock" style="left:{850+i*180}px;height:{h}px"></div>' for i,h in enumerate([280,200,310]))+''.join(label(838+i*180,410,t) for i,t in enumerate(['Centre A','Centre B','Centre C']))
  motion="tl.fromTo('.slider',{x:0},{x:-250,duration:1,ease:'power2.inOut'},.5);tl.fromTo('.surge',{x:0},{x:300,duration:1,ease:'power2.inOut'},.6);tl.fromTo('.shock',{scaleY:1},{scaleY:.6,duration:1,stagger:.12,ease:'power2.inOut'},.8);"
 elif name=='impact':
  art=svg('<circle cx="185" cy="200" r="140" fill="none" stroke="#CCD8C9" stroke-width="20"/><circle class="ring" cx="185" cy="200" r="140" stroke-dasharray="880" stroke-dashoffset="150" transform="rotate(-90 185 200)"/><path class="path" d="M550 320L700 270L850 285L1000 170L1150 190L1300 100L1520 65"/>')+label(102,180,'Coverage')+label(570,365,'Historical fairness trends')+pill(50,390,'Vulnerable families')+pill(1130,365,'Compare outcomes')
  motion="tl.fromTo('.ring',{strokeDashoffset:880},{strokeDashoffset:150,duration:1.2,ease:'power2.out'},.2);"+drawpaths()
 elif name=='explain':
  art=tile(0,45,660,230,'<strong>“Why this allocation?”</strong>Ask the AI assistant.','white')+svg('<path class="path" d="M680 160H930M1080 240V330H650"/>')+tile(950,45,600,230,'<strong>Verified records</strong>Evidence behind the explanation','')+pill(300,350,'Explain decisions • Keep operational records intact')
  motion="tl.fromTo('.tile',{scale:.9,opacity:0},{scale:1,opacity:1,duration:.55,stagger:.25,ease:'power4.out'},.1);"+drawpaths()
 elif name=='report':
  art=tile(0,20,650,230,'<strong>Allocation report</strong>Review → Download → Share','white')+''.join(pill(i*160,300,t,'format') for i,t in enumerate(['MD','JSON','CSV','PDF']))+tile(840,20,760,165,'<strong>Operational defaults</strong>Rations + fairness objective','')+tile(840,220,760,165,'<strong>Accessibility</strong>Theme + motion preferences','peach')+'<div class="toggle" style="left:1450px;top:260px"><div class="knob"></div></div>'
  motion="tl.fromTo('.format',{y:-70,opacity:0},{y:0,opacity:1,duration:.5,stagger:.09,ease:'power4.out'},.45);tl.fromTo('.knob',{x:0},{x:42,duration:.35,ease:'power3.inOut'},1.3);"
 else:
  art=label(0,40,'Every kilogram','end-word')+label(0,175,'counts.','end-word serif')+f'<div class="halo"></div><div class="hero-mark">{brand.split("</svg>")[0]+"</svg>"}</div>'+label(0,365,'PLAN  /  ALLOCATE  /  REDISTRIBUTE','mini')
  motion="tl.fromTo('.hero-mark',{scale:.7,opacity:0},{scale:1,opacity:1,duration:.65,ease:'expo.out'},.03);tl.fromTo('.end-word',{opacity:0},{opacity:1,duration:.3,stagger:.1},0);"
  for f in range(0,75,9): motion+=f"tl.to('.halo',{{opacity:{.23+energy[int((start+f/30)*30)]['rms']*.22:.4f},duration:.25,ease:'none'}},{f/30});"
 content=f'<div class="brand">{brand}</div><span class="chapter">{idx+1:02d} / 12</span><p class="kicker">{kicker}</p><h1 class="headline">{head}</h1><p class="explanation">{explain}</p><div class="stage">{art}</div><p class="foot">TEAM INFINOVA · '+('PRODUCT CONCEPT' if name in ['promise','close'] else 'ILLUSTRATIVE FEATURE EXPLANATION')+'</p>'
 # Shared spatial wipe makes chapters continuous, rather than slide crossfades.
 transition=name not in ['close','promise','allocate','simulate']
 if transition:
  content+='<div class="wipe" data-layout-ignore></div>'
  motion+="tl.fromTo('.wipe',{scaleX:1},{scaleX:0,duration:.32,ease:'power3.inOut'},0);"
 motion+="tl.fromTo('.headline',{opacity:.25},{opacity:1,duration:.22},0);"
 # Deterministic geometry adapted from chart-story baseline-grow/dash-reveal primitives.
 html=f'''<!doctype html><html><body><template><style>#root{{position:absolute;inset:0}}</style><div id="root" class="{'dark' if dark else 'light'}" data-composition-id="{name}" data-duration="{dur}" data-width="1920" data-height="1080"><div class="ground"></div><div class="world">{content}</div></div><script>(function(){{const tl=gsap.timeline({{paused:true}});{motion}window.__timelines['{name}']=tl;}})();</script></template></body></html>'''
 (D/f'{name}.html').write_text(html,encoding='utf-8')
 hosts.append(f'<div id="{name}" class="clip" data-composition-id="{name}" data-composition-src="compositions/{name}.html" data-start="{start}" data-duration="{dur}" data-width="1920" data-height="1080" data-track-index="1" data-track-kind="graphics"></div>')
audio='<audio id="music" class="clip" data-start="0" data-duration="40" data-track-index="2" data-volume=".22" data-fade-in=".25" data-fade-out="1.1" src="assets/music/music.mp3"></audio>'
for i,t in enumerate([3,6,10,13,17.47,22.93,25,28,31,34,37]):audio+=f'<audio id="accent{i}" class="clip" data-start="{t}" data-duration=".12" data-track-index="3" data-volume=".19" src="assets/sfx/bong.ogg"></audio>'
variables=[{'id':'film-title','type':'string','label':'Product name','default':'ANNA-SETU'}]
(C/'index.html').write_text(f'''<!doctype html><html lang="en" data-composition-variables='{json.dumps(variables)}'><head><meta charset="UTF-8"><title>ANNA-SETU — Every kilogram has a journey</title><script src="assets/gsap.min.js"></script><link rel="stylesheet" href="assets/fonts/inter.css"><link rel="stylesheet" href="assets/fonts/fraunces.css"><link rel="stylesheet" href="assets/fonts/mono.css"><link rel="stylesheet" href="assets/film.css"></head><body><div id="root" data-composition-id="main" data-start="0" data-duration="40" data-width="1920" data-height="1080" data-fps="30">{''.join(hosts)}{audio}</div><script>window.__timelines=window.__timelines||{{}};window.__timelines.main=gsap.timeline({{paused:true}});</script></body></html>''',encoding='utf-8')
(C/'meta.json').write_text(json.dumps({'id':'anna-setu-launch-explainer','name':'ANNA-SETU — Every kilogram has a journey'}))
(P/'share-copy.txt').write_text('ANNA-SETU turns food-relief planning into a connected journey: understand needs, manage stock, explore ration kits, compare fair allocations, redistribute surplus and review the impact. Mathematical intelligence. Human impact. Team INFINOVA.\n',encoding='utf-8')
print('Created 40-second motion-graphics product explainer, 12 chapters, zero screenshots.')
