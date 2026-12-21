# gera o watchface.xml do mostrador "CapiFoco Grande" (Watch Face Format v2)
import math
OUT='/home/claude/cf/mostrador/watchface/src/main/res/raw/watchface.xml'
BG_SLOT='#1C2333'
D=100                                   # todos os círculos do mesmo tamanho
CIRCLES=[(0,318,132,"slot_dir_cima","APP_SHORTCUT","SMALL_IMAGE"),
         (1,318,242,"slot_dir_meio","APP_SHORTCUT","SMALL_IMAGE"),
         (2,208,352,"slot_baixo_esq","HEART_RATE","SHORT_TEXT"),
         (3,318,352,"slot_baixo_dir","STEP_COUNT","SHORT_TEXT")]
PALETA=[("branco","#FFFFFF"),("verde","#8CE35A"),("azul","#2AA9E0"),("ciano","#4DE1E6"),("roxo","#A78BFF"),
        ("rosa","#FF6FA8"),("vermelho","#FF4D4D"),("laranja","#FF9A3C"),("amarelo","#FFD84D"),("cinza","#9E9E9E")]

def colorcfg(cid, label, default):
    opts='\n'.join(f'      <ColorOption id="{i}" displayName="cor_{n}" colors="{c}"/>' for i,(n,c) in enumerate(PALETA))
    return f'''    <ColorConfiguration id="{cid}" displayName="{label}" defaultValue="{default}">
{opts}
    </ColorConfiguration>'''

def circle(sid, cx, cy, label, default, dtype):
    d=D; r=d/2; x=round(cx-r); y=round(cy-r)
    bg=f'''<PartDraw x="0" y="0" width="{d}" height="{d}"><Ellipse x="0" y="0" width="{d}" height="{d}"><Fill color="{BG_SLOT}"/></Ellipse></PartDraw>'''
    def txt(yy, hh, expr, size, color='#FFFFFF'):
        return f'''<PartText x="8" y="{yy}" width="{d-16}" height="{hh}"><Text align="CENTER" ellipsis="TRUE"><Font family="SYNC_TO_DEVICE" size="{size}" weight="SEMI_BOLD" color="{color}"><Template><![CDATA[%s]]><Parameter expression="{expr}"/></Template></Font></Text></PartText>'''
    icon=lambda s,yy: f'''<PartImage x="{round((d-s)/2)}" y="{round(yy)}" width="{s}" height="{s}" tintColor="#FFFFFF"><Image resource="[COMPLICATION.MONOCHROMATIC_IMAGE]"/></PartImage>'''
    def ring(frac):
        return f'''<PartDraw x="0" y="0" width="{d}" height="{d}">
          <Arc centerX="{r:g}" centerY="{r:g}" width="{d-8}" height="{d-8}" startAngle="0" endAngle="360"><Stroke thickness="4" color="#2B3449"/></Arc>
          <Arc centerX="{r:g}" centerY="{r:g}" width="{d-8}" height="{d-8}" startAngle="0" endAngle="360"><Stroke thickness="4" color="[CONFIGURATION.lateral.0]" cap="ROUND"/><Transform target="endAngle" value="360 * ({frac})"/></Arc>
        </PartDraw>'''
    rv="(clamp([COMPLICATION.RANGED_VALUE_VALUE], [COMPLICATION.RANGED_VALUE_MIN], [COMPLICATION.RANGED_VALUE_MAX]) - [COMPLICATION.RANGED_VALUE_MIN]) / ([COMPLICATION.RANGED_VALUE_MAX] - [COMPLICATION.RANGED_VALUE_MIN])"
    gp="clamp([COMPLICATION.GOAL_PROGRESS_VALUE] / [COMPLICATION.GOAL_PROGRESS_TARGET_VALUE], 0, 1)"
    def inner():
        return f'''<Condition>
          <Expressions>
            <Expression name="iconeTexto"><![CDATA[[COMPLICATION.MONOCHROMATIC_IMAGE] != null && [COMPLICATION.TEXT] != null]]></Expression>
            <Expression name="icone"><![CDATA[[COMPLICATION.MONOCHROMATIC_IMAGE] != null]]></Expression>
          </Expressions>
          <Compare expression="iconeTexto">
            {icon(30, 20)}
            {txt(50, 30, "[COMPLICATION.TEXT]", 22)}
          </Compare>
          <Compare expression="icone">
            {icon(46, 27)}
          </Compare>
          <Default>
            {txt(20, 26, "[COMPLICATION.TITLE]", 16, '#9E9E9E')}
            {txt(44, 32, "[COMPLICATION.TEXT]", 24)}
          </Default>
        </Condition>'''
    return f'''
    <ComplicationSlot x="{x}" y="{y}" width="{d}" height="{d}" slotId="{sid}" displayName="{label}" supportedTypes="SMALL_IMAGE PHOTO_IMAGE MONOCHROMATIC_IMAGE RANGED_VALUE GOAL_PROGRESS SHORT_TEXT EMPTY">
      <DefaultProviderPolicy defaultSystemProvider="{default}" defaultSystemProviderType="{dtype}"/>
      <BoundingOval x="0" y="0" width="{d}" height="{d}" outlinePadding="4"/>
      <Complication type="SMALL_IMAGE">
        {bg}
        <PartImage x="0" y="0" width="{d}" height="{d}"><Image resource="[COMPLICATION.SMALL_IMAGE]"/></PartImage>
      </Complication>
      <Complication type="PHOTO_IMAGE">
        {bg}
        <PartImage x="0" y="0" width="{d}" height="{d}"><Image resource="[COMPLICATION.PHOTO_IMAGE]"/></PartImage>
      </Complication>
      <Complication type="MONOCHROMATIC_IMAGE">
        {bg}
        {icon(46, 27)}
      </Complication>
      <Complication type="RANGED_VALUE">
        {bg}
        {ring(rv)}
        {inner()}
      </Complication>
      <Complication type="GOAL_PROGRESS">
        {bg}
        {ring(gp)}
        {inner()}
      </Complication>
      <Complication type="SHORT_TEXT">
        {bg}
        {inner()}
      </Complication>
      <Complication type="EMPTY">
        <PartDraw x="0" y="0" width="{d}" height="{d}"><Ellipse x="2" y="2" width="{d-4}" height="{d-4}"><Stroke thickness="2" color="#2B3449"/></Ellipse></PartDraw>
      </Complication>
      <Variant mode="AMBIENT" target="alpha" value="150"/>
    </ComplicationSlot>'''

# indicador lateral: arco de tracinhos na borda esquerda; o dado é você que escolhe (padrão: bateria)
N=14; A0=238; A1=302; span=(A1-A0)/N; gap=1.3; R=418
def segs(frac):
    out=[]
    for i in range(N):
        s=A0+i*span; e=s+span-gap
        out.append(f'''        <PartDraw x="0" y="0" width="450" height="450">
          <Arc centerX="225" centerY="225" width="{R}" height="{R}" startAngle="{s:.2f}" endAngle="{e:.2f}"><Stroke thickness="11" color="[CONFIGURATION.lateral.0]"/></Arc>
          <Transform target="alpha" value="55 + 200 * clamp(round(({frac}) * {N}) - {i}, 0, 1)"/>
        </PartDraw>''')
    return '\n'.join(out)
side_text='''<PartText x="49" y="337" width="74" height="30" angle="-48">
          <Text align="CENTER" ellipsis="TRUE"><Font family="SYNC_TO_DEVICE" size="22" weight="SEMI_BOLD" color="[CONFIGURATION.lateral.0]"><Template><![CDATA[%s]]><Parameter expression="[COMPLICATION.TEXT]"/></Template></Font></Text>
        </PartText>'''
side_icon='''<PartImage x="47" y="80" width="24" height="24" tintColor="[CONFIGURATION.lateral.0]"><Image resource="[COMPLICATION.MONOCHROMATIC_IMAGE]"/></PartImage>'''
rv="(clamp([COMPLICATION.RANGED_VALUE_VALUE], [COMPLICATION.RANGED_VALUE_MIN], [COMPLICATION.RANGED_VALUE_MAX]) - [COMPLICATION.RANGED_VALUE_MIN]) / ([COMPLICATION.RANGED_VALUE_MAX] - [COMPLICATION.RANGED_VALUE_MIN])"
gp="clamp([COMPLICATION.GOAL_PROGRESS_VALUE] / [COMPLICATION.GOAL_PROGRESS_TARGET_VALUE], 0, 1)"
side=f'''
    <ComplicationSlot x="0" y="0" width="450" height="450" slotId="4" displayName="slot_lateral" supportedTypes="RANGED_VALUE GOAL_PROGRESS SHORT_TEXT EMPTY">
      <DefaultProviderPolicy defaultSystemProvider="WATCH_BATTERY" defaultSystemProviderType="RANGED_VALUE"/>
      <BoundingArc centerX="225" centerY="225" width="{R}" height="{R}" thickness="40" startAngle="{A0}" endAngle="{A1}" outlinePadding="4"/>
      <Complication type="RANGED_VALUE">
{segs(rv)}
        {side_text}
        {side_icon}
      </Complication>
      <Complication type="GOAL_PROGRESS">
{segs(gp)}
        {side_text}
        {side_icon}
      </Complication>
      <Complication type="SHORT_TEXT">
{segs("0")}
        {side_text}
        {side_icon}
      </Complication>
      <Complication type="EMPTY">
{segs("0")}
      </Complication>
      <Variant mode="AMBIENT" target="alpha" value="0"/>
    </ComplicationSlot>'''

def clock(fmt, y, cfg, hour):
    hf=' hourFormat="SYNC_TO_DEVICE"' if hour else ''
    return f'''    <DigitalClock x="40" y="{y}" width="222" height="124">
      <TimeText format="{fmt}"{hf} align="CENTER" x="0" y="0" width="222" height="124">
        <Variant mode="AMBIENT" target="alpha" value="200"/>
        <Font family="SYNC_TO_DEVICE" size="140" weight="BLACK" color="[CONFIGURATION.{cfg}.0]"/>
      </TimeText>
    </DigitalClock>'''

xml=f'''<?xml version="1.0" encoding="utf-8"?>
<!-- CapiFoco Grande: horas e minutos grandes (fonte grossa), indicador na borda esquerda
     com o dado que você escolher (padrão: bateria) e quatro círculos do mesmo tamanho.
     Cores de horas, minutos e indicador lateral escolhidas em Personalizar. -->
<WatchFace width="450" height="450">
  <Metadata key="CLOCK_TYPE" value="DIGITAL"/>
  <Metadata key="PREVIEW_TIME" value="12:47:00"/>
  <UserConfigurations>
{colorcfg("horas","cor_horas",0)}
{colorcfg("minutos","cor_minutos",1)}
{colorcfg("lateral","cor_lateral",2)}
  </UserConfigurations>
  <Scene backgroundColor="#FF000000">
{clock("hh",40,"horas",True)}
{clock("mm",166,"minutos",False)}
{side}
{''.join(circle(*c) for c in CIRCLES)}
  </Scene>
</WatchFace>
'''
open(OUT,'w').write(xml)
print('ok', len(xml))
